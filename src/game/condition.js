import { STAGE_FROM, STAGE_OUTPUT, SUPPLY_LOW, SUPPLY_MIN } from './balance.js';

// Zustand der Bauwerke: state.wear = { [Schlüssel]: Zustand in Prozent }, nur was nicht heil ist.
// Schlüssel: 'road:Segment:Kachel', 'station:id', 'tower:id' (Straßenturm), 'post:id' (Gebäude im
// Außenposten), 'base:id' (Gebäude der Hauptbasis). Nichts wird je ganz zerstört.

export const STAGES = ['Heil', 'Angeschlagen', 'Beschädigt', 'Schwer beschädigt'];

export const roadKey = ({ seg, tile }) => `road:${seg}:${tile}`;

/** Zustand in Prozent, 100 = heil. */
export const conditionOf = (state, key) => state.wear?.[key] ?? 100;

/** Schadensstufe eines Zustands: 0 heil bis 3 schwer beschädigt. */
export const stageOf = (condition) => STAGE_FROM.filter((from) => condition < from).length;
export const stageAt = (state, key) => stageOf(conditionOf(state, key));

/** Was ein Bauwerk in diesem Zustand noch leistet, 0,6 bis 1. */
export const outputOf = (state, key) => STAGE_OUTPUT[stageAt(state, key)];

/** Wirksame Versorgung eines Verteidigers in Prozent: Versorgung mal Zustand, nie unter der Grenze. */
export const strengthShare = (state, key, supply) => Math.max(SUPPLY_MIN, supply * outputOf(state, key));

/** Wie dunkel etwas mit dieser Versorgung aussieht: 0 versorgt, 1 knapp, 2 kaum noch. */
export const dimOf = (supply) => SUPPLY_LOW.filter((from) => supply < from).length;

/** Schaden zufügen. Verändert draft. */
export function wearDown(draft, key, points) {
  draft.wear = { ...draft.wear, [key]: Math.max(0, conditionOf(draft, key) - points) };
}

/** Gebäude der Basis werden verschmolzen oder getrennt: Die neuen übernehmen den schlechtesten Zustand. */
export function carryWear(state, from, to) {
  const worst = Math.min(...from.map((id) => conditionOf(state, `base:${id}`)));
  if (worst === 100) return state.wear;
  const old = new Set(from.map((id) => `base:${id}`));
  const rest = Object.entries(state.wear).filter(([key]) => !old.has(key));
  return Object.fromEntries([...rest, ...to.map((id) => [`base:${id}`, worst])]);
}
