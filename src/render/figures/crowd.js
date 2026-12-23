import { coreLevel } from '../../game/build.js';
import { BUILDINGS, jobSeconds } from '../../game/buildings.js';
import { crewJobs, crewSlots } from '../../game/crews.js';
import { outsideJobs } from '../../game/outposts.js';
import { createRng } from '../../game/rng.js';
import { buildGraph, findPath, nodeXY, workSpots } from './walk.js';

// Figuren zeigen nur: Sie lesen den Spielstand und ändern ihn nie. Nichts wird gespeichert.
// Ein Schritt = 1/10 s. Eine Figur geht je Schritt 1 Grafik-Pixel (16 je Kachel),
// der Bautrupp auf dem Weg zu einer neuen Baustelle rennt.

export const STEPS_PER_TILE = 16;
export const MAX_FIGURES = 24;
export const CREW_SIZE = 3;
/** Grafik-Pixel je Schritt beim Rennen: Auch kurze Bauzeiten (30 s) sollen zu sehen sein. */
const RUN = 4;
const CHEER = 10; // Schritte Jubel nach dem Fertigwerden
/** So lange braucht ein Trupp höchstens bis zum Rand, bevor er draußen weiterläuft (ms). */
export const EXIT_MS = 3000;
const EXIT_RUN = 6; // Grafik-Pixel je Schritt
export const exitDelay = (work) => Math.min(EXIT_MS, work.march * 500);

/** Laufende Bauaufträge mit ihrer Trupp-Nummer. */
export function buildSites(state, now = state.lastTick) {
  // Baustellen draußen auf der Karte haben keine Figuren in der Basis.
  const own = new Map(state.base.buildings.map((b) => [b.id, b]));
  return crewJobs(state).filter((job) => job.kind === 'building' && own.has(job.id)).map((job) => {
    const building = own.get(job.id);
    // KI-Basen bringen ihre eigene Auftragsdauer mit.
    const total = building.buildMs ?? jobSeconds(building) * 1000;
    const progress = Math.min(1, Math.max(0, 1 - (building.buildEnd - now) / total));
    return { building, crew: job.crew, progress };
  });
}

/** Trupps, die gerade draußen auf der Karte bauen. */
const awayCrews = (state) => outsideJobs(state).map((w) => w.crew).filter((crew) => crew !== null);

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
  return `${own}/${awayCrews(state).join()}`;
}

const pick = (crowd, list) => list[crowd.rng.int(list.length)];

/** Ein zufälliges Ziel: eine Ecke an einem zufälligen Gebäude. */
function wanderTarget(crowd) {
  const spots = workSpots(pick(crowd, crowd.base.buildings), crowd.graph);
  return pick(crowd, spots.length ? spots : crowd.graph.reachable);
}

function walkTo(crowd, figure, target) {
  figure.target = target;
  figure.path = findPath(crowd.graph, figure.node, target);
}

function newFigure(crowd, role, slot, crew = 0) {
  const node = pick(crowd, crowd.graph.reachable);
  return {
    id: crowd.nextId++,
    role,
    slot,
    crew,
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

/** Wie viele Bewohner neben dem Bautrupp unterwegs sind. */
function residentCount(base, limit, crews) {
  const wanted = limit > MAX_FIGURES ? limit : 4 + 2 * coreLevel(base);
  return Math.max(0, Math.min(wanted, limit) - crews * CREW_SIZE);
}

function crewSpot(crowd, figure, site) {
  const spots = workSpots(site.building, crowd.graph);
  return spots.length ? spots[figure.slot % spots.length] : figure.node;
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

  // Je Trupp eigene Figuren, damit niemand zwischen Baustellen springt.
  // Kleine Basen (KI) zeigen nur einen Trupp.
  const crews = Math.min(crewSlots(state), Math.max(1, Math.floor(crowd.limit / (2 * CREW_SIZE))));
  const outside = new Set(awayCrews(state));
  // Neu draußen: Die Leute laufen sichtbar zum Rand, statt zu verschwinden.
  for (const work of outsideJobs(state)) {
    if (work.crew === null || !exits[work.key] || crowd.away.get(work.crew)?.id === work.key) continue;
    const node = exitNode(crowd, exits[work.key]);
    crowd.away.set(work.crew, { id: work.key, node, march: work.march, buildEnd: work.buildEnd });
    const gone = work.start + exitDelay(work);
    if (now >= gone) continue;
    for (const f of crowd.figures) {
      if (f.role !== 'crew' || f.crew !== work.crew || f.hidden) continue;
      Object.assign(f, { leaving: gone, site: null, working: false, running: true, wait: 0, cheer: 0 });
      walkTo(crowd, f, node);
    }
  }
  // Wieder frei: Sie kommen dort herein, wo sie hinausgegangen sind.
  const back = new Map();
  for (const [crew, gone] of crowd.away) {
    if (outside.has(crew)) continue;
    crowd.away.delete(crew);
    // Abgebrochene (noch nicht fällige) sind sofort wieder da.
    if (now >= gone.buildEnd) back.set(crew, gone);
  }
  crowd.figures = crowd.figures.filter(
    (f) => f.role !== 'crew' || (f.crew < crews && (outside.has(f.crew) ? f.leaving !== null : f.leaving === null)),
  );
  for (let crew = 0; crew < crews; crew++) {
    if (outside.has(crew)) continue;
    const have = crowd.figures.filter((f) => f.role === 'crew' && f.crew === crew).length;
    for (let slot = have; slot < CREW_SIZE; slot++) {
      const figure = newFigure(crowd, 'crew', slot, crew);
      const home = back.get(crew);
      if (home) {
        const showAt = home.buildEnd + home.march * 1000 + slot * 300;
        if (showAt > now) Object.assign(figure, { showAt, hidden: true, node: home.node, target: home.node });
      }
      crowd.figures.push(figure);
    }
  }

  const residents = crowd.figures.filter((f) => f.role === 'resident');
  const wanted = residentCount(state.base, crowd.limit, crews);
  while (residents.length < wanted) {
    const figure = newFigure(crowd, 'resident', 0);
    crowd.figures.push(figure);
    residents.push(figure);
  }
  const gone = new Set(residents.slice(wanted));
  crowd.figures = crowd.figures.filter((f) => !gone.has(f));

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
    // Mitten auf einer Kante erst den nächsten Knoten erreichen.
    if (figure.off > 0) {
      figure.target = target;
      figure.path = [figure.path[0], ...findPath(crowd.graph, figure.path[0], target)];
    } else walkTo(crowd, figure, target);
  }
  return crowd;
}

/** Figuren schon verteilt, der Bautrupp steht direkt an seiner Baustelle. */
export function createCrowd(state, seed, limit = MAX_FIGURES, options) {
  const crowd = { rng: createRng(seed), limit, nextId: 0, figures: [], sites: [], flash: null, key: null, away: new Map() };
  crowd.graph = buildGraph(state.base);
  syncCrowd(crowd, state, options);
  for (const figure of crowd.figures) {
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
