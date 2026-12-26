import {
  ARCOLOGY_FOOD,
  ARRIVAL_MIN_BASE,
  FOOD_HEAD,
  HABITAT_ROOM,
  HOUR_MS,
  HUNGRY_TIME,
  SHIFT_TIME,
  START_STAFF,
  STEP_MS,
  TEAM_TIME,
  TIME_MAX,
  WATER_HEAD,
  WELCOME_SPEED,
} from './balance.js';
import { BUILDINGS } from './buildings.js';
import { crewSlots } from './crews.js';
import { economyOf, rulesOf } from './factions.js';

// Die Leute der Basis: state.people = { staff, arrivalMs, hungry }. staff sind die Arbeitskräfte.
// Sie bauen alle, aufgeteilt auf die Bautrupps. Zuzug, Essen und Trinken sind getrennte Schritte,
// damit man später einzelne auslassen kann (Fraktionen).

const HOURS = STEP_MS / HOUR_MS;
const EPSILON = 1e-6;

/** Wohnplätze eines Gebäudes. Verschmolzene zählen mit ihren Teilen; im Ausbau gilt die alte Stufe. */
export function roomsOf(building, lvl = building.lvl) {
  const towers = building.type === 'habitat' ? 1 : (BUILDINGS[building.type].of?.habitat ?? 0);
  return towers * HABITAT_ROOM[lvl];
}

export function housing(base) {
  const core = base.buildings.find((b) => b.type === 'core');
  // Kern 1 hat ohne Wohntürme START_STAFF Plätze, jede Stufe zwei mehr.
  return base.buildings.reduce((sum, b) => sum + roomsOf(b), START_STAFF + 2 * (core.lvl - 1));
}

/** Arbeitskräfte. Ohne people (KI-Basen) so viele, wie der Kern allein beherbergt. */
export const residents = (state) =>
  state.people?.staff ?? START_STAFF + 2 * (state.base.buildings.find((b) => b.type === 'core').lvl - 1);

/** Leute je Bautrupp, nie weniger als zwei. */
export const teamSize = (state) => Math.max(2, Math.floor(residents(state) / crewSlots(state)));

/** Faktor auf die Bauzeit allein aus der Truppgröße. */
export function sizeFactor(size) {
  const next = TEAM_TIME.findIndex(([n]) => size <= n);
  if (next === 0) return TEAM_TIME[0][1];
  if (next < 0) return TEAM_TIME.at(-1)[1];
  const [[a, from], [b, to]] = [TEAM_TIME[next - 1], TEAM_TIME[next]];
  return from + ((to - from) * (size - a)) / (b - a);
}

/** Faktor auf die Bauzeit eines Auftrags, der jetzt beginnt. */
export function teamTime(state) {
  const fixed = economyOf(state).buildTime;
  if (fixed) return fixed;
  return Math.min(TIME_MAX, sizeFactor(teamSize(state)) * (state.people?.hungry ? HUNGRY_TIME : 1)) * (arcologies(state, 'shifts').length ? SHIFT_TIME : 1);
}

/** Dauer einer Bauarbeit von seconds Sekunden mit dem jetzigen Trupp, in ms. Immer hierüber. */
export const teamMs = (state, seconds) => Math.round(seconds * teamTime(state)) * 1000;

/** Fertige Arkologien, wenn sie bei dieser Fraktion so wirken (merge in factions.js). Alte Spielstände haben beim Laden noch keine. */
const arcologies = (state, effect) =>
  rulesOf(state)?.merge.arcology === effect ? state.base.buildings.filter((b) => b.type === 'arcology' && !b.merging) : [];

/** Nahrung je Stunde. Sparsame Arkologien senken sie. */
export function foodUse(state) {
  const room = arcologies(state, 'thrift').reduce((sum, b) => sum + roomsOf(b), 0);
  const staff = residents(state);
  return (staff - Math.min(room, staff) * (1 - ARCOLOGY_FOOD)) * FOOD_HEAD;
}

export const waterUse = (state) => residents(state) * WATER_HEAD;

/** Nimmt den Bedarf eines Schritts aus dem Lager. false, wenn es nicht gereicht hat. */
function consume(draft, id, perHour, ledger) {
  const need = perHour * HOURS;
  const used = Math.min(need, draft.res[id]);
  draft.res[id] -= used;
  ledger?.push({ id, type: 'people', amount: -used });
  return used >= need - EPSILON;
}

export const drink = (draft, ledger) => consume(draft, 'water', waterUse(draft), ledger);
export const eat = (draft, ledger) => consume(draft, 'food', foodUse(draft), ledger);

/** So viel schneller als üblich ziehen Leute zu. */
const arrivalSpeed = (state) => (arcologies(state, 'welcome').length ? WELCOME_SPEED : 1);

/** Minuten von einem Zuzug bis zum nächsten, mit allem, was ihn beschleunigt. */
export const arrivalMinutes = (state) => ARRIVAL_MIN_BASE / arrivalSpeed(state);

/** Zuzug: Solange ein Platz frei ist und niemand hungert, kommt nach und nach jemand. */
export function arrive(draft, fed) {
  const people = { ...draft.people, hungry: !fed };
  if (fed && people.staff < housing(draft.base)) {
    people.arrivalMs += STEP_MS * arrivalSpeed(draft);
    if (people.arrivalMs >= ARRIVAL_MIN_BASE * 60000) {
      people.staff += 1;
      people.arrivalMs = 0;
    }
  }
  draft.people = people;
}

/** Millisekunden bis zum nächsten Zuzug, null wenn gerade niemand kommt. */
export function arrivalIn(state) {
  const { staff, arrivalMs, hungry } = state.people;
  return !hungry && staff < housing(state.base) ? (ARRIVAL_MIN_BASE * 60000 - arrivalMs) / arrivalSpeed(state) : null;
}
