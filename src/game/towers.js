import { SUPPLY_MIN, TOWER_CORE_OFFSET, TOWER_COST, TOWER_GAP, TOWER_MAX_LEVEL, TOWER_SECONDS, TOWER_UPGRADE } from './balance.js';
import { crewBusy } from './crews.js';
import { rulesOf } from './factions.js';
import { commandLimit, supplyOf } from './outposts.js';
import { outpostsOf } from './places.js';
import { canPay, charge } from './resources.js';
import { TERRAIN_TYPES, wrapY } from './ring.js';
import { blockedFor, roadGroups, roadTiles, segmentTile, stationRect, worldTile } from './roads.js';
import { isKnown, worldFor } from './sight.js';
import { addWork, cancelWork } from './stations.js';

// Straßentürme: state.roadTowers = [{ id, seg, tile, lvl }], ein Geschützturm auf einer Kachel neben der
// eigenen Straße oder Station. Gebaut wird er als Auftrag draußen (kind 'tower', beim Ausbau mit tower: id).
// Jeder Turm hat seine eigene Stufe, unabhängig von Außenposten und Leitstand.

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

// Je Fraktion später verschieden, deshalb nur über diese Funktionen.
export const towerName = (state) => 'Straßenturm';
export const towerLimit = (state) => Math.ceil(Math.max(0, coreLvl(state) - TOWER_CORE_OFFSET) * rulesOf(state).towers);
export const towerCore = (state) => TOWER_CORE_OFFSET + 1;
/** Kosten und Bauzeit (s) von Stufe lvl auf die nächste, 0 = Neubau. */
export const towerCost = (state, lvl = 0) =>
  Object.fromEntries(Object.entries(TOWER_COST).map(([id, amount]) => [id, Math.round(amount * TOWER_UPGRADE[lvl] * rulesOf(state).towerCost[id])]));
export const towerSeconds = (state, lvl = 0) => TOWER_SECONDS[lvl];
/** Höchste Stufe: wie bei Stationen die halbe Kernstufe, aufgerundet. */
export const towerMaxLevel = (state) => Math.min(TOWER_MAX_LEVEL, Math.ceil(coreLvl(state) / 2));

const pending = (state) => state.works.filter((w) => w.kind === 'tower' && w.tower === undefined);
/** Laufender Ausbau eines Turms. */
export const towerWork = (state, id) => state.works.find((w) => w.kind === 'tower' && w.tower === id);
export const towerCount = (state) => state.roadTowers.length + pending(state).length;

/** Lage als Weltkachel { x, y } (linke obere Ecke). */
export function towerSpot(state, tower) {
  const world = worldFor(state.seed);
  const i = worldTile(world, tower);
  return { x: i % world.w, y: Math.floor(i / world.w) };
}

/** Alle Kacheln höchstens TOWER_GAP neben dem Rechteck. */
function around(world, { x, y, w, h }) {
  const out = [];
  for (let dy = -TOWER_GAP; dy < h + TOWER_GAP; dy++) {
    for (let dx = -TOWER_GAP; dx < w + TOWER_GAP; dx++) {
      if (x + dx >= 0 && x + dx < world.w) out.push(wrapY(world, y + dy) * world.w + x + dx);
    }
  }
  return out;
}
const tileRect = (world, i) => ({ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 });

let memo = {};
const PARTS = ['seed', 'roads', 'stations', 'outposts', 'roadTowers', 'works', 'known'];

/** Alles rund um den Platz: { near (erlaubte Umgebung), blocked, taken }. Für denselben Stand nur einmal. */
function ground(state) {
  if (memo.state && PARTS.every((part) => memo.state[part] === state[part])) return memo;
  const world = worldFor(state.seed);
  const roads = roadTiles(world, state.roads);
  const near = new Set(roads.flatMap((i) => around(world, tileRect(world, i))));
  for (const station of state.stations) around(world, stationRect(station)).forEach((i) => near.add(i));
  const taken = new Set(roads);
  for (const work of state.works) {
    if (work.kind === 'road') work.tiles.forEach((i) => taken.add(i));
    if (work.kind === 'found') around(world, { x: work.x, y: work.y, w: 8, h: 8 }).forEach((i) => taken.add(i));
  }
  return (memo = { state, near, blocked: blockedFor(state, world), taken });
}

/** Warum auf der Weltkachel i kein Turm stehen kann: 'dark', 'far', 'taken', 'water' oder null. */
export function towerSpotBlocker(state, i) {
  const world = worldFor(state.seed);
  const { near, blocked, taken } = ground(state);
  if (!isKnown(state, world, i % world.w, Math.floor(i / world.w))) return 'dark';
  if (!near.has(i)) return 'far';
  if (taken.has(i) || blocked(i)) return 'taken';
  return TERRAIN_TYPES[world.terrain[i]] === 'water' ? 'water' : null;
}

/** Alle Weltkacheln, auf denen ein Turm stehen könnte. */
export const towerSpots = (state) => [...ground(state).near].filter((i) => !towerSpotBlocker(state, i)).sort((a, b) => a - b);

/** Dazu 'core', 'limit', 'busy', 'cost'. */
export function towerBlocker(state, i) {
  if (!towerLimit(state)) return 'core';
  if (towerCount(state) >= towerLimit(state)) return 'limit';
  const spot = towerSpotBlocker(state, i);
  if (spot) return spot;
  if (crewBusy(state)) return 'busy';
  return canPay(state.res, towerCost(state)) ? null : 'cost';
}

export function startTower(state, i, now) {
  if (towerBlocker(state, i)) return state;
  const world = worldFor(state.seed);
  const [x, y] = [i % world.w, Math.floor(i / world.w)];
  const work = { kind: 'tower', ...segmentTile(world, i), x: x + 0.5, y: y + 0.5, paid: towerCost(state) };
  return addWork(state, work, x, y, towerSeconds(state), now);
}

/** Der Stand, als stünde auf i schon ein weiterer Turm (Vorschau). */
export function withTower(state, i) {
  return { ...state, roadTowers: [...state.roadTowers, { id: -1, lvl: 1, ...segmentTile(worldFor(state.seed), i) }] };
}

/** Warum der Turm nicht ausgebaut werden kann: 'working', 'max', 'core', 'busy', 'cost' oder null. */
export function towerUpgradeBlocker(state, tower) {
  if (towerWork(state, tower.id)) return 'working';
  if (tower.lvl >= TOWER_MAX_LEVEL) return 'max';
  if (tower.lvl >= towerMaxLevel(state)) return 'core';
  if (crewBusy(state)) return 'busy';
  return canPay(state.res, towerCost(state, tower.lvl)) ? null : 'cost';
}

/** Ausbauen. Bis der Trupp fertig ist, schießt der Turm mit seiner alten Stufe weiter. */
export function upgradeTower(state, id, now) {
  const tower = state.roadTowers.find((t) => t.id === id);
  if (!tower || towerUpgradeBlocker(state, tower)) return state;
  const { x, y } = towerSpot(state, tower);
  const work = { kind: 'tower', tower: id, seg: tower.seg, tile: tower.tile, x: x + 0.5, y: y + 0.5, paid: towerCost(state, tower.lvl) };
  return addWork(state, work, x, y, towerSeconds(state, tower.lvl), now);
}

/** Die Hälfte von allem, was in den Turm geflossen ist. */
export function towerRefund(state, tower) {
  const sum = {};
  for (let lvl = 0; lvl < tower.lvl; lvl++) {
    for (const [id, amount] of Object.entries(towerCost(state, lvl))) sum[id] = (sum[id] ?? 0) + amount;
  }
  return Object.fromEntries(Object.entries(sum).map(([id, amount]) => [id, Math.floor(amount / 2)]));
}

/** Abreißen. Ein laufender Ausbau wird vorher abgebrochen. */
export function removeTower(state, id, now = state.lastTick) {
  const tower = state.roadTowers.find((t) => t.id === id);
  if (!tower) return state;
  const work = towerWork(state, id);
  const free = work ? cancelWork(state, work.id, now) : state;
  return { ...free, roadTowers: free.roadTowers.filter((t) => t.id !== id), res: charge(free.res, towerRefund(state, tower), -1) };
}

/**
 * Versorgung { percent, post } und woher sie kommt (post null: Hauptbasis): die des bestversorgten Außenpostens an seiner Straße. Führt sie nur zu
 * Stationen, ist er voll versorgt, solange die Straße bis zur Basis liegt.
 */
export function towerSource(state, tower) {
  // Ohne Energie sind Türme fast aus (supply.js).
  if (state.towersDark) return { percent: SUPPLY_MIN, post: null };
  const world = worldFor(state.seed);
  const groups = roadGroups(state);
  const near = new Set(around(world, { ...towerSpot(state, tower), w: 1, h: 1 }));
  const mine = [...near].map((i) => groups.get(i));
  for (const station of state.stations) {
    if (around(world, stationRect(station)).includes(worldTile(world, tower))) mine.push(groups.get(`id${station.id}`));
  }
  const joined = mine.filter(Boolean);
  const posts = outpostsOf(state).filter((o) => joined.some((group) => group.outposts.includes(o.id)));
  if (posts.length) {
    const post = posts.reduce((a, b) => (supplyOf(state, b) > supplyOf(state, a) ? b : a));
    return { percent: supplyOf(state, post), post };
  }
  return { percent: joined.some((group) => group.home) ? 100 : SUPPLY_MIN, post: null };
}

/** Versorgung in Prozent. */
export const towerSupply = (state, tower) => towerSource(state, tower).percent;
