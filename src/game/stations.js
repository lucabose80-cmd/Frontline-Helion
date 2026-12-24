import {
  CORE_TITAN,
  HIGH,
  LOW,
  MARCH_MAX,
  MARCH_MIN,
  PAVE_COST,
  OUTER_CAP_PER_CORE,
  RICH_FACTOR,
  STATION_CORE,
  STATION_COST,
  STATION_ENERGY,
  STATION_MAX_LEVEL,
  STATION_RATE,
  STATION_SECONDS,
  STATION_UPGRADE_COST,
  COST,
} from './balance.js';
import { BUILD_SECONDS } from './buildings.js';
import { crewBusy, freeCrew, startQueued } from './crews.js';
import { rulesOf } from './factions.js';
import { lodeByKey } from './lodes.js';
import { factionName } from './names.js';
import { tilePath } from './paths.js';
import { teamMs } from './people.js';
import { canPay, charge } from './resources.js';
import { changeRoads, isLinked, linkedSteps, planRoad, roadCost, roadLegs, roadLevel, roadSecondsPerTile, roadStretch, roadTarget, stationRect } from './roads.js';
import { deltaY } from './ring.js';
import { homePlot, isKnown, worldFor } from './sight.js';

// Stationen auf den Fundstellen und Bauaufträge im freien Land:
// state.stations = [{ id, lode, x, y, lvl }], state.works = [{ id, kind, start, march, buildEnd, crew,
// paid, station, tiles }]. kind ist 'station', 'road', 'found'
// (outposts.js), 'tower' (towers.js), 'pave' (paving.js) oder 'repair' (raiders.js), spätere Stände ergänzen weitere.

export const STATION_KINDS = {
  titan: { type: 'titanmine', name: 'Titanmine', resource: 'titan' },
  helium: { type: 'collector', name: 'Heliumsammler', resource: 'helium' },
};

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

export const outerCap = (state) => OUTER_CAP_PER_CORE * coreLvl(state);
/** Je Außenposten eine Station mehr. */
export const stationLimit = (state) =>
  STATION_CORE.filter((level) => coreLvl(state) >= level).length + (state.outposts?.length ?? 0) + rulesOf(state).stations;
export const stationCore = () => STATION_CORE[0];
/** Höchstens ein Heliumsammler, damit für alle genug da ist. */
export const heliumLimit = () => 1;
export const stationMaxLevel = (state) => Math.min(STATION_MAX_LEVEL, Math.ceil(coreLvl(state) / 2));
/** Belegt der Straßenbau einen Trupp? */
export const roadNeedsCrew = (state) => rulesOf(state).road.crew;

export const lodeOf = (state, station) => lodeByKey(worldFor(state.seed), state.seed, station.lode);
export const stationAt = (state, lodeKey) => state.stations.find((s) => s.lode === lodeKey);

export function stationRate(state, station, lvl = station.lvl) {
  const { kind, rich } = lodeOf(state, station);
  return STATION_RATE[kind] * (rich ? RICH_FACTOR : 1) * HIGH[lvl] * rulesOf(state).road.haul;
}
export const stationUse = (state, station, lvl = station.lvl) => STATION_ENERGY * LOW[lvl];

/** Ertrag einer neuen Station auf dieser Fundstelle je Stunde. */
export const lodeRate = (lode) => STATION_RATE[lode.kind] * (lode.rich ? RICH_FACTOR : 1);

export const workFor = (state, kind, stationId) => state.works.find((w) => w.kind === kind && w.station === stationId);

/** Anmarsch in Sekunden vom Baufeld zu einer Stelle. Schnelle Straßen kürzen ihn ab. */
export function marchSeconds(state, x, y) {
  const world = worldFor(state.seed);
  const plot = homePlot(state, world);
  const { speed } = rulesOf(state).road;
  let length = tilePath(world, plot, x, y).length;
  if (speed > 1) {
    // Die Straße entlang und das letzte Stück querfeldein.
    for (const [i, steps] of linkedSteps(state)) {
      const rest = Math.abs((i % world.w) - Math.floor(x)) + Math.abs(deltaY(world, Math.floor(i / world.w), Math.floor(y)));
      length = Math.min(length, Math.ceil(steps / speed) + rest);
    }
  }
  return Math.min(MARCH_MAX, Math.max(MARCH_MIN, length));
}

const lodeKnown = (state, lode) => {
  const world = worldFor(state.seed);
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) if (isKnown(state, world, lode.x + dx, lode.y + dy)) return true;
  }
  return false;
};
export { lodeKnown };

/** Warum hier keine Station entstehen kann: 'dark', 'taken', 'core', 'helium', 'limit', 'busy', 'cost' oder null. */
export function stationBlocker(state, lode) {
  if (!lodeKnown(state, lode)) return 'dark';
  if (stationAt(state, lode.key)) return 'taken';
  if (coreLvl(state) < stationCore(state)) return 'core';
  if (lode.kind === 'helium' && state.stations.filter((s) => lodeOf(state, s).kind === 'helium').length >= heliumLimit(state)) return 'helium';
  if (state.stations.length >= stationLimit(state)) return 'limit';
  if (crewBusy(state)) return 'busy';
  if (!canPay(state.res, stationCost(state))) return 'cost';
  return null;
}

export const stationCost = () => ({ alloy: STATION_COST });
export const stationUpgradeCost = (state, station) => ({ alloy: STATION_UPGRADE_COST * COST[station.lvl] });
export const stationSeconds = (station) => (station.lvl === 0 ? STATION_SECONDS : BUILD_SECONDS[station.lvl]);

/** Neuer Bauauftrag draußen. work: ohne Zeiten und Trupp. */
export function addWork(state, work, x, y, seconds, now, needsCrew = true) {
  const march = marchSeconds(state, x, y);
  const crew = needsCrew ? freeCrew(state) : null;
  const next = { ...work, id: state.outerId, start: now, march, buildEnd: now + march * 1000 + teamMs(state, seconds), crew };
  return { ...state, outerId: state.outerId + 1, works: [...state.works, next], res: charge(state.res, work.paid) };
}

export function startStation(state, key, now) {
  const lode = lodeByKey(worldFor(state.seed), state.seed, key);
  if (!lode || stationBlocker(state, lode)) return state;
  const id = state.outerId;
  const station = { id, lode: key, x: lode.x, y: lode.y, lvl: 0 };
  const next = { ...state, outerId: id + 1, stations: [...state.stations, station] };
  return addWork(next, { kind: 'station', station: id, paid: stationCost(state) }, lode.x + 1, lode.y + 1, STATION_SECONDS, now);
}

/** 'working', 'max', 'core', 'busy', 'cost' oder null. */
export function stationUpgradeBlocker(state, station) {
  if (workFor(state, 'station', station.id)) return 'working';
  if (station.lvl >= STATION_MAX_LEVEL) return 'max';
  if (station.lvl >= stationMaxLevel(state)) return 'core';
  if (crewBusy(state)) return 'busy';
  if (!canPay(state.res, stationUpgradeCost(state, station))) return 'cost';
  return null;
}

export function upgradeStation(state, id, now) {
  const station = state.stations.find((s) => s.id === id);
  if (!station || stationUpgradeBlocker(state, station)) return state;
  const work = { kind: 'station', station: id, paid: stationUpgradeCost(state, station) };
  return addWork(state, work, station.x + 1, station.y + 1, stationSeconds(station), now);
}

/** Auftrag abbrechen, die Kosten kommen voll zurück. Eine Station ohne Stufe verschwindet. */
export function cancelWork(state, id, now = state.lastTick) {
  const work = state.works.find((w) => w.id === id);
  if (!work) return state;
  const next = { ...state, works: state.works.filter((w) => w !== work), res: charge(state.res, work.paid, -1) };
  if (work.kind === 'station') next.stations = state.stations.filter((s) => s.id !== work.station || s.lvl > 0);
  startQueued(next, now);
  return next;
}

/** Halbe Kosten aller gebauten Stufen. */
export function leaveRefund(state, station) {
  let alloy = station.lvl > 0 ? STATION_COST : 0;
  for (let lvl = 1; lvl < station.lvl; lvl++) alloy += STATION_UPGRADE_COST * COST[lvl];
  return { alloy: Math.floor(alloy / 2) };
}

/** Station aufgeben. Ein laufender Auftrag wird vorher abgebrochen. */
export function leaveStation(state, id, now = state.lastTick) {
  const station = state.stations.find((s) => s.id === id);
  if (!station) return state;
  const work = workFor(state, 'station', id);
  const free = work ? cancelWork(state, work.id, now) : state;
  if (!free.stations.some((s) => s.id === id)) return free;
  return { ...free, stations: free.stations.filter((s) => s.id !== id), res: charge(free.res, leaveRefund(free, station), -1) };
}

/** Name einer Station auf einer Fundstelle der Art kind, mit look wie bei dieser Fraktion. */
export const stationName = (kind, look) => factionName(look, STATION_KINDS[kind].type) ?? STATION_KINDS[kind].name;

/** Name eines Straßenziels; Außenposten sind nummeriert, sobald es mehrere gibt. null ist die Basis. */
export function targetName(state, id, look) {
  if (id === null) return 'Basis';
  const post = state.outposts.findIndex((o) => o.id === id);
  if (post >= 0) return state.outposts.length > 1 ? `Außenposten ${post + 1}` : 'Außenposten';
  return stationName(lodeOf(state, roadTarget(state, id)).kind, look);
}

/**
 * Wohin ein angebundener Außenposten eine Straße weiterführen kann, Unverbundenes zuerst, dann nach
 * Entfernung: [{ id, linked }]. Zu Verbundenem entsteht ein zweiter Weg.
 */
export function relayTargets(state, post) {
  if (!isLinked(state, post)) return [];
  const world = worldFor(state.seed);
  const middle = (target) => {
    const { x, y, w, h } = stationRect(target);
    return { x: x + w / 2, y: y + h / 2 };
  };
  const at = middle(post);
  const far = (target) => Math.hypot(middle(target).x - at.x, deltaY(world, at.y, middle(target).y));
  const before = roadLegs(state, post).at(-1).from;
  return [...state.stations, ...state.outposts]
    .filter((t) => t.id !== post.id && t.id !== before && !workFor(state, 'road', t.id))
    .filter((t) => roadLegs(state, t).at(-1)?.from !== post.id)
    .map((t) => ({ id: t.id, linked: isLinked(state, t), far: far(t) }))
    .sort((a, b) => a.linked - b.linked || a.far - b.far || a.id - b.id)
    .map(({ id, linked }) => ({ id, linked }));
}

/**
 * Was die Straße kostet und dauert: { plan, cost, seconds, blocker }. blocker: 'path', 'connected',
 * 'pending', 'busy', 'cost'. from: Außenposten, von dem sie ausgehen soll.
 */
export function roadOffer(state, stationId, points, from = null) {
  const world = worldFor(state.seed);
  const station = roadTarget(state, stationId);
  const plan = station && planRoad(state, station, points, from);
  if (!plan) return { plan: null, cost: { alloy: 0 }, seconds: 0, blocker: 'path' };
  const cost = roadCost(state, plan.fresh);
  const first = plan.fresh[0] ?? plan.tiles[0];
  const march = marchSeconds(state, first % world.w, Math.floor(first / world.w));
  const seconds = march + teamMs(state, plan.fresh.length * roadSecondsPerTile(state)) / 1000;
  let blocker = null;
  if ((from === null && isLinked(state, station)) || !plan.fresh.length) blocker = 'connected';
  else if (workFor(state, 'road', stationId)) blocker = 'pending';
  else if (roadNeedsCrew(state) && crewBusy(state)) blocker = 'busy';
  else if (!canPay(state.res, cost)) blocker = 'cost';
  return { plan, cost, seconds, march, blocker };
}

export function startRoad(state, stationId, points, now, from = null) {
  const world = worldFor(state.seed);
  const { plan, cost, blocker } = roadOffer(state, stationId, points, from);
  if (blocker) return state;
  const first = plan.fresh[0];
  const work = { kind: 'road', station: stationId, tiles: plan.fresh, paid: cost };
  const seconds = plan.fresh.length * roadSecondsPerTile(state);
  return addWork(state, work, first % world.w, Math.floor(first / world.w), seconds, now, roadNeedsCrew(state));
}

/** Halbe Kosten des Stücks mit allen gebauten Stufen. */
export function removalRefund(state, x, y) {
  const alloy = roadStretch(state, x, y).reduce((sum, i) => {
    const factor = PAVE_COST.slice(0, roadLevel(state, i)).reduce((a, b) => a + b, 0);
    return sum + roadCost(state, [i]).alloy * factor;
  }, 0);
  return { alloy: Math.floor(alloy / 2) };
}

/** Ein Straßenstück abreißen, die Hälfte kommt zurück. Ein laufender Ausbau dort wird vorher abgebrochen. */
export function removeRoad(before, x, y, now = before.lastTick) {
  const tiles = roadStretch(before, x, y);
  if (!tiles.length) return before;
  const here = new Set(tiles);
  const state = before.works
    .filter((w) => w.kind === 'pave' && w.tiles.some((i) => here.has(i)))
    .reduce((s, w) => cancelWork(s, w.id, now), before);
  const world = worldFor(state.seed);
  const without = (roads) => changeRoads(world, roads, [], tiles);
  return { ...state, roads: without(state.roads), paved: state.paved.map(without), res: charge(state.res, removalRefund(state, x, y), -1) };
}
