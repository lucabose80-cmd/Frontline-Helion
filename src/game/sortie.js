import { SORTIE_EVERY_MS, SORTIE_MS } from './balance.js';
import { strengthShare } from './condition.js';
import { rulesOf } from './factions.js';
import { CHARGE, guardOf, hitOf } from './guns.js';
import { homeFighters, homeShare } from './homeguard.js';
import { supplyOf } from './outposts.js';
import { HOME, outpostsOf } from './places.js';
import { nestKnown, raidPlan, raidsActive } from './raiders.js';

// Gegenschlag: Die Elitewache greift ein Nest an, bevor dessen Streuner aufbrechen. Der nächste Überfall
// wird dadurch schwächer oder fällt aus. Dafür fehlt die Wache, bis sie zurück ist. Niemand fällt, es gibt
// keine Beute, und das Ergebnis steht beim Start fest.
// state.sorties = [{ nest, house (Wachstube), place (Außenposten oder HOME), start, raid (Aufbruch des
// Überfalls, den er schwächt), power }].

/** Alle fertigen Wachstuben: [{ building, place, power }], die stärkste zuerst. */
function houses(state) {
  const { kind } = guardOf(state);
  const power = (lvl, supply) => Math.round((CHARGE * hitOf(kind, lvl) * supply) / 100);
  const home = homeFighters(state)
    .filter((f) => f.building.type === 'guard')
    .map((f) => ({ building: f.building, place: HOME, power: power(f.lvl, homeShare(state, f)) }));
  const outside = outpostsOf(state).flatMap((o) =>
    o.buildings
      .filter((b) => b.type === 'guard' && b.lvl > 0)
      .map((b) => ({ building: b, place: o.id, power: power(b.lvl, strengthShare(state, `post:${b.id}`, supplyOf(state, o))) })),
  );
  return [...home, ...outside].sort((a, b) => b.power - a.power || a.building.id - b.building.id);
}

/** Der Gegenschlag gegen den nächsten Überfall dieses Nests, sonst undefined. */
export const sortieAgainst = (state, nest) => state.sorties.find((s) => s.nest === nest && s.raid === state.raids[nest]);

/** Der laufende Gegenschlag dieser Wachstube, sonst undefined. */
export const sortieOf = (state, id, now) => state.sorties.find((s) => s.house === id && now < s.start + 2 * SORTIE_MS);

/**
 * Was ein Gegenschlag auf dieses Nest brächte: null, wenn die Fraktion keinen kennt oder das Nest nichts
 * Eigenes draußen überfällt, sonst { house, power, blocker, ready }. blocker: 'unseen', 'done' (schon einer
 * unterwegs), 'late' (brechen vorher auf), 'house' (keine Wachstube), 'rest' (alle ruhen bis ready) oder null.
 */
export function sortieOffer(state, nest, now) {
  if (!rulesOf(state).sortie || !raidsActive(state)) return null;
  const raid = raidPlan(state).find((r) => r.nest === nest && r.target.kind !== 'base');
  if (!raid || state.raids[nest] === undefined) return null;
  const all = houses(state);
  const readyAt = ({ building }) => Math.max(0, ...state.sorties.filter((s) => s.house === building.id).map((s) => s.start + SORTIE_EVERY_MS));
  const free = all.find((h) => readyAt(h) <= now);
  const offer = { house: free ?? null, power: free?.power ?? 0, ready: Math.min(...all.map(readyAt)) };
  let blocker = null;
  if (!nestKnown(state, raid)) blocker = 'unseen';
  else if (sortieAgainst(state, nest)) blocker = 'done';
  else if (!all.length) blocker = 'house';
  else if (state.raids[nest] < now + SORTIE_MS) blocker = 'late';
  else if (!free) blocker = 'rest';
  return { ...offer, blocker };
}

export function startSortie(state, nest, now) {
  const offer = sortieOffer(state, nest, now);
  if (!offer || offer.blocker) return state;
  const { building, place } = offer.house;
  return { ...state, sorties: [...state.sorties, { nest, house: building.id, place, start: now, raid: state.raids[nest], power: offer.power }] };
}
