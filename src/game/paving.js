import { CUT_MS, PAVE_COST, PAVE_SECONDS_PER_TILE, ROAD_CORE } from './balance.js';
import { crewBusy } from './crews.js';
import { teamMs } from './people.js';
import { canPay } from './resources.js';
import { changeRoads, roadCost, roadLevel, roadRepairTime, roadStretch } from './roads.js';
import { worldFor } from './sight.js';
import { addWork, marchSeconds, roadNeedsCrew } from './stations.js';

// Straßen ausbauen: ein ganzes Stück bis zur nächsten Kreuzung, eine Stufe nach der anderen.
// Auftrag: { kind: 'pave', lvl (Zielstufe), tiles (Weltnummern) }.

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

export const ROAD_MAX_LEVEL = ROAD_CORE.length;
/** Ab welcher Kernstufe es diese Straßenstufe gibt. */
export const paveCore = (state, lvl) => ROAD_CORE[lvl - 1];
/** Preis je Kachel auf Stufe lvl, als Vielfaches einer neuen Kachel. */
export const paveFactor = (state, lvl) => PAVE_COST[lvl - 1];
export const paveSecondsPerTile = (state, lvl) => PAVE_SECONDS_PER_TILE[lvl - 1];

/** So lange unterbricht ein schwerer Treffer eine Straße dieser Stufe. */
export const roadCutMinutes = (state, lvl) => (CUT_MS * roadRepairTime(state, lvl)) / 60000;

/** Der laufende Ausbau, der eine dieser Kacheln betrifft. */
export const paveWork = (state, tiles) => {
  const here = new Set(tiles);
  return state.works.find((w) => w.kind === 'pave' && w.tiles.some((i) => here.has(i)));
};

/** Niedrigste Stufe des Stücks: Darauf steht es, bis alles gleich weit ist. */
export const stretchLevel = (state, tiles) => tiles.reduce((least, i) => Math.min(least, roadLevel(state, i)), ROAD_MAX_LEVEL);

/**
 * Der nächste Ausbau des Stücks um die Kachel: { lvl (Zielstufe), tiles, cost, seconds, blocker }.
 * blocker: 'none' (keine Straße), 'working', 'max', 'core', 'busy', 'cost' oder null.
 */
export function paveOffer(state, x, y) {
  const stretch = roadStretch(state, x, y);
  if (!stretch.length) return { lvl: 1, tiles: [], cost: { alloy: 0 }, seconds: 0, blocker: 'none' };
  const now = stretchLevel(state, stretch);
  if (now >= ROAD_MAX_LEVEL) return { lvl: now, tiles: [], cost: { alloy: 0 }, seconds: 0, blocker: 'max' };
  const lvl = now + 1;
  const tiles = stretch.filter((i) => roadLevel(state, i) === now).sort((a, b) => a - b);
  const cost = { alloy: roadCost(state, tiles).alloy * paveFactor(state, lvl) };
  const { w } = worldFor(state.seed);
  const march = marchSeconds(state, tiles[0] % w, Math.floor(tiles[0] / w));
  const seconds = march + teamMs(state, tiles.length * paveSecondsPerTile(state, lvl)) / 1000;
  let blocker = null;
  if (paveWork(state, stretch)) blocker = 'working';
  else if (coreLvl(state) < paveCore(state, lvl)) blocker = 'core';
  else if (roadNeedsCrew(state) && crewBusy(state)) blocker = 'busy';
  else if (!canPay(state.res, cost)) blocker = 'cost';
  return { lvl, tiles, cost, seconds, blocker };
}

export function startPaving(state, x, y, now) {
  const { lvl, tiles, cost, blocker } = paveOffer(state, x, y);
  if (blocker) return state;
  const { w } = worldFor(state.seed);
  const seconds = tiles.length * paveSecondsPerTile(state, lvl);
  return addWork(state, { kind: 'pave', lvl, tiles, paid: cost }, tiles[0] % w, Math.floor(tiles[0] / w), seconds, now, roadNeedsCrew(state));
}

/** state.paved, wenn die Kacheln die Stufe lvl erreicht haben. */
export function pave(state, tiles, lvl) {
  const world = worldFor(state.seed);
  return state.paved.map((roads, n) => (n + 2 <= lvl ? changeRoads(world, roads, tiles) : roads));
}
