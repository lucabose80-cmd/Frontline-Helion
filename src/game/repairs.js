import { HEAL_PER_HOUR, HEAL_SUPPLY, HOUR_MS, REPAIR_MAX_SECONDS, REPAIR_SECONDS, STAGE_FROM, STEP_MS } from './balance.js';
import { BUILDINGS } from './buildings.js';
import { conditionOf, outputOf, roadKey } from './condition.js';
import { crewBusy } from './crews.js';
import { rulesOf } from './factions.js';
import { supplyOf } from './outposts.js';
import { teamMs } from './people.js';
import { outpostsOf } from './places.js';
import { activeCuts, isLinked, linkedTiles, paceOf, roadStretch, roadTiles, roadWay, segmentTile, stationRect, worldTile } from './roads.js';
import { homePlot, worldFor } from './sight.js';
import { addWork, marchSeconds } from './stations.js';
import { towerSpot, towerSupply } from './towers.js';

// Schäden heilen langsam von selbst, solange die Stelle versorgt ist. Ein Bautrupp macht sie ganz heil.

// Je Fraktion später verschieden, deshalb nur über diese Funktionen.
export const healPerHour = (state, key) => (HEAL_PER_HOUR * rulesOf(state).repair.heal) / paceOf(state, key);
/** Braucht eine Reparatur einen Trupp? */
export const repairNeedsCrew = (state) => rulesOf(state).repair.crew;

const split = (key) => {
  const [kind, a, b] = key.split(':');
  return kind === 'road' ? { kind, seg: Number(a), tile: Number(b) } : { kind, id: Number(a) };
};

/** Außenposten, in dem das Gebäude steht. */
const postOf = (state, id) => outpostsOf(state).find((o) => o.buildings.some((b) => b.id === id));

/** Was zum Schlüssel gehört: { kind, x, y (Mitte), place? }, oder null, wenn es nicht mehr steht. */
export function structureAt(state, key) {
  const world = worldFor(state.seed);
  const { kind, seg, tile, id } = split(key);
  if (kind === 'road') {
    if (!world.segmentIds.includes(seg)) return null;
    const i = worldTile(world, { seg, tile });
    return roadTiles(world, state.roads).includes(i) ? { kind, i, x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 } : null;
  }
  if (kind === 'station') {
    const station = state.stations.find((s) => s.id === id);
    if (!station) return null;
    const { x, y, w, h } = stationRect(station);
    return { kind, station, x: x + w / 2, y: y + h / 2 };
  }
  if (kind === 'tower') {
    const tower = state.roadTowers.find((t) => t.id === id);
    if (!tower) return null;
    const { x, y } = towerSpot(state, tower);
    return { kind, tower, x: x + 0.5, y: y + 0.5 };
  }
  const place = kind === 'post' ? postOf(state, id) : state.base;
  const building = place?.buildings.find((b) => b.id === id);
  if (!building) return null;
  const { w, h } = BUILDINGS[building.type];
  const plot = kind === 'post' ? place : homePlot(state, world);
  return { kind, place, building, x: plot.x + building.x + w / 2, y: plot.y + building.y + h / 2 };
}

/** Heilt es von selbst? Nur mit Verbindung zur Basis, Türme und Außenposten ab der halben Versorgung. */
export function heals(state, key) {
  const it = structureAt(state, key);
  if (!it) return false;
  if (it.kind === 'road') return linkedTiles(state).has(it.i);
  if (it.kind === 'station') return isLinked(state, it.station);
  if (it.kind === 'tower') return towerSupply(state, it.tower) >= HEAL_SUPPLY;
  if (it.kind === 'post') return isLinked(state, it.place) && supplyOf(state, it.place) >= HEAL_SUPPLY;
  return true;
}

/** Ein Rechenschritt Heilen. Was nicht mehr steht, wird vergessen. Verändert draft. */
export function healStep(draft) {
  const keys = Object.keys(draft.wear);
  if (!keys.length) return;
  const wear = {};
  for (const key of keys) {
    if (!structureAt(draft, key)) continue;
    const left = draft.wear[key] + (heals(draft, key) ? (healPerHour(draft, key) * STEP_MS) / HOUR_MS : 0);
    if (left < 100) wear[key] = left;
  }
  draft.wear = wear;
}

/** Wann es von selbst wieder den Zustand level erreicht oder erreicht hat, null ohne Heilen. */
export function healedAt(state, key, level = STAGE_FROM[0]) {
  if (!heals(state, key) || !(key in state.wear)) return null;
  return state.simTime + ((level - conditionOf(state, key)) / healPerHour(state, key)) * HOUR_MS;
}

/** Leistung der schlechtesten Straßenkachel auf dem Weg zur Basis. */
export function roadOutput(state, target) {
  if (!Object.keys(state.wear ?? {}).some((key) => key.startsWith('road:'))) return 1;
  const world = worldFor(state.seed);
  return Math.min(1, ...roadWay(state, target).map((i) => outputOf(state, roadKey(segmentTile(world, i)))));
}

/** Was von Ertrag oder Nachschub ankommt: Zustand der Stelle mal schlechteste Kachel der Straße. */
export const lineOutput = (state, target, key) => outputOf(state, key) * roadOutput(state, target);

/** Zustand des Leitstands bestimmt, wie schnell Nachschub ankommt. */
export const commandKey = (outpost) => `post:${outpost.buildings.find((b) => b.type === 'command').id}`;

/** Alle beschädigten Schlüssel, die ein Trupp zusammen repariert: ein Straßenstück, ein Außenposten oder eine Stelle. */
export function repairGroup(state, key) {
  const it = structureAt(state, key);
  if (!it) return [];
  const world = worldFor(state.seed);
  let keys = [key];
  if (it.kind === 'road') keys = roadStretch(state, it.x, it.y).map((i) => roadKey(segmentTile(world, i)));
  if (it.kind === 'post') keys = it.place.buildings.map((b) => `post:${b.id}`);
  return keys.filter((k) => k in state.wear);
}

export const worstOf = (state, keys) => Math.min(100, ...keys.map((k) => conditionOf(state, k)));

export function repairWork(state, key) {
  const group = repairGroup(state, key);
  return state.works.find((w) => w.kind === 'repair' && (w.target === key || group.includes(w.target)));
}

/** Sekunden, die ein Trupp für diese beschädigten Schlüssel braucht. Es zählt der schlechteste. */
export function repairSeconds(state, keys) {
  const missing = 100 - worstOf(state, keys);
  const pace = Math.max(...keys.map((k) => paceOf(state, k)));
  return Math.min(REPAIR_MAX_SECONDS, Math.ceil(missing / 10) * REPAIR_SECONDS) * pace;
}

/** Dauer in Sekunden mit Anmarsch. */
export function repairTime(state, key) {
  const { x, y } = structureAt(state, key);
  const work = repairSeconds(state, repairGroup(state, key));
  return marchSeconds(state, x, y) + teamMs(state, work) / 1000;
}

/** Warum kein Trupp geschickt werden kann: 'done', 'pending', 'busy' oder null. */
export function repairBlocker(state, key) {
  if (!repairGroup(state, key).length) return 'done';
  if (repairWork(state, key)) return 'pending';
  return repairNeedsCrew(state) && crewBusy(state) ? 'busy' : null;
}

/** Ein Trupp läuft hin und macht die Stelle ganz heil. */
export function sendRepair(state, key, now) {
  if (repairBlocker(state, key)) return state;
  const { x, y } = structureAt(state, key);
  const seconds = repairSeconds(state, repairGroup(state, key));
  return addWork(state, { kind: 'repair', target: key, x, y, paid: {} }, x, y, seconds, now, repairNeedsCrew(state));
}

/** Der Trupp ist fertig: Schaden und Unterbrechung sind weg. Verändert draft. */
export function finishRepair(draft, key, time) {
  const group = new Set([key, ...repairGroup(draft, key)]);
  draft.wear = Object.fromEntries(Object.entries(draft.wear).filter(([k]) => !group.has(k)));
  draft.cuts = draft.cuts.map((c) => (group.has(c.key) && c.until > time ? { ...c, until: time, fixed: true } : c));
}

/** Braucht draußen etwas Hilfe? Unterbrochen oder schlechter als angeschlagen, das Schlimmste zuerst, je Gruppe einmal. */
export function damagedPlaces(state) {
  const cut = new Set(activeCuts(state).map((c) => c.key));
  const seen = new Set();
  return Object.keys(state.wear)
    .filter((key) => !key.startsWith('base:') && structureAt(state, key))
    .sort((a, b) => cut.has(b) - cut.has(a) || state.wear[a] - state.wear[b])
    .filter((key) => {
      if (seen.has(key)) return false;
      for (const k of repairGroup(state, key)) seen.add(k);
      return state.wear[key] < STAGE_FROM[0];
    });
}
