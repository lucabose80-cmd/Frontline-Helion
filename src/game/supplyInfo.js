import { HOUR_MS, STEP_MS, SUPPLY_DOWN, SUPPLY_MIN, SUPPLY_UP } from './balance.js';
import { outputOf, roadKey } from './condition.js';
import { supplyLedger } from './economy.js';
import { rulesOf } from './factions.js';
import { outpostUse, supplyOf } from './outposts.js';
import { commandKey, lineOutput, repairWork } from './repairs.js';
import { activeCuts, isConnected, isLinked, roadWay, segmentTile } from './roads.js';
import { worldFor } from './sight.js';
import { lodeOf, outerCap, STATION_KINDS, stationUse, workFor } from './stations.js';
import { LINES, linesUse } from './supply.js';
import { towerSource } from './towers.js';

// Auskunft zur Versorgung draußen, nur zum Anzeigen: was etwas braucht, ob es ankommt und wann es
// wieder voll versorgt ist.
//
// status: 'ok' (voll versorgt), 'filling' (füllt sich wieder), 'short' (im Lager der Basis fehlt etwas),
// 'cut' (unterbrochen), 'road' (Straße im Bau), 'none' (keine Straße), 'rest' (Station: Lager voll).

const ENOUGH = 0.999;

/**
 * Wann etwas Unterbrochenes wieder verbunden ist: der letzte Schaden auf dem Weg, den ein Trupp auch früher
 * behebt. repaired: ein Trupp ist zu allem unterwegs, danach ist die Straße heil.
 */
function backAt(state, target) {
  const world = worldFor(state.seed);
  const way = new Set(roadWay(state, target).map((i) => roadKey(segmentTile(world, i))));
  way.add(`station:${target.id}`);
  const cuts = activeCuts(state).filter((cut) => way.has(cut.key));
  if (!cuts.length) return { backAt: null, repaired: false };
  const crews = cuts.map((cut) => repairWork(state, cut.key)?.buildEnd ?? Infinity);
  return { backAt: Math.max(...cuts.map((cut, n) => Math.min(cut.until, crews[n]))), repaired: cuts.every((cut, n) => crews[n] <= cut.until) };
}

/** Bedarf je Rohstoff und was davon gerade ankommt, je Stunde. */
function needsOf(use, ledger, id) {
  return Object.entries(use)
    .filter(([, perHour]) => perHour > 0)
    .map(([res, perHour]) => {
      const gets = ledger.filter((e) => e.place === id && e.id === res && e.amount < 0).reduce((sum, e) => sum - e.amount, 0);
      return { id: res, perHour, gets: Math.min(perHour, gets) };
    });
}

/** Verbindung eines Ziels: { status, backAt, repaired }, status null, wenn gerade etwas durchkommt. */
function lineOf(state, target) {
  if (isConnected(state, target)) return { status: null, backAt: null };
  if (isLinked(state, target)) return { status: 'cut', ...backAt(state, target) };
  const work = workFor(state, 'road', target.id);
  return work ? { status: 'road', backAt: work.buildEnd, repaired: true } : { status: 'none', backAt: null };
}

/** { status, percent, needs, backAt, fullAt }. Zeiten in ms oder null, wenn es so nicht von selbst wird. */
export function outpostSupply(state, outpost, ledger = supplyLedger(state)) {
  const percent = supplyOf(state, outpost);
  const needs = needsOf(outpostUse(state, outpost), ledger, outpost.id);
  const line = lineOf(state, outpost);
  let { status } = line;
  if (!status && needs.some((n) => n.gets < n.perHour * ENOUGH)) status = 'short';
  if (!status) status = percent < 100 ? 'filling' : 'ok';
  let fullAt = null;
  if (status === 'filling' || (line.backAt !== null && line.status)) {
    const start = Math.max(line.backAt ?? 0, state.simTime);
    // Bis der Weg wieder frei ist, sinkt der Wert weiter.
    const low = Math.max(SUPPLY_MIN, percent - ((start - state.simTime) / HOUR_MS) * SUPPLY_DOWN);
    // Eine Straße, die der Trupp flickt oder die erst entsteht, bremst danach nicht mehr.
    const rate = line.repaired ? outputOf(state, commandKey(outpost)) : lineOutput(state, outpost, commandKey(outpost));
    fullAt = start + ((100 - low) / (SUPPLY_UP * rate)) * HOUR_MS;
  }
  return { status, percent, needs, backAt: line.backAt, fullAt };
}

/** Wie bei Außenposten, aber ohne Prozent: Eine Station läuft ganz, langsamer oder gar nicht. */
export function stationSupply(state, station, ledger = supplyLedger(state)) {
  const needs = needsOf({ energy: stationUse(state, station) }, ledger, station.id);
  const line = lineOf(state, station);
  const { resource } = STATION_KINDS[lodeOf(state, station).kind];
  let { status } = line;
  if (!status && state.res[resource] >= outerCap(state)) status = 'rest';
  if (!status) status = needs.some((n) => n.gets < n.perHour * ENOUGH) ? 'short' : 'ok';
  return { status, percent: null, needs, backAt: line.backAt, fullAt: null };
}

/**
 * Ein Straßenturm bekommt, was der beste Außenposten an seiner Straße hat. Energie brauchen je nach
 * Fraktion die Türme selbst oder ihre Straßen (road: true, dann für alle Straßen zusammen).
 * from: dieser Außenposten, null bei der Hauptbasis und ohne Verbindung.
 */
export function towerSupplyInfo(state, tower, ledger = supplyLedger(state)) {
  const { percent, post } = towerSource(state, tower);
  const { towerEnergy } = rulesOf(state);
  const total = linesUse(state);
  const [all] = needsOf({ energy: total }, ledger, LINES);
  const perHour = towerEnergy || total;
  const needs = all ? [{ ...all, perHour, gets: (perHour * all.gets) / total, road: !towerEnergy }] : [];
  const own = { percent, needs, backAt: null, fullAt: null, from: post?.id ?? null };
  if (needs.some((n) => n.gets < n.perHour * ENOUGH)) return { ...own, status: 'short' };
  // Die Energie ist wieder da, im nächsten Schritt gehen die Türme an.
  if (state.towersDark) return { ...own, status: 'filling', fullAt: state.simTime + STEP_MS };
  if (post) return { ...outpostSupply(state, post, ledger), percent, needs, from: post.id };
  return { ...own, status: percent >= 100 ? 'ok' : 'none' };
}

const URGENT = ['none', 'cut', 'short', 'road', 'filling', 'rest', 'ok'];
/** Zählt als Problem, um das man sich kümmern sollte. */
export const isTrouble = ({ status }) => ['none', 'cut', 'short'].includes(status);

/** Alles draußen mit seiner Versorgung, das Dringendste zuerst: [{ kind, id, item, info }]. */
export function supplyOverview(state) {
  const ledger = supplyLedger(state);
  const list = [
    ...state.outposts.map((item) => ({ kind: 'outpost', id: item.id, item, info: outpostSupply(state, item, ledger) })),
    ...state.stations.filter((s) => s.lvl > 0).map((item) => ({ kind: 'station', id: item.id, item, info: stationSupply(state, item, ledger) })),
    ...state.roadTowers.map((item) => ({ kind: 'tower', id: item.id, item, info: towerSupplyInfo(state, item, ledger) })),
  ];
  return list
    .map((entry, n) => ({ entry, n }))
    .sort((a, b) => URGENT.indexOf(a.entry.info.status) - URGENT.indexOf(b.entry.info.status) || a.n - b.n)
    .map(({ entry }) => entry);
}
