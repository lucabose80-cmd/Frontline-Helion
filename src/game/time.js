import { RAID_PEACE_MS, TOWER_SIGHT, BOOST_MIN, HOUR_MS, NIGHT_HELIUM_PER_HOUR, NIGHT_MS, OFFLINE_CAP_MS, ROAD_SIGHT, STATION_SIGHT, STEP_MS, OUTPOST_SIGHT } from './balance.js';
import { lodesOf } from './lodes.js';
import { changeRoads, rectTiles, stationRect } from './roads.js';
import { markSeen, reveal, sightSources, worldFor } from './sight.js';
import { lodeKnown } from './stations.js';
import { crewJobs, startQueued } from './crews.js';
import { coilOf, produce, skipBursts } from './economy.js';
import { jobSeconds } from './buildings.js';
import { finishClear } from './clearing.js';
import { outpostRect, raiseOutpost } from './outposts.js';
import { mapBuildings, outpostsOf } from './places.js';
import { pave } from './paving.js';
import { finishRepair, healStep } from './repairs.js';
import { advanceProbes, shiftProbes } from './probes.js';
import { raidStep, shiftRaids, skipRaids } from './raiders.js';

// Zeitfortschritt. Die Uhrzeit (now, in ms) kommt immer von außen.

/** Ein Gebäude, dessen Auftrag fertig ist. Verschmelzen ändert die Stufe nicht. */
function finished({ merging, ...b }) {
  const done = { ...b, lvl: merging ? b.lvl : b.lvl + 1, buildEnd: null, crew: null };
  delete done.noTitan;
  delete done.march;
  delete done.buildMs;
  return done;
}

/** Ein fertiger Auftrag im freien Land. Was steht, sieht seine Umgebung. */
function finishWork(draft, id) {
  const work = draft.works.find((w) => w.id === id);
  draft.works = draft.works.filter((w) => w !== work);
  const world = worldFor(draft.seed);
  if (work.kind === 'station') {
    draft.stations = draft.stations.map((s) => (s.id === work.station ? { ...s, lvl: s.lvl + 1 } : s));
    const station = draft.stations.find((s) => s.id === work.station);
    if (station) draft.known = reveal(draft.known, world, { ...stationRect(station), r: STATION_SIGHT });
  } else if (work.kind === 'found') {
    raiseOutpost(draft, work);
    draft.known = reveal(draft.known, world, { ...outpostRect(work), r: OUTPOST_SIGHT });
  } else if (work.kind === 'tower') {
    draft.roadTowers =
      work.tower === undefined
        ? [...draft.roadTowers, { id: work.id, seg: work.seg, tile: work.tile, lvl: 1 }]
        : draft.roadTowers.map((t) => (t.id === work.tower ? { ...t, lvl: t.lvl + 1 } : t));
    draft.known = reveal(draft.known, world, { x: Math.floor(work.x), y: Math.floor(work.y), w: 1, h: 1, r: TOWER_SIGHT });
  } else if (work.kind === 'repair') {
    finishRepair(draft, work.target, work.buildEnd);
  } else if (work.kind === 'pave') {
    draft.paved = pave(draft, work.tiles, work.lvl);
  } else if (work.kind === 'road') {
    draft.roads = changeRoads(world, draft.roads, work.tiles);
    for (const i of work.tiles) {
      draft.known = reveal(draft.known, world, { x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1, r: ROAD_SIGHT });
    }
  }
}

/**
 * Schließt alles ab, was bis time fertig ist, immer das Früheste zuerst. Aus der Warteschlange
 * rückt genau zum Ende des Vorgängers nach, auch mehrmals nach langer Abwesenheit.
 * Ersetzt nur dann draft.base.
 */
function finishJobs(draft, time) {
  for (let job = crewJobs(draft)[0]; job && job.end <= time; job = crewJobs(draft)[0]) {
    const { kind, id, end } = job;
    if (kind === 'work') finishWork(draft, id);
    else if (kind === 'clearing') finishClear(draft, id);
    else Object.assign(draft, mapBuildings(draft, (b) => (b.id === id ? finished(b) : b)));
    startQueued(draft, end);
  }
}

/** Ein Schritt von 10 s. Verändert draft (res und pending müssen eigene Kopien sein). */
export function step(draft) {
  draft.simTime += STEP_MS;
  finishJobs(draft, draft.simTime);
  raidStep(draft);
  healStep(draft);
  produce(draft);
}

/** Neu entdeckte Fundstellen merken (true = noch nicht gemeldet) und was Bauwerke draußen sehen. */
function lookOutside(draft, now) {
  const world = worldFor(draft.seed);
  const fresh = lodesOf(world, draft.seed).filter((l) => !(l.key in draft.found) && lodeKnown(draft, l));
  if (fresh.length) draft.found = { ...draft.found, ...Object.fromEntries(fresh.map((l) => [l.key, true])) };
  if (!draft.stations.length && !outpostsOf(draft).length && !Object.keys(draft.roads).length) return;
  for (const source of sightSources({ ...draft, probes: [] }, world, now).slice(1)) markSeen(draft, world, source, now);
}

/** Alle Zeiten der Aufträge draußen um ms verschieben. */
const shiftWorks = (works, ms) => works.map((w) => ({ ...w, start: w.start + ms, buildEnd: w.buildEnd + ms }));

/** Rechnet bis now weiter, höchstens 8 Stunden weit (mit Nachtbetrieb 12). Verändert den übergebenen Stand nie. */
export function tick(state, now) {
  const draft = { ...state, res: { ...state.res }, pending: { ...state.pending } };
  draft.raidPeace ??= now + RAID_PEACE_MS;
  if (now < draft.lastTick) {
    // Uhr zurückgestellt: kein Ertrag, Bauten und Zündung dauern höchstens ihre volle Zeit.
    const coil = coilOf(draft.base);
    // Sonden, Ersatz und "zuletzt gesehen" wandern mit der Uhr.
    Object.assign(draft, shiftProbes(draft, now - draft.lastTick), shiftRaids(draft, now - draft.lastTick));
    draft.boostUntil =
      draft.boostUntil > draft.simTime ? Math.min(draft.boostUntil, now + BOOST_MIN[coil?.lvl ?? 0] * 60000) : 0;
    draft.simTime = draft.lastTick = now;
    draft.works = draft.works.map((w) => {
      const length = w.buildEnd - w.start;
      return w.buildEnd <= now + length ? w : { ...w, start: now, buildEnd: now + length };
    });
    draft.clearing = draft.clearing.map((c) => (c.buildEnd <= now + c.buildMs ? c : { ...c, start: now, buildEnd: now + c.buildMs }));
    const latest = (b) => Math.min(b.buildEnd, now + jobSeconds(b) * 1000);
    Object.assign(
      draft,
      mapBuildings(draft, (b) => (b.buildEnd === null || latest(b) === b.buildEnd ? b : { ...b, buildEnd: latest(b) })),
    );
  }
  const end = Math.min(now, draft.lastTick + OFFLINE_CAP_MS);
  while (draft.simTime + STEP_MS <= end) step(draft);
  // Nachtbetrieb: Solange Helium da ist, läuft die Basis länger.
  const night = Math.min(now, draft.lastTick + OFFLINE_CAP_MS + NIGHT_MS);
  const perStep = (NIGHT_HELIUM_PER_HOUR * STEP_MS) / HOUR_MS;
  while (draft.night && draft.simTime + STEP_MS <= night && draft.res.helium >= perStep) {
    draft.res.helium -= perStep;
    step(draft);
  }
  // Der Rest der Abwesenheit zählt nicht.
  if (draft.simTime + STEP_MS <= now) {
    skipBursts(draft, now - draft.simTime);
    draft.simTime = now;
    skipRaids(draft);
  }
  // Damit die Anzeige sekundengenau ist.
  finishJobs(draft, now);
  advanceProbes(draft, now);
  lookOutside(draft, now);
  draft.lastTick = now;
  return draft;
}

/** Test-Modus: alle laufenden Aufträge sofort fertig, ohne Ertrag. */
export function finishBuild(state, now) {
  const draft = {
    ...mapBuildings(state, (b) => (b.buildEnd === null ? b : { ...b, buildEnd: now })),
    works: state.works.map((w) => ({ ...w, buildEnd: now })),
    // Auch eine Kolonne ist gleich ganz fertig.
    clearing: state.clearing.map((c) => ({ ...c, buildEnd: now, tiles: c.tiles.map((p) => ({ ...p, ms: 0 })) })),
  };
  finishJobs(draft, now);
  return draft;
}

/** Test-Modus: nur das Räumen sofort fertig. */
export function finishClearing(state, now) {
  const draft = { ...state, res: { ...state.res }, clearing: state.clearing.map((c) => ({ ...c, buildEnd: now, tiles: c.tiles.map((p) => ({ ...p, ms: 0 })) })) };
  while (draft.clearing.length) finishClear(draft, draft.clearing[0].id);
  startQueued(draft, now);
  return draft;
}

/** Test-Modus: tut so, als wären ms Millisekunden vergangen. */
export function shiftTime(state, ms, now) {
  const shifted = { ...state, ...shiftRaids(state, -ms) };
  return tick(
    {
      ...mapBuildings(shifted, (b) => (b.buildEnd === null ? b : { ...b, buildEnd: b.buildEnd - ms })),
      simTime: state.simTime - ms,
      lastTick: state.lastTick - ms,
      boostUntil: state.boostUntil && state.boostUntil - ms,
      works: shiftWorks(state.works, -ms),
      clearing: shiftWorks(state.clearing, -ms),
      ...shiftProbes(state, -ms),
    },
    now,
  );
}
