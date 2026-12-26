import { BUILDINGS, jobSeconds } from '../../game/buildings.js';
import { crewJobs } from '../../game/crews.js';
import { outsideJobs } from '../../game/outposts.js';
import { residents, teamSize } from '../../game/people.js';
import { isSwarm } from '../../game/swarm.js';
import { DRONES_PER_JOB } from '../../game/balance.js';
import { repairersAway } from '../effects/damage.js';
import { outpostsOf } from '../../game/places.js';
import { createRng } from '../../game/rng.js';
import { buildGraph, findPath, nodeXY, workSpots } from './walk.js';

// Figuren zeigen nur: Sie lesen den Spielstand und ändern ihn nie. Nichts wird gespeichert.
// Es gibt nur Bewohner. Beginnt ein Auftrag, werden die nächsten freien zum Bautrupp (role 'crew'),
// danach sind sie wieder Bewohner. Wer draußen arbeitet, fehlt so lange zu Hause.
// Ein Schritt = 1/10 s. Eine Figur geht je Schritt 1 Grafik-Pixel (16 je Kachel),
// der Bautrupp auf dem Weg zu einer neuen Baustelle rennt.

export const STEPS_PER_TILE = 16;
export const MAX_FIGURES = 24;
/** So viele Figuren bewachen einen Außenposten. */
export const GUARDS = 2;
/** Grafik-Pixel je Schritt beim Rennen: Auch kurze Bauzeiten (30 s) sollen zu sehen sein. */
const RUN = 4;
const CHEER = 10; // Schritte Jubel nach dem Fertigwerden
/** Der Anfang des Anmarschs gehört dem Weg zum Rand des Baufelds (ms). */
export const GATHER_MS = 6000;
const EXIT_RUN = 6; // Grafik-Pixel je Schritt
export const exitDelay = (work) => Math.min(GATHER_MS, work.march * 600);

/** Figuren an einer Baustelle, je nach Größe des Trupps. */
export function figuresPerSite(size) {
  if (size >= 28) return 5;
  if (size >= 16) return 4;
  return Math.min(3, size);
}

/** Laufende Bauaufträge mit ihrer Trupp-Nummer. */
export function buildSites(state, now = state.lastTick) {
  // Baustellen draußen auf der Karte haben keine Figuren in der Basis.
  const own = new Map(state.base.buildings.map((b) => [b.id, b]));
  // Räumen in der Basis: eine Baustelle von einer Kachel. Negative Nummern, damit sie keinem Gebäude gleichen.
  const cleared = (state.clearing ?? [])
    .filter((c) => c.place === 0 && c.crew !== null)
    .map((c) => {
      const at = c.tiles[0].i;
      const building = { id: -c.id, type: 'habitat', x: at % state.base.w, y: Math.floor(at / state.base.w), lvl: 0, buildEnd: c.buildEnd, buildMs: c.buildMs };
      return { building, crew: c.crew, progress: Math.min(1, Math.max(0, 1 - (c.buildEnd - now) / c.buildMs)) };
    });
  return cleared.concat(crewJobs(state).filter((job) => job.kind === 'building' && own.has(job.id)).map((job) => {
    const building = own.get(job.id);
    // KI-Basen bringen ihre eigene Auftragsdauer mit.
    const total = building.buildMs ?? jobSeconds(building) * 1000;
    const progress = Math.min(1, Math.max(0, 1 - (building.buildEnd - now) / total));
    // Baustellen ohne Trupp (Drohnen) brauchen für die Figuren trotzdem eine eigene Nummer.
    return { building, crew: job.crew ?? -100 - job.id, progress };
  }));
}

/** Aufträge draußen, für die ein Trupp unterwegs ist. */
const awayJobs = (state) => outsideJobs(state).filter((w) => w.crew !== null);

/**
 * Wer ist wo? So viele Figuren wie Leute, höchstens limit:
 * { total, guards (in Außenposten), crews (Map Trupp -> Figuren), idle (laufen in der Basis herum) }.
 * Reichen sie nicht, bekommt jede Baustelle eine und die älteste zuerst mehr.
 */
export function figureShares(state, limit = MAX_FIGURES) {
  // Über 24 geht es nur im Test-Modus, dann ohne Rücksicht auf die Zahl der Leute.
  const total = limit > MAX_FIGURES ? limit : Math.min(residents(state), limit);
  const guards = Math.min(GUARDS * outpostsOf(state).length, Math.max(0, total - 2));
  const jobs = [
    ...buildSites(state).map(({ building, crew }) => ({ crew, start: building.buildEnd - jobSeconds(building) * 1000 })),
    ...awayJobs(state),
  ].sort((a, b) => a.start - b.start || a.crew - b.crew);
  const full = isSwarm(state) ? DRONES_PER_JOB : figuresPerSite(teamSize(state));
  const crews = new Map(jobs.map(({ crew }) => [crew, 0]));
  let idle = total - guards;
  for (const upTo of [1, full]) {
    for (const { crew } of jobs) {
      const more = Math.min(idle, upTo - crews.get(crew));
      crews.set(crew, crews.get(crew) + more);
      idle -= more;
    }
  }
  return { total, guards, crews, idle };
}

/** Ecke am Baufeld, die dem Ziel eines Auftrags draußen am nächsten liegt. */
function exitNode(crowd, point) {
  const distance = (n) => {
    const p = nodeXY(crowd.graph, n);
    return Math.abs(p.x - point.x) + Math.abs(p.y - point.y);
  };
  return crowd.graph.reachable.reduce((a, b) => (distance(b) < distance(a) ? b : a));
}

/** Ändert sich genau dann, wenn Wege und Rollen neu bestimmt werden müssen. */
export function sceneKey(state) {
  const own = state.base.buildings.map((b) => `${b.id}:${b.x},${b.y},${b.lvl},${b.buildEnd !== null ? 1 : 0}`).join(';');
  const away = awayJobs(state).map((w) => `${w.crew}:${w.key}`);
  return `${own}/${state.clearing?.map((c) => `${c.id}:${c.tiles[0].i}`).join()}/${away.join()}/${residents(state)}/${outpostsOf(state).length}`;
}

const pick = (crowd, list) => list[crowd.rng.int(list.length)];

/** Ein zufälliges Ziel: eine Ecke an einem zufälligen Gebäude. */
function wanderTarget(crowd) {
  const spots = workSpots(pick(crowd, crowd.base.buildings), crowd.graph);
  return pick(crowd, spots.length ? spots : crowd.graph.reachable);
}

function walkTo(crowd, figure, target) {
  figure.target = target;
  // Mitten auf einer Kante erst den nächsten Knoten erreichen.
  if (figure.off > 0 && figure.path.length) {
    figure.path = [figure.path[0], ...findPath(crowd.graph, figure.path[0], target)];
  } else {
    figure.off = 0;
    figure.path = findPath(crowd.graph, figure.node, target);
  }
}

function newFigure(crowd) {
  const node = pick(crowd, crowd.graph.reachable);
  return {
    id: crowd.nextId++,
    role: 'resident',
    slot: 0,
    crew: 0,
    node,
    target: node,
    path: [],
    off: 0, // Schritte auf der Kante von node zu path[0]
    wait: 0,
    cheer: 0,
    left: false,
    working: false,
    running: false,
    site: null,
    leaving: null, // Zeit (ms), bis zu der die Figur das Baufeld verlassen hat
    showAt: 0, // vorher noch unterwegs nach Hause
    hidden: false,
  };
}

function crewSpot(crowd, figure, site) {
  const spots = workSpots(site.building, crowd.graph);
  return spots.length ? spots[figure.slot % spots.length] : figure.node;
}

/** Macht für jeden Auftrag die nächsten freien Bewohner zum Trupp und entlässt fertige Trupps. */
function assignCrews(crowd, shares, jobs) {
  const here = crowd.figures.filter((f) => f.leaving === null);
  const release = (f) => Object.assign(f, { role: 'resident', slot: 0 });
  for (const f of here) if (f.role === 'crew' && !jobs.some((job) => job.crew === f.crew)) release(f);
  for (const { crew, at } of jobs) {
    const team = here.filter((f) => f.role === 'crew' && f.crew === crew);
    const size = shares.crews.get(crew);
    team.splice(size).forEach(release);
    const distance = (f) => {
      const p = nodeXY(crowd.graph, f.node);
      return Math.abs(p.x - at.x) + Math.abs(p.y - at.y);
    };
    // Wer noch auf dem Heimweg ist, kommt zuletzt dran.
    const free = here
      .filter((f) => f.role === 'resident')
      .sort((a, b) => a.hidden - b.hidden || distance(a) - distance(b) || a.id - b.id);
    for (const f of free.slice(0, size - team.length)) team.push(Object.assign(f, { role: 'crew', crew }));
    team.forEach((f, slot) => Object.assign(f, { slot }));
  }
}

/** Netz, Zahl und Aufträge an den Spielstand anpassen. Vorhandene Figuren bleiben. */
export function syncCrowd(crowd, state, { now = Infinity, exits = {} } = {}) {
  const key = sceneKey(state);
  if (key === crowd.key) return crowd;
  crowd.key = key;
  // Verschmelzen beginnt: Lichtblitz, die Teile schieben sich zusammen. Gejubelt wird am Ende.
  const known = crowd.base && new Set(crowd.base.buildings.map((b) => b.id));
  const merged = known && state.base.buildings.find((b) => b.merging && !known.has(b.id));
  if (merged) {
    crowd.flash = { building: merged, age: 0 };
  }
  crowd.base = state.base;
  crowd.graph = buildGraph(state.base);
  const sites = buildSites(state);

  // Fertig geworden (nicht abgebrochen): Jubel und Lichtblitz.
  for (const old of crowd.sites) {
    const now = state.base.buildings.find((b) => b.id === old.building.id);
    if (now && now.buildEnd === null && (now.lvl > old.building.lvl || old.building.merging)) {
      crowd.flash = { building: now, age: 0 };
      for (const f of crowd.figures) if (f.site === now.id) f.cheer = CHEER;
    }
  }
  crowd.sites = sites;

  const shares = figureShares(state, crowd.limit);
  const away = awayJobs(state);
  // Neu draußen: Die Leute laufen erst sichtbar zum Rand.
  const starting = [];
  for (const work of away) {
    if (!exits[work.key] || crowd.away.get(work.crew)?.id === work.key) continue;
    const node = exitNode(crowd, exits[work.key]);
    // Wer einen Außenposten gegründet hat, bleibt zum Teil als Wache dort.
    const home = Math.max(0, shares.crews.get(work.crew) - (work.kind === 'found' ? GUARDS : 0));
    crowd.away.set(work.crew, { id: work.key, node, march: work.march, buildEnd: work.buildEnd, home });
    if (now < work.start + exitDelay(work)) starting.push({ work, node });
  }
  // Wer sonst draußen ist, fehlt zu Hause.
  let wanted = shares.total - shares.guards - repairersAway(state, now);
  for (const { crew } of away) if (!starting.some(({ work }) => work.crew === crew)) wanted -= shares.crews.get(crew);

  const isHere = (f) => f.leaving === null;
  let count = crowd.figures.filter(isHere).length;
  // Wieder frei: Sie kommen dort herein, wo sie hinausgegangen sind.
  for (const [crew, gone] of crowd.away) {
    if (away.some((w) => w.crew === crew)) continue;
    crowd.away.delete(crew);
    // Abgebrochene (noch nicht fällige) sind sofort wieder da, auch wer gerade erst losläuft.
    if (now < gone.buildEnd) {
      for (const f of crowd.figures) {
        if (f.leaving === null || f.crew !== crew) continue;
        f.leaving = null;
        count++;
      }
      continue;
    }
    for (let slot = 0; slot < gone.home && count < wanted; slot++, count++) {
      const figure = newFigure(crowd);
      const showAt = gone.buildEnd + gone.march * 1000 + slot * 300;
      if (showAt > now) Object.assign(figure, { showAt, hidden: true, node: gone.node, target: gone.node });
      crowd.figures.push(figure);
    }
  }
  for (; count < wanted; count++) crowd.figures.push(newFigure(crowd));
  if (count > wanted) {
    // Zuerst gehen die, die gerade nichts bauen, und davon die neuesten.
    const extra = crowd.figures.filter(isHere).reverse().sort((a, b) => (a.role === 'crew') - (b.role === 'crew'));
    const gone = new Set(extra.slice(0, count - wanted));
    crowd.figures = crowd.figures.filter((f) => !gone.has(f));
  }

  assignCrews(crowd, shares, [
    ...sites.map(({ crew, building }) => {
      const { w, h } = BUILDINGS[building.type];
      return { crew, at: { x: building.x + w / 2, y: building.y + h / 2 } };
    }),
    ...starting.map(({ work, node }) => ({ crew: work.crew, at: nodeXY(crowd.graph, node) })),
  ]);
  for (const { work, node } of starting) {
    const leaving = work.start + exitDelay(work);
    for (const f of crowd.figures) {
      if (f.role !== 'crew' || f.crew !== work.crew || f.leaving !== null) continue;
      Object.assign(f, { leaving, hidden: false, showAt: 0, site: null, working: false, running: true, wait: 0, cheer: 0 });
      walkTo(crowd, f, node);
    }
  }

  for (const figure of crowd.figures) {
    if (figure.leaving !== null) continue;
    // Eingeschlossen: auf den nächsten erreichbaren Knoten springen.
    if (!crowd.graph.open[figure.node]) {
      const from = nodeXY(crowd.graph, figure.node);
      const distance = (n) => {
        const p = nodeXY(crowd.graph, n);
        return Math.abs(p.x - from.x) + Math.abs(p.y - from.y);
      };
      figure.node = crowd.graph.reachable.reduce((a, b) => (distance(b) < distance(a) ? b : a));
      figure.off = 0;
      figure.path = [];
    }
    // Die Kante unter den Füßen ist jetzt zugebaut: zurück auf den Knoten.
    if (figure.path.length && !crowd.graph.next[figure.node].includes(figure.path[0])) {
      figure.off = 0;
      figure.path = [];
    }

    const site = figure.role === 'crew' ? sites.find((s) => s.crew === figure.crew) : null;
    const busy = site?.building.id ?? null;
    if (busy !== figure.site) {
      figure.site = busy;
      figure.running = busy !== null;
      figure.working = false;
      figure.wait = 0;
    }
    const target = site
      ? crewSpot(crowd, figure, site)
      : crowd.graph.open[figure.target]
        ? figure.target
        : wanderTarget(crowd);
    walkTo(crowd, figure, target);
  }
  return crowd;
}

/** Figuren schon verteilt, der Bautrupp steht direkt an seiner Baustelle. */
export function createCrowd(state, seed, limit = MAX_FIGURES, options) {
  const crowd = { rng: createRng(seed), limit, nextId: 0, figures: [], sites: [], flash: null, key: null, away: new Map() };
  crowd.graph = buildGraph(state.base);
  syncCrowd(crowd, state, options);
  for (const figure of crowd.figures) {
    if (figure.leaving !== null) continue;
    if (figure.site !== null) {
      figure.node = figure.target;
      figure.path = [];
    } else walkTo(crowd, figure, wanderTarget(crowd));
  }
  return crowd;
}

/** Ein Bild weiter. */
export function stepCrowd(crowd, now = Infinity) {
  if (crowd.flash && ++crowd.flash.age > 8) crowd.flash = null;
  // Wer das Baufeld verlassen hat, läuft ab jetzt draußen auf der Karte.
  crowd.figures = crowd.figures.filter((f) => f.leaving === null || now < f.leaving);
  for (const figure of crowd.figures) {
    figure.hidden = figure.showAt > now;
    if (figure.hidden) continue;
    if (figure.cheer > 0) {
      figure.cheer--;
      continue;
    }
    if (figure.path.length) {
      figure.working = false;
      const from = nodeXY(crowd.graph, figure.node);
      const to = nodeXY(crowd.graph, figure.path[0]);
      if (to.x !== from.x) figure.left = to.x < from.x;
      figure.off += figure.leaving !== null ? EXIT_RUN : figure.running ? RUN : 1;
      if (figure.off >= STEPS_PER_TILE) {
        figure.node = figure.path.shift();
        figure.off = 0;
      }
      continue;
    }
    // Am Rand angekommen: kurz warten, bis die Figur draußen erscheint.
    if (figure.leaving !== null) continue;
    figure.running = false;
    const site = figure.site === null ? null : crowd.sites.find((s) => s.building.id === figure.site);
    if (site) {
      if (!figure.working) {
        figure.working = true;
        figure.wait = 30 + crowd.rng.int(60);
        // Zum Gebäude schauen.
        const centre = site.building.x + BUILDINGS[site.building.type].w / 2;
        figure.left = nodeXY(crowd.graph, figure.node).x > centre;
      } else if (--figure.wait <= 0) {
        // Ab und zu die Stelle wechseln.
        const spots = workSpots(site.building, crowd.graph);
        // Eine Pumpe mitten im Wasser hat keine erreichbare Ecke.
        if (spots.length) walkTo(crowd, figure, pick(crowd, spots));
        figure.working = false;
      }
    } else if (figure.wait > 0) figure.wait--;
    else {
      walkTo(crowd, figure, wanderTarget(crowd));
      figure.wait = 10 + crowd.rng.int(40);
    }
  }
}

/** Position in ganzen Grafik-Pixeln, bezogen auf die linke obere Ecke des Baufelds. */
export function figurePosition(crowd, figure) {
  const from = nodeXY(crowd.graph, figure.node);
  const to = figure.path.length ? nodeXY(crowd.graph, figure.path[0]) : from;
  return {
    x: from.x * STEPS_PER_TILE + (to.x - from.x) * figure.off,
    y: from.y * STEPS_PER_TILE + (to.y - from.y) * figure.off,
  };
}
