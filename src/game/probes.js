import { FAR_PROBE_FACTOR, FAR_PROBE_HELIUM, LOSS_MS, PROBE_CORE, PROBE_MAX_POINTS, PROBE_RANGE, PROBE_RANGE_PER_CORE, SHOOT_RANGE } from './balance.js';
import { bossAt, bossesNear, bossesOf, markBoss } from './boss.js';
import { PROBES, probeType, rulesOf } from './factions.js';
import { dronesAt, isAlive, probeAt, sideAt, SPREAD, stepMs, typeOf } from './flight.js';
import { patrolSpot, patrolsNear } from './patrols.js';
import { pathLength, planRoute, pointAlong } from './route.js';
import { aiHomes, distance, homePlot, inSight, isKnown, markSeen, plotRect, reveal, worldFor } from './sight.js';

// Sonden: state.probes = [{ id, kind (PROBES), points, start, hits (je Drohne), side (flight.js), done, tiles,
// returning, leapt }]. Position und Schicksal folgen aus Weg und Startzeit, egal ob das Spiel offen war.
// Die Art bleibt, auch wenn man im Test-Modus die Fraktion wechselt.

export { probeAt } from './flight.js';

/** So weit kann eine Patrouille ihren Sektor verlassen und noch treffen. */
const PATROL_MARGIN = 12;

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

export const probeCount = (state) => PROBE_CORE.filter((level) => coreLvl(state) >= level).length || 1;
/** far: Fernsonde, kostet Helium je Befehl. */
export const probeRange = (state, far = false) =>
  (PROBE_RANGE + PROBE_RANGE_PER_CORE * (Math.max(1, coreLvl(state)) - 1)) * (far ? FAR_PROBE_FACTOR : 1);
export const launchCost = (state, tiles) => probeType(state).start + probeType(state).tile * tiles;

/** Wie viele Kacheln ein Weg kostet. */
export const routeTiles = (points) => Math.ceil(pathLength(points) - 0.25);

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
        .map((s) => ({ by: s.kind, x: s.x + 1, y: s.y + 1, w: 0, h: 0 })),
      ...aiHomes(seed).map((index) => ({ by: 'ai', home: index, ...plotRect(world, index) })),
    ];
    bySeed.set(seed, list);
  }
  return list;
}

/** Wie weit by auf eine Sonde dieser Art schießt, -1 wenn er sie nie bemerkt. */
export function shotRange(kind, by) {
  const { shot, fall } = PROBES[kind];
  return fall && by === 'patrol' ? -1 : SHOOT_RANGE[by] * shot[0] + shot[1];
}

/** Wer eine Sonde an dieser Stelle treffen kann: eine Funktion der Zeit wie shooterAt, null wenn niemand. */
function threatsAt(state, world, at, kind) {
  const fixed = fixedShooters(state.seed, world).find((s) => distance(world, s, at) <= shotRange(kind, s.by));
  if (fixed) {
    const shooter = { by: fixed.by, x: fixed.x + fixed.w / 2, y: fixed.y + fixed.h / 2 };
    return () => shooter;
  }
  const range = shotRange(kind, 'patrol');
  const patrols = range < 0 ? [] : patrolsNear(world, at.x, at.y, PATROL_MARGIN);
  const bosses = bossesNear(world, at, PATROL_MARGIN);
  if (!patrols.length && !bosses.length) return null;
  return (time) => {
    for (const boss of bosses) {
      const p = bossAt(state, world, boss, time);
      if (!p.resting && distance(world, p, at) <= shotRange(kind, 'boss')) return { by: 'boss', x: p.x, y: p.y };
    }
    for (const patrol of patrols) {
      const p = patrolSpot(state, world, patrol, time);
      if (distance(world, p, at) <= range) return { by: 'patrol', x: p.x, y: p.y };
    }
    return null;
  };
}

/** Wer eine Sonde der Art kind an der Stelle zur Zeit time trifft: { by, x, y } (Ort des Schützen) oder null. */
export const shooterAt = (state, world, at, time, kind) => threatsAt(state, world, at, kind)?.(time) ?? null;

const fates = new WeakMap();

/**
 * Was aus dem laufenden Befehl wird, geprüft an jeder ganzen Kachel und im Stand im selben Takt:
 * { until, how: 'shot' | 'home' | 'turn' | 'end', hitSteps (je Drohne), downs: [{ drone, step, by }] }.
 * Nie vorab anzeigen.
 */
export function probeFate(state, world, probe) {
  const key = `${probe.start},${probe.hits},${state.immortal ? 1 : 0},${state.bossShift ?? 0}`;
  const cached = fates.get(probe.points);
  if (cached?.key === key) return cached.fate;
  const { stay, endurance, fall } = typeOf(probe);
  const step = stepMs(probe);
  const length = Math.ceil(pathLength(probe.points));
  const last = probe.returning ? length : stay / step;
  const hitSteps = probe.hits.map(() => []);
  const downs = [];
  const how = probe.returning ? 'home' : fall ? 'end' : 'turn';
  let fate = { until: probe.start + last * step, how, hitSteps, downs };
  const living = new Set(probe.hits.map((_, i) => i).filter((i) => isAlive(probe, i)));
  // Ab hier steht sie: Dann muss nicht mehr jeder Schritt alle Schützen suchen.
  const still = Math.max(length, probe.hits.length > 1 ? SPREAD : 0);
  let standing = null;
  for (let k = 1; k <= last && living.size && !state.immortal; k++) {
    const threats = standing ?? dronesAt(probe, k).map((at) => threatsAt(state, world, at, probe.kind));
    if (k >= still) standing = threats;
    if (standing?.every((threat) => !threat)) break;
    const time = probe.start + k * step;
    for (const i of [...living]) {
      const shooter = threats[i]?.(time);
      if (!shooter) continue;
      hitSteps[i].push(k);
      if (probe.hits[i] + hitSteps[i].length < endurance) continue;
      downs.push({ drone: i, step: k, by: shooter.by });
      living.delete(i);
    }
    if (!living.size) fate = { ...fate, until: time, how: 'shot' };
  }
  fates.set(probe.points, { key, fate });
  return fate;
}

/** Treffer je Drohne bis zur Zeit now. */
export function probeHits(state, world, probe, now) {
  const step = Math.floor((now - probe.start) / stepMs(probe));
  const { hitSteps } = probeFate(state, world, probe);
  return probe.hits.map((hits, i) => hits + hitSteps[i].filter((k) => k <= step).length);
}

/** Aufdecken bis zum Schritt step. Verändert nur draft selbst. */
function look(draft, world, probe, step) {
  const arrive = Math.max(Math.ceil(pathLength(probe.points)), probe.hits.length > 1 ? SPREAD : 0);
  const { downs } = probeFate(draft, world, probe);
  const r = typeOf(probe).sight;
  /** Letzter Schritt jeder Drohne, -1 wenn sie schon vor diesem Befehl abgeschossen war. */
  const ends = probe.hits.map((_, i) => (isAlive(probe, i) ? Math.min(step, downs.find((d) => d.drone === i)?.step ?? step) : -1));
  for (let k = probe.done + 1; k <= Math.min(step, arrive); k++) {
    const drones = dronesAt(probe, k);
    for (const [i, at] of drones.entries()) {
      if (k > ends[i]) continue;
      const source = { ...at, r };
      draft.known = reveal(draft.known, world, source);
      markSeen(draft, world, source, probe.start + k * stepMs(probe));
      markBoss(draft, world, source, probe.start + k * stepMs(probe));
    }
  }
  // Im Stand zählt für "zuletzt gesehen" nur der letzte Blick.
  for (const [i, at] of dronesAt(probe, arrive).entries()) {
    if (ends[i] <= arrive) continue;
    markSeen(draft, world, { ...at, r }, probe.start + ends[i] * stepMs(probe));
    // Auch im Stand kann ein Boss vorbeikommen.
    if (!bossesNear(world, at, r).length) continue;
    for (let k = Math.max(probe.done, arrive) + 1; k <= ends[i]; k++) markBoss(draft, world, { ...at, r }, probe.start + k * stepMs(probe));
  }
}

/** Dieselbe Sonde mit einem neuen Weg ab der Zeit now. */
function nextOrder(state, world, probe, now, points, change) {
  const side = sideAt(probe, (now - probe.start) / stepMs(probe));
  return { ...probe, points, start: now, hits: probeHits(state, world, probe, now), side, done: 0, tiles: 0, returning: false, ...change };
}

/** Bringt alle Sonden auf die Zeit now. Verändert nur draft selbst. */
export function advanceProbes(draft, now) {
  if (!draft.probes.length && !draft.probeLosses.length && !draft.probeReady.length) return;
  const world = worldFor(draft.seed);
  const probes = [];
  const lost = [];
  const ready = [];
  for (let probe of draft.probes) {
    for (;;) {
      const fate = probeFate(draft, world, probe);
      const time = Math.min(now, fate.until);
      const step = Math.floor((time - probe.start) / stepMs(probe));
      look(draft, world, probe, step);
      const down = fate.downs.filter((d) => d.step <= step);
      for (const { drone, step: at, by } of down) {
        const { x, y } = dronesAt(probe, at)[drone];
        lost.push({ x, y, at: probe.start + at * stepMs(probe), by, kind: probe.kind, unread: true });
      }
      const ending = fate.until <= now;
      if (!ending || fate.how === 'turn') {
        // Abgeschossene sind ab jetzt am vollen Trefferstand zu erkennen, für die übrigen ändert sich nichts.
        const { endurance } = typeOf(probe);
        if (down.length) probe = { ...probe, hits: probe.hits.map((n, i) => (down.some((d) => d.drone === i) ? endurance : n)) };
      }
      if (!ending) {
        probes.push(step > probe.done ? { ...probe, done: step } : probe);
        break;
      }
      if (fate.how !== 'turn') {
        // Was fehlt, wird nachgebaut. Eine Abwurfsonde kommt nie zurück.
        const { endurance, rebuild } = typeOf(probe);
        const gone = fate.how === 'end' ? 1 : probe.hits.filter((n, i) => n >= endurance || fate.downs.some((d) => d.drone === i)).length;
        if (gone) ready.push(fate.until + gone * rebuild);
        break;
      }
      // Zeit um: Die Sonde fliegt heim.
      probe = nextOrder(draft, world, probe, fate.until, planRoute(world, [probeAt(probe, fate.until), homeCentre(draft, world)]), { returning: true });
    }
  }
  if (probes.length !== draft.probes.length || probes.some((p, i) => p !== draft.probes[i])) draft.probes = probes;
  if (lost.length) {
    draft.probeLosses = [...draft.probeLosses, ...lost];
  }
  if (ready.length) draft.probeReady = [...draft.probeReady, ...ready];
  if (draft.probeLosses.some((l) => l.at + LOSS_MS <= now)) {
    draft.probeLosses = draft.probeLosses.filter((l) => l.at + LOSS_MS > now);
  }
  if (draft.probeReady.some((t) => t <= now)) draft.probeReady = draft.probeReady.filter((t) => t > now);
}

/** Alle gemerkten Zeiten um ms verschieben (Uhr zurückgestellt, Test-Modus). */
export function shiftProbes(state, ms) {
  return {
    probes: state.probes.map((p) => ({ ...p, start: p.start + ms, leapt: p.leapt && { ...p.leapt, at: p.leapt.at + ms } })),
    probeReady: state.probeReady.map((t) => t + ms),
    probeLosses: state.probeLosses.map((l) => ({ ...l, at: l.at + ms })),
    seen: Object.fromEntries(Object.entries(state.seen).map(([i, t]) => [i, t + ms])),
  };
}

/** Der Weg eines neuen Befehls von from aus durch die angetippten Stellen, auf die Reichweite gekürzt. */
export function orderRoute(state, world, from, taps, far = false) {
  return planRoute(world, [from, ...taps.slice(0, PROBE_MAX_POINTS)], probeRange(state, far));
}

/** Warum keine neue Sonde starten kann: 'none', 'rebuild', 'points', 'dark', 'range', 'helium', 'cost' oder null. */
export function probeBlocker(state, world, taps, now, far = false) {
  if (!freeProbes(state, now)) return state.probes.length < probeCount(state) ? 'rebuild' : 'none';
  if (!taps.length || taps.length > PROBE_MAX_POINTS) return 'points';
  if (probeType(state).fall) {
    // Sie fällt nur auf Land, das man schon einmal gesehen hat.
    const [at] = planRoute(world, taps.slice(-1));
    if (!isKnown(state, world, at.x, at.y)) return 'dark';
    return state.res.energy < launchCost(state, 0) ? 'cost' : null;
  }
  const points = planRoute(world, [homeCentre(state, world), ...taps]);
  if (routeTiles(points) > probeRange(state, far)) return 'range';
  if (far && state.res.helium < FAR_PROBE_HELIUM) return 'helium';
  return state.res.energy < launchCost(state, routeTiles(points)) ? 'cost' : null;
}

export function startProbe(state, world, taps, now, far = false) {
  if (probeBlocker(state, world, taps, now, far)) return state;
  const { fall, drones } = probeType(state);
  const target = taps.at(-1);
  const points = planRoute(world, fall ? [target, target] : [homeCentre(state, world), ...taps]);
  const tiles = routeTiles(points);
  const probe = {
    id: 1 + Math.max(0, ...state.probes.map((p) => p.id)),
    kind: rulesOf(state).probe,
    points,
    start: now + fall,
    hits: Array(drones).fill(0),
    side: { x: 0, y: 0 },
    // Nach dem Aufschlag deckt schon der nullte Schritt auf.
    done: fall ? -1 : 0,
    tiles,
    returning: false,
    leapt: null,
  };
  const helium = state.res.helium - (far && !fall ? FAR_PROBE_HELIUM : 0);
  return { ...state, res: { ...state.res, energy: state.res.energy - launchCost(state, tiles), helium }, probes: [...state.probes, probe] };
}

/** Energie für noch nicht geflogene Kacheln des laufenden Befehls. */
export function refundOf(probe, now) {
  const flown = Math.ceil(Math.max(0, (now - probe.start) / stepMs(probe)));
  return typeOf(probe).tile * Math.max(0, probe.tiles - flown);
}

/** Ersetzt den Befehl einer Sonde in der Luft. route(world, from) liefert den neuen Weg. */
function order(state, world, id, now, route, returning, far = false) {
  const draft = { ...state };
  advanceProbes(draft, now);
  const probe = draft.probes.find((p) => p.id === id);
  if (!probe || typeOf(probe).fall) return state;
  const points = route(draft, probeAt(probe, now));
  const tiles = returning ? 0 : routeTiles(points);
  const energy = draft.res.energy + refundOf(probe, now) - typeOf(probe).tile * tiles;
  // Heimflug und Anhalten sind immer möglich, auch weit draußen.
  if (energy < 0 || (!returning && tiles > probeRange(draft, far))) return state;
  if (far && draft.res.helium < FAR_PROBE_HELIUM) return state;
  const next = nextOrder(draft, world, probe, now, points, { tiles, returning });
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

/** Heimflug geradeaus. Auch dabei kann sie getroffen werden. Eine Abwurfsonde wird aufgegeben. */
export function recallProbe(state, world, id, now) {
  const probe = state.probes.find((p) => p.id === id);
  if (probe && typeOf(probe).fall) {
    return { ...state, probes: state.probes.filter((p) => p !== probe), probeReady: [...state.probeReady, now + typeOf(probe).rebuild] };
  }
  return order(state, world, id, now, (s, from) => planRoute(world, [from, homeCentre(s, world)]), true);
}

/** Kann diese Sonde jetzt springen? */
export function canLeap(probe, now) {
  return typeOf(probe).leap > 0 && !probe.leapt && pathLength(probe.points) - (now - probe.start) / stepMs(probe) >= 1;
}

/** Sprung auf dem eigenen Weg voraus, einmal je Flug. Unterwegs sieht sie alles, und niemand trifft sie. */
export function leapProbe(state, world, id, now) {
  const draft = { ...state };
  advanceProbes(draft, now);
  const probe = draft.probes.find((p) => p.id === id);
  if (!probe || !canLeap(probe, now)) return state;
  const { leap, sight } = typeOf(probe);
  const flown = (now - probe.start) / stepMs(probe);
  const far = Math.min(leap, pathLength(probe.points) - flown);
  for (let k = 0; k < far + 1; k++) {
    const source = { ...pointAlong(probe.points, flown + Math.min(k, far)), r: sight };
    draft.known = reveal(draft.known, world, source);
    markSeen(draft, world, source, now);
    markBoss(draft, world, source, now);
  }
  let passed = 0;
  const ahead = probe.points.filter((p, i) => {
    if (i) passed += pathLength([probe.points[i - 1], p]);
    return passed > flown + far;
  });
  const landing = pointAlong(probe.points, flown + far);
  const points = planRoute(world, [landing, ...(ahead.length ? ahead : [landing])]);
  const change = { tiles: probe.returning ? 0 : routeTiles(points), returning: probe.returning, leapt: { ...probeAt(probe, now), at: now } };
  const next = nextOrder(draft, world, probe, now, points, change);
  return { ...draft, probes: draft.probes.map((p) => (p === probe ? next : p)) };
}

/** Schussfelder, die man kennt, gegen eine Sonde der Art kind: [{ x, y, w, h, r }]. */
export function dangerFields(state, world, now, kind = rulesOf(state).probe) {
  const fields = fixedShooters(state.seed, world).filter((s) =>
    s.by === 'ai' ? state.seen[s.home] !== undefined : isKnown(state, world, s.x, s.y),
  );
  const home = homeCentre(state, world);
  const patrols = patrolsNear(world, home.x, home.y, world.h)
    .map((patrol) => patrolSpot(state, world, patrol, now))
    .filter((p) => inSight(state, world, p.x, p.y, now))
    .map((p) => ({ by: 'patrol', x: p.x, y: p.y, w: 0, h: 0 }));
  const bosses = bossesOf(world)
    .map((boss) => bossAt(state, world, boss, now))
    .filter((p) => inSight(state, world, p.x, p.y, now))
    .map((p) => ({ by: 'boss', x: p.x, y: p.y, w: 0, h: 0 }));
  return [...fields, ...bosses, ...patrols].map((s) => ({ ...s, r: shotRange(kind, s.by) })).filter(({ r }) => r >= 0);
}

/** Durch wie viele dieser Schussfelder eine Sonde der Art kind auf diesem Weg kommt. */
export function routeDanger(world, points, fields, kind) {
  const total = pathLength(points);
  const probe = { kind, points, side: { x: 0, y: 0 } };
  const spots = [];
  for (let d = 0; d <= total + 0.5; d += 0.5) spots.push(...dronesAt(probe, d));
  return fields.filter((field) => spots.some((at) => distance(world, field, at) <= field.r)).length;
}
