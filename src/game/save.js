import { COST, PENDING, START_RESOURCES } from './balance.js';
import { BUILDINGS, jobSeconds } from './buildings.js';
import { roadKey } from './condition.js';
import { FACTION_IDS, PROBES } from './factions.js';
import { housing } from './people.js';
import { mapBuildings } from './places.js';
import { startQueued } from './crews.js';
import { charge } from './resources.js';
import { buildCost, nearestAnchor, perches } from './build.js';
import { homeSector, sectorRect, spotSector } from './explore.js';
import { aiHomes, revealRect, worldFor } from './sight.js';
import { createPending, SAVE_VERSION, startKnown } from './state.js';

// Was die Bauwerke draußen aus 0.6.0 gekostet haben.
const OLD_OUTPOST_COST = { outpost: 120, barrier: 80 };

/**
 * Dunkle Karte: Außenposten und Sperren entfallen. Ihre Kosten kommen voll zurück (auch über die
 * Lagergrenze), ihre Sektoren gelten als erkundet.
 */
function darken(save) {
  const refund = save.outposts.reduce((sum, o) => sum + OLD_OUTPOST_COST[o.kind], 0);
  const explored = [...new Set([homeSector(save.seed), ...save.outposts.map((o) => spotSector(save.seed, o.node))])];
  const next = {
    ...save,
    v: 5,
    res: { ...save.res, alloy: save.res.alloy + refund },
    outposts: [],
    explored,
    probe: null,
    notice: { refund },
  };
  // Trupps, die draußen gebaut haben, sind frei.
  startQueued(next, next.lastTick);
  return next;
}

// So viel kostete eine Sektorsonde aus 0.6.1 bis 0.6.4 je erkundetem Sektor.
const OLD_PROBE_COST = 80;

/**
 * Sonden mit Weg: Erkundete Sektoren gelten ganz als gesehen, KI-Basen darin auch. Eine laufende
 * Sektorsonde wird erstattet.
 */
function survey(save) {
  const { explored, probe, ...rest } = save;
  const world = worldFor(save.seed);
  const known = explored.reduce((all, id) => revealRect(all, world, sectorRect(world, id)), startKnown(save.seed));
  const seen = {};
  for (const index of aiHomes(save.seed)) {
    if (explored.includes(world.homes[index].sector)) seen[index] = save.lastTick;
  }
  const energy = probe ? OLD_PROBE_COST * explored.length : 0;
  return {
    ...rest,
    v: 6,
    res: { ...save.res, energy: save.res.energy + energy },
    known,
    seen,
    probes: [],
    probeReady: [],
    probeLosses: [],
    notice: { refund: save.notice?.refund ?? 0, energy },
  };
}

/**
 * Stationen und Straßen: neue Felder. Der Kommandokern kostet ab Stufe 5 auch Titan: Ein laufender
 * Ausbau wird ohne fertig, ein eingereihter kommt mit seiner Legierung zurück.
 */
function supplyLines(save) {
  const next = {
    ...save,
    v: 7,
    res: { ...save.res, titan: 0, helium: 0 },
    stations: [],
    works: [],
    roads: {},
    outerId: 1,
    found: {},
    night: true,
  };
  const core = save.base.buildings.find((b) => b.type === 'core');
  if (core.lvl < 5) return next;
  if (save.queue.includes(core.id)) {
    next.queue = save.queue.filter((id) => id !== core.id);
    next.res = charge(next.res, { alloy: buildCost('core', core.lvl) }, -1);
  } else if (core.buildEnd !== null) {
    next.base = { ...save.base, buildings: save.base.buildings.map((b) => (b === core ? { ...b, noTitan: true } : b)) };
  }
  return next;
}

/**
 * Die Leute bauen selbst: Alle Wohnplätze sind belegt. Laufende Aufträge behalten ihr Ende, ihre
 * Dauer ist die alte.
 */
function settle(save) {
  const timed = mapBuildings(save, (b) => (b.buildEnd === null ? b : { ...b, buildMs: jobSeconds(b) * 1000 }));
  return {
    ...timed,
    v: 9,
    people: { staff: housing(save.base), arrivalMs: 0, hungry: false },
    notice: { ...save.notice, people: true },
  };
}

/** Was ein alter Überfall beschädigt hätte. Beim Außenposten der Leitstand, sofern er noch steht. */
function hitKey(save, target) {
  if (target.kind === 'road') return roadKey(target);
  if (target.kind === 'station') return `station:${target.id}`;
  const command = save.outposts.find((o) => o.id === target.id)?.buildings.find((b) => b.type === 'command');
  return `post:${command?.id ?? 0}`;
}

// Grundkosten und Zahl der kleinen Plasmatürme, die bis 0.6.65 auf einer Kachel standen.
const SMALL_TOWER_COST = 40;
const SMALL_TOWERS_PER_BIG = 3;

/**
 * Große Plasmatürme (2 × 2): Laufende und eingereihte Aufträge an Türmen werden erstattet, je drei fertige
 * werden einer mit der höchsten Stufe und dem besten Zustand. Er steht auf seinem alten Feld oder so nah
 * daran wie möglich. Findet er keinen Platz, kommt alles zurück, was in seine Gruppe geflossen ist. Die
 * Erstattung darf über die Lagergrenze.
 */
function greatTowers(save) {
  const old = save.base.buildings.filter((b) => b.type === 'plasma');
  if (!old.length) return { ...save, v: 19 };
  const step = (lvl) => SMALL_TOWER_COST * COST[lvl];
  let refund = 0;
  const finished = [];
  const gone = new Set(old.map((b) => b.id));
  for (const b of old) {
    if (b.buildEnd !== null) refund += step(b.lvl);
    if (save.queue.includes(b.id)) refund += step(b.lvl);
    if (b.lvl > 0) finished.push({ ...b, buildEnd: null, crew: null });
  }
  finished.sort((a, b) => b.lvl - a.lvl || a.id - b.id);

  const wear = { ...save.wear };
  for (const id of gone) delete wear[`base:${id}`];
  let base = { ...save.base, buildings: save.base.buildings.filter((b) => b.type !== 'plasma') };
  for (let n = 0; n < finished.length; n += SMALL_TOWERS_PER_BIG) {
    const group = finished.slice(n, n + SMALL_TOWERS_PER_BIG);
    const [{ buildMs, march, ...first }] = group;
    const spot = nearestAnchor(base, 'plasma', first.x, first.y, undefined, perches(save));
    if (!spot) {
      for (const { lvl } of group) for (let l = 0; l < lvl; l++) refund += step(l);
      continue;
    }
    base = { ...base, buildings: [...base.buildings, { ...first, ...spot }] };
    const best = Math.max(...group.map((b) => save.wear[`base:${b.id}`] ?? 100));
    if (best < 100) wear[`base:${first.id}`] = best;
  }
  const next = {
    ...save,
    v: 19,
    res: { ...save.res, alloy: save.res.alloy + refund },
    base,
    wear,
    queue: save.queue.filter((id) => !gone.has(id)),
    notice: { ...save.notice, towers: { refund } },
  };
  // Trupps, die an Türmen gebaut haben, sind frei.
  startQueued(next, next.lastTick);
  return next;
}

// Große Geschütztürme (2 × 2) in den Außenposten, Version 0.6.70. Bis Stand 19 kostete einer 60 Legierung.
const SMALL_GUN_COST = 60;
const SMALL_GUNS_PER_BIG = 2;

/**
 * Aus je zwei Geschütztürmen eines Außenpostens wird ein großer (auch aus einem übrigen): höchste Stufe und
 * bester Zustand der beiden. Laufende und eingereihte Ausbauten werden voll erstattet. Findet einer keinen
 * Platz, kommt zurück, was in seine Gruppe geflossen ist.
 */
function greatGuns(save) {
  const step = (lvl) => SMALL_GUN_COST * COST[lvl];
  let refund = 0;
  const wear = { ...save.wear };
  const gone = new Set();
  const outposts = save.outposts.map((outpost) => {
    const old = outpost.buildings.filter((b) => b.type === 'turret');
    const finished = [];
    for (const b of old) {
      gone.add(b.id);
      delete wear[`post:${b.id}`];
      if (b.buildEnd !== null) refund += step(b.lvl);
      if (save.queue.includes(b.id)) refund += step(b.lvl);
      if (b.lvl > 0) finished.push({ ...b, buildEnd: null, crew: null });
    }
    finished.sort((a, b) => b.lvl - a.lvl || a.id - b.id);
    let post = { ...outpost, buildings: outpost.buildings.filter((b) => b.type !== 'turret') };
    for (let n = 0; n < finished.length; n += SMALL_GUNS_PER_BIG) {
      const group = finished.slice(n, n + SMALL_GUNS_PER_BIG);
      const [{ buildMs, march, ...first }] = group;
      const spot = nearestAnchor(post, 'turret', first.x, first.y, undefined, perches(save));
      if (!spot) {
        for (const { lvl } of group) for (let l = 0; l < lvl; l++) refund += step(l);
        continue;
      }
      post = { ...post, buildings: [...post.buildings, { ...first, ...spot }] };
      const best = Math.max(...group.map((b) => save.wear[`post:${b.id}`] ?? 100));
      if (best < 100) wear[`post:${first.id}`] = best;
    }
    return post;
  });
  if (!gone.size) return { ...save, v: 20 };
  const next = {
    ...save,
    v: 20,
    res: { ...save.res, alloy: save.res.alloy + refund },
    outposts,
    wear,
    queue: save.queue.filter((id) => !gone.has(id)),
    notice: { ...save.notice, guns: { refund } },
  };
  // Trupps, die an Türmen gebaut haben, sind frei.
  startQueued(next, next.lastTick);
  return next;
}

// Schritte von einer Spielstand-Version zur nächsten.
const MIGRATIONS = {
  // Wirtschaft: Startvorräte auffüllen, Ausgang und Rechenzeit anlegen, Trupp-Nummern vergeben.
  1: (save) => {
    const res = { ...save.res };
    for (const [id, amount] of Object.entries(START_RESOURCES)) res[id] = Math.max(res[id] ?? 0, amount);
    const buildings = save.base.buildings.map((b) => ({ ...b, crew: b.buildEnd === null ? null : 0 }));
    return { ...save, v: 2, res, pending: createPending(), simTime: save.lastTick, base: { ...save.base, buildings } };
  },
  // Fabrikator und Spule.
  2: (save) => ({ ...save, v: 3, queue: [], charge: 0, boostUntil: 0 }),
  // Außenposten und Sperren.
  3: (save) => ({ ...save, v: 4, outposts: [] }),
  4: darken,
  5: survey,
  6: supplyLines,
  // Außenposten.
  7: (save) => ({ ...save, v: 8, outposts: [], supply: {} }),
  8: settle,
  // Überfälle und Straßentürme. Die Ruhe beginnt mit dem ersten Öffnen (tick).
  9: (save) => ({
    ...save,
    v: 10,
    roadTowers: [],
    raids: {},
    cuts: [],
    raidPeace: null,
    raidNews: null,
    notice: { ...save.notice, raids: true },
  }),
  // Straßentürme bekommen eine eigene Stufe: die, die sie bisher vom höchsten Leitstand hatten.
  10: (save) => {
    const lvl = Math.max(1, ...save.outposts.map((o) => o.buildings.find((b) => b.type === 'command').lvl));
    return { ...save, v: 11, roadTowers: save.roadTowers.map((t) => ({ ...t, lvl })), raidLog: [], raidWarned: {} };
  },
  // Schadensstufen: Alles ist heil. Alte Überfälle zeigen im Rückblick den Schaden, den sie heute machten.
  11: (save) => ({
    ...save,
    v: 12,
    wear: {},
    works: save.works.map(({ cut, ...w }) => (w.kind === 'repair' ? { ...w, target: cut } : w)),
    raidLog: save.raidLog.map((r) => ({
      ...r,
      wear: {
        key: hitKey(save, r.target),
        hit: [100, r.holds ? 100 : 60],
        guns: r.guns.map((rects) => (rects.length > 1 || rects[0].w > 1 ? null : [100, r.holds ? 90 : 80])),
      },
    })),
  }),
  // Straßenstufen: Alle Straßen haben Stufe 1.
  12: (save) => ({ ...save, v: 13, paved: [{}, {}] }),
  // Regeln je Fraktion: Alle spielen bis zur Wahl die erste. Der Hinweis erklärt, was sich ändert.
  13: (save) => ({ ...save, v: 14, faction: FACTION_IDS[0], towersDark: false, notice: { ...save.notice, faction: true } }),
  // Wellen: Alte Überfälle waren gleich groß und trafen nur ihr Ziel.
  14: (save) => ({
    ...save,
    v: 15,
    raidWaves: {},
    raidLog: save.raidLog.map((r) => ({ ...r, wave: 1, size: 5, wear: { ...r.wear, hits: r.holds ? [] : [{ key: r.wear.key, hit: r.wear.hit }] } })),
  }),
  // Türme und Wachen in der Hauptbasis.
  15: (save) => ({ ...save, v: 16, homeSupply: { energy: 100, food: 100 }, notice: { ...save.notice, home: true } }),
  // Sonden je Fraktion: Wer schon fliegt, fliegt nach den alten Regeln zu Ende. Gegenschläge.
  16: (save) => ({
    ...save,
    v: 17,
    probes: save.probes.map((p) => ({ ...p, kind: 'scout', hits: [p.hits], side: { x: 0, y: 0 }, leapt: null })),
    probeLosses: save.probeLosses.map((l) => ({ ...l, kind: 'scout' })),
    sorties: [],
    notice: { ...save.notice, probes: true },
  }),
  // Felsen räumen und Wasser zuschütten.
  17: (save) => ({ ...save, v: 18, clearing: [] }),
  18: greatTowers,
  19: greatGuns,
  // Probekolonie: Alle bisherigen Stände sind die eigene Basis.
  20: (save) => ({ ...save, v: 21, trial: false }),
};

export function serialize(state) {
  return JSON.stringify(state);
}

function isValid(save) {
  const { base, res } = save;
  return (
    Number.isFinite(save.seed) &&
    Number.isFinite(save.lastTick) &&
    Number.isFinite(save.simTime) &&
    PENDING.every((id) => Number.isFinite(save.pending?.[id])) &&
    Number.isFinite(save.people?.staff) &&
    Number.isFinite(save.people.arrivalMs) &&
    typeof save.people.hungry === 'boolean' &&
    FACTION_IDS.includes(save.faction) &&
    typeof save.towersDark === 'boolean' &&
    typeof save.trial === 'boolean' &&
    (!save.trial || (Number.isFinite(save.people.hatch) && typeof save.people.breed === 'boolean')) &&
    Number.isFinite(save.homeSupply?.energy) &&
    Number.isFinite(save.homeSupply.food) &&
    Array.isArray(save.queue) &&
    Array.isArray(save.outposts) &&
    save.outposts.every((o) => Array.isArray(o.tiles) && o.tiles.length === o.w * o.h && o.buildings?.every((b) => b.type in BUILDINGS)) &&
    typeof save.supply === 'object' &&
    save.supply !== null &&
    Array.isArray(save.stations) &&
    Array.isArray(save.works) &&
    save.works.every((w) => Number.isFinite(w.buildEnd) && Number.isFinite(w.start)) &&
    Array.isArray(save.clearing) &&
    save.clearing.every((c) => Number.isFinite(c.buildEnd) && Array.isArray(c.tiles) && c.tiles.length > 0) &&
    Array.isArray(save.roadTowers) &&
    save.roadTowers.every((t) => Number.isInteger(t.seg) && Number.isInteger(t.tile) && Number.isInteger(t.lvl)) &&
    Array.isArray(save.raidLog) &&
    save.raidLog.every((r) => Array.isArray(r.tiles) && Array.isArray(r.damage)) &&
    typeof save.wear === 'object' &&
    save.wear !== null &&
    Object.values(save.wear).every(Number.isFinite) &&
    save.raidLog.every((r) => Array.isArray(r.wear?.hit) && Array.isArray(r.wear.hits) && Array.isArray(r.wear.guns)) &&
    typeof save.raidWaves === 'object' &&
    save.raidWaves !== null &&
    typeof save.raidWarned === 'object' &&
    save.raidWarned !== null &&
    Array.isArray(save.cuts) &&
    save.cuts.every((c) => Number.isFinite(c.at) && Number.isFinite(c.until)) &&
    typeof save.raids === 'object' &&
    save.raids !== null &&
    typeof save.roads === 'object' &&
    save.roads !== null &&
    Array.isArray(save.paved) &&
    save.paved.length === 2 &&
    save.paved.every((roads) => typeof roads === 'object' && roads !== null) &&
    typeof save.found === 'object' &&
    save.found !== null &&
    typeof save.known === 'object' &&
    save.known !== null &&
    Object.values(save.known).every((text) => typeof text === 'string' && text.length === 1280) &&
    typeof save.seen === 'object' &&
    save.seen !== null &&
    Array.isArray(save.probes) &&
    save.probes.every((p) => Array.isArray(p.points) && p.points.length > 0 && Number.isFinite(p.start) && p.kind in PROBES && Array.isArray(p.hits) && Number.isFinite(p.side?.x)) &&
    Array.isArray(save.sorties) &&
    save.sorties.every((s) => Number.isFinite(s.start) && Number.isFinite(s.power)) &&
    Array.isArray(save.probeReady) &&
    Array.isArray(save.probeLosses) &&
    Number.isFinite(save.charge) &&
    Number.isFinite(save.boostUntil) &&
    typeof res === 'object' &&
    res !== null &&
    Array.isArray(base?.tiles) &&
    base.tiles.length === base.w * base.h &&
    Array.isArray(base.buildings) &&
    base.buildings.every((b) => b.type in BUILDINGS) &&
    base.buildings.some((b) => b.type === 'core') &&
    save.queue.every((id) => base.buildings.some((b) => b.id === id))
  );
}

/** Liest einen gespeicherten Text. null, wenn er kaputt oder von einer neueren Version ist. */
export function parseSave(text) {
  try {
    let save = JSON.parse(text);
    while (save.v < SAVE_VERSION && MIGRATIONS[save.v]) save = MIGRATIONS[save.v](save);
    return save.v === SAVE_VERSION && isValid(save) ? save : null;
  } catch {
    return null;
  }
}
