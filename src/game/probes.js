import {
  FAR_PROBE_FACTOR,
  FAR_PROBE_HELIUM,
  LOSS_MS,
  PROBE_CORE,
  PROBE_ENDURANCE,
  PROBE_MAX_POINTS,
  PROBE_RANGE,
  PROBE_RANGE_PER_CORE,
  PROBE_REBUILD_MS,
  PROBE_RETURN_MS,
  PROBE_SECONDS_PER_TILE,
  PROBE_START_COST,
  PROBE_TILE_COST,
  SHOOT_RANGE,
} from './balance.js';
import { bossAt, bossesNear, bossesOf, markBoss } from './boss.js';
import { patrolSpot, patrolsNear } from './patrols.js';
import { pathLength, planRoute, pointAlong } from './route.js';
import {
  aiHomes,
  distance,
  homePlot,
  inSight,
  isKnown,
  markSeen,
  plotRect,
  probeSight,
  reveal,
  worldFor,
} from './sight.js';

// Sonden: state.probes = [{ id, points, start, hits, done, tiles, returning }].
// Position und Schicksal folgen aus Weg und Startzeit, egal ob das Spiel offen war.

const STEP = PROBE_SECONDS_PER_TILE * 1000;
/** So weit kann eine Patrouille ihren Sektor verlassen und noch treffen. */
const PATROL_MARGIN = 12;

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

export const probeCount = (state) => PROBE_CORE.filter((level) => coreLvl(state) >= level).length || 1;
/** far: Fernsonde, kostet Helium je Befehl. */
export const probeRange = (state, far = false) =>
  (PROBE_RANGE + PROBE_RANGE_PER_CORE * (Math.max(1, coreLvl(state)) - 1)) * (far ? FAR_PROBE_FACTOR : 1);
export const probeEndurance = () => PROBE_ENDURANCE;
export const flightSeconds = (tiles) => tiles * PROBE_SECONDS_PER_TILE;
export const launchCost = (tiles) => PROBE_START_COST + PROBE_TILE_COST * tiles;

/** Wie viele Kacheln ein Weg kostet. */
export const routeTiles = (points) => Math.ceil(pathLength(points) - 0.25);

export function probeAt(probe, time) {
  return pointAlong(probe.points, (time - probe.start) / STEP);
}

export function homeCentre(state, world) {
  const plot = homePlot(state, world);
  return { x: plot.x + plot.w / 2, y: plot.y + plot.h / 2 };
}

/** Sonden, die bereitstehen. */
export function freeProbes(state, now) {
  return Math.max(0, probeCount(state) - state.probes.length - state.probeReady.filter((t) => t > now).length);
}

const fixedCache = new WeakMap();
/** Alles, was fest steht und schießt: Stellungen und KI-Basen. */
function fixedShooters(seed, world) {
  let bySeed = fixedCache.get(world);
  if (!bySeed) fixedCache.set(world, (bySeed = new Map()));
  let list = bySeed.get(seed);
  if (!list) {
    list = [
      ...world.sites
        .filter((s) => s.kind === 'position')
        .map((s) => ({ by: s.kind, x: s.x + 1, y: s.y + 1, w: 0, h: 0, r: SHOOT_RANGE[s.kind] })),
      ...aiHomes(seed).map((index) => ({ by: 'ai', home: index, ...plotRect(world, index), r: SHOOT_RANGE.ai })),
    ];
    bySeed.set(seed, list);
  }
  return list;
}

/** Wer eine Sonde an der Stelle zur Zeit time trifft: { by, x, y } (Ort des Schützen) oder null. */
export function shooterAt(state, world, at, time) {
  for (const s of fixedShooters(state.seed, world)) {
    if (distance(world, s, at) <= s.r) return { by: s.by, x: s.x + s.w / 2, y: s.y + s.h / 2 };
  }
  for (const boss of bossesNear(world, at, PATROL_MARGIN)) {
    const p = bossAt(state, world, boss, time);
    if (distance(world, p, at) <= SHOOT_RANGE.boss) return { by: 'boss', x: p.x, y: p.y };
  }
  for (const patrol of patrolsNear(world, at.x, at.y, PATROL_MARGIN)) {
    const p = patrolSpot(state, world, patrol, time);
    if (distance(world, p, at) <= SHOOT_RANGE.patrol) return { by: 'patrol', x: p.x, y: p.y };
  }
  return null;
}

const fates = new WeakMap();

/**
 * Was aus dem laufenden Befehl wird, geprüft an jeder ganzen Kachel und im Stand alle 3 s:
 * { until, how: 'shot' | 'home' | 'turn', hitSteps, by }. Nie vorab anzeigen.
 */
export function probeFate(state, world, probe) {
  const key = `${probe.start},${probe.hits},${state.immortal ? 1 : 0}`;
  const cached = fates.get(probe.points);
  if (cached?.key === key) return cached.fate;
  const last = probe.returning ? Math.ceil(pathLength(probe.points)) : PROBE_RETURN_MS / STEP;
  const hitSteps = [];
  let fate = { until: probe.start + last * STEP, how: probe.returning ? 'home' : 'turn', hitSteps, by: null };
  for (let k = 1; k <= last && !state.immortal; k++) {
    const time = probe.start + k * STEP;
    const shooter = shooterAt(state, world, pointAlong(probe.points, k), time);
    if (!shooter) continue;
    hitSteps.push(k);
    if (probe.hits + hitSteps.length >= probeEndurance(state)) {
      fate = { until: time, how: 'shot', hitSteps, by: shooter.by };
      break;
    }
  }
  fates.set(probe.points, { key, fate });
  return fate;
}

/** Treffer bis zur Zeit now. */
export function probeHits(state, world, probe, now) {
  const step = Math.floor((now - probe.start) / STEP);
  return probe.hits + probeFate(state, world, probe).hitSteps.filter((k) => k <= step).length;
}

/** Aufdecken bis zum Schritt step. Verändert nur draft selbst. */
function look(draft, world, probe, step) {
  const arrive = Math.ceil(pathLength(probe.points));
  const source = (k) => ({ ...pointAlong(probe.points, k), r: probeSight(draft) });
  for (let k = probe.done + 1; k <= Math.min(step, arrive); k++) {
    draft.known = reveal(draft.known, world, source(k));
    markSeen(draft, world, source(k), probe.start + k * STEP);
  }
  // Auch im Stand kann ein Boss vorbeikommen.
  for (let k = probe.done + 1; k <= step; k++) markBoss(draft, world, source(k), probe.start + k * STEP);
  // Im Stand zählt für "zuletzt gesehen" nur der letzte Blick.
  if (step > arrive) markSeen(draft, world, source(arrive), probe.start + step * STEP);
}

/** Bringt alle Sonden auf die Zeit now. Verändert nur draft selbst. */
export function advanceProbes(draft, now) {
  if (!draft.probes.length && !draft.probeLosses.length && !draft.probeReady.length) return;
  const world = worldFor(draft.seed);
  const probes = [];
  const lost = [];
  for (let probe of draft.probes) {
    for (;;) {
      const fate = probeFate(draft, world, probe);
      const step = Math.floor((Math.min(now, fate.until) - probe.start) / STEP);
      look(draft, world, probe, step);
      if (fate.until > now) {
        probes.push(step > probe.done ? { ...probe, done: step } : probe);
        break;
      }
      if (fate.how === 'shot') {
        const { x, y } = probeAt(probe, fate.until);
        lost.push({ x, y, at: fate.until, by: fate.by, unread: true });
      }
      if (fate.how !== 'turn') break;
      // Zeit um: Die Sonde fliegt heim.
      const from = probe.points[probe.points.length - 1];
      probe = {
        ...probe,
        points: planRoute(world, [from, homeCentre(draft, world)]),
        start: fate.until,
        hits: probe.hits + fate.hitSteps.length,
        done: 0,
        tiles: 0,
        returning: true,
      };
    }
  }
  if (probes.length !== draft.probes.length || probes.some((p, i) => p !== draft.probes[i])) draft.probes = probes;
  if (lost.length) {
    draft.probeLosses = [...draft.probeLosses, ...lost];
    draft.probeReady = [...draft.probeReady, ...lost.map(({ at }) => at + PROBE_REBUILD_MS)];
  }
  if (draft.probeLosses.some((l) => l.at + LOSS_MS <= now)) {
    draft.probeLosses = draft.probeLosses.filter((l) => l.at + LOSS_MS > now);
  }
  if (draft.probeReady.some((t) => t <= now)) draft.probeReady = draft.probeReady.filter((t) => t > now);
}

/** Alle gemerkten Zeiten um ms verschieben (Uhr zurückgestellt, Test-Modus). */
export function shiftProbes(state, ms) {
  return {
    probes: state.probes.map((p) => ({ ...p, start: p.start + ms })),
    probeReady: state.probeReady.map((t) => t + ms),
    probeLosses: state.probeLosses.map((l) => ({ ...l, at: l.at + ms })),
    seen: Object.fromEntries(Object.entries(state.seen).map(([i, t]) => [i, t + ms])),
  };
}

/** Der Weg eines neuen Befehls von from aus durch die angetippten Stellen, auf die Reichweite gekürzt. */
export function orderRoute(state, world, from, taps, far = false) {
  return planRoute(world, [from, ...taps.slice(0, PROBE_MAX_POINTS)], probeRange(state, far));
}

/** Warum keine neue Sonde starten kann: 'none', 'rebuild', 'points', 'range', 'cost' oder null. */
export function probeBlocker(state, world, taps, now, far = false) {
  if (!freeProbes(state, now)) return state.probes.length < probeCount(state) ? 'rebuild' : 'none';
  if (!taps.length || taps.length > PROBE_MAX_POINTS) return 'points';
  const points = planRoute(world, [homeCentre(state, world), ...taps]);
  if (routeTiles(points) > probeRange(state, far)) return 'range';
  if (far && state.res.helium < FAR_PROBE_HELIUM) return 'helium';
  return state.res.energy < launchCost(routeTiles(points)) ? 'cost' : null;
}

export function startProbe(state, world, taps, now, far = false) {
  if (probeBlocker(state, world, taps, now, far)) return state;
  const points = planRoute(world, [homeCentre(state, world), ...taps]);
  const tiles = routeTiles(points);
  const id = 1 + Math.max(0, ...state.probes.map((p) => p.id));
  return {
    ...state,
    res: {
      ...state.res,
      energy: state.res.energy - launchCost(tiles),
      helium: state.res.helium - (far ? FAR_PROBE_HELIUM : 0),
    },
    probes: [...state.probes, { id, points, start: now, hits: 0, done: 0, tiles, returning: false }],
  };
}

/** Energie für noch nicht geflogene Kacheln des laufenden Befehls. */
export function refundOf(probe, now) {
  const flown = Math.ceil(Math.max(0, (now - probe.start) / STEP));
  return PROBE_TILE_COST * Math.max(0, probe.tiles - flown);
}

/** Ersetzt den Befehl einer Sonde in der Luft. route(world, from) liefert den neuen Weg. */
function order(state, world, id, now, route, returning, far = false) {
  const draft = { ...state };
  advanceProbes(draft, now);
  const probe = draft.probes.find((p) => p.id === id);
  if (!probe) return state;
  const points = route(draft, probeAt(probe, now));
  const tiles = returning ? 0 : routeTiles(points);
  const energy = draft.res.energy + refundOf(probe, now) - PROBE_TILE_COST * tiles;
  // Heimflug und Anhalten sind immer möglich, auch weit draußen.
  if (energy < 0 || (!returning && tiles > probeRange(draft, far))) return state;
  if (far && draft.res.helium < FAR_PROBE_HELIUM) return state;
  const next = { ...probe, points, start: now, hits: probeHits(draft, world, probe, now), done: 0, tiles, returning };
  const helium = draft.res.helium - (far ? FAR_PROBE_HELIUM : 0);
  return { ...draft, res: { ...draft.res, energy, helium }, probes: draft.probes.map((p) => (p.id === id ? next : p)) };
}

/** Neuer Weg ab der jetzigen Stelle. Kein Start, Treffer bleiben. */
export function redirectProbe(state, world, id, taps, now, far = false) {
  if (!taps.length || taps.length > PROBE_MAX_POINTS) return state;
  return order(state, world, id, now, (_, from) => planRoute(world, [from, ...taps]), false, far);
}

export function haltProbe(state, world, id, now) {
  return order(state, world, id, now, (_, from) => planRoute(world, [from, from]), false);
}

/** Heimflug geradeaus. Auch dabei kann sie getroffen werden. */
export function recallProbe(state, world, id, now) {
  return order(state, world, id, now, (s, from) => planRoute(world, [from, homeCentre(s, world)]), true);
}

/** Schussfelder, die man kennt: [{ x, y, w, h, r }]. */
export function dangerFields(state, world, now) {
  const fields = fixedShooters(state.seed, world).filter((s) =>
    s.by === 'ai' ? state.seen[s.home] !== undefined : isKnown(state, world, s.x, s.y),
  );
  const patrols = patrolsNear(world, homeCentre(state, world).x, homeCentre(state, world).y, world.h)
    .map((patrol) => patrolSpot(state, world, patrol, now))
    .filter((p) => inSight(state, world, p.x, p.y, now))
    .map((p) => ({ by: 'patrol', x: p.x, y: p.y, w: 0, h: 0, r: SHOOT_RANGE.patrol }));
  const bosses = bossesOf(world)
    .map((boss) => bossAt(state, world, boss, now))
    .filter((p) => inSight(state, world, p.x, p.y, now))
    .map((p) => ({ by: 'boss', x: p.x, y: p.y, w: 0, h: 0, r: SHOOT_RANGE.boss }));
  return [...fields, ...bosses, ...patrols];
}

/** Durch wie viele dieser Schussfelder der Weg führt. */
export function routeDanger(world, points, fields) {
  const total = pathLength(points);
  return fields.filter((field) => {
    for (let d = 0; d <= total + 0.5; d += 0.5) {
      if (distance(world, field, pointAlong(points, d)) <= field.r) return true;
    }
    return false;
  }).length;
}
