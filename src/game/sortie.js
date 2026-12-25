import { SORTIE_EVERY_MS, SORTIE_MS } from './balance.js';
import { strengthShare } from './condition.js';
import { rulesOf } from './factions.js';
import { guardOf, hitOf } from './guns.js';
import { homeFighters, homeShare } from './homeguard.js';
import { bareBonus, siteOf } from './nests.js';
import { supplyOf } from './outposts.js';
import { HOME, outpostsOf } from './places.js';
import { nestKnown, raidPlan, raidsActive } from './raiders.js';

// Gegenschlag: Die Elitewache greift ein Nest an, bevor dessen Streuner aufbrechen. Der nächste Überfall
// wird dadurch schwächer oder fällt aus. Dafür fehlt die Wache, bis sie zurück ist. Niemand fällt, es gibt
// keine Beute, und das Ergebnis steht beim Start fest.
// Ist das Nest nach einem Aufbruch noch leer, trifft er härter (nests.js).
// Er hilft gegen Überfälle draußen und gegen den Angriff auf die Hauptbasis, je nachdem, was zuerst kommt.
// state.sorties = [{ nest (Schlüssel des Überfalls, zu Hause mit 'home/' davor), house (Wachstube), place (Außenposten oder HOME), start, raid (Aufbruch des
// Überfalls, den er schwächt), power }].

/** So viele Treffer landet die Wache am Nest. */
export const SORTIE_HITS = 5;

/** Alle fertigen Wachstuben: [{ building, place, power }], die stärkste zuerst. */
function houses(state) {
  const { kind } = guardOf(state);
  const power = (lvl, supply) => Math.round((SORTIE_HITS * hitOf(kind, lvl) * supply) / 100);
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

/** Läuft gegen den nächsten Überfall mit diesem Schlüssel schon ein Gegenschlag? Sonst undefined. */
const against = (state, key) => state.sorties.find((s) => s.nest === key && s.raid === state.raids[key]);

/** Alles, was dieses Nest als Nächstes überfällt, der früheste Aufbruch zuerst. */
const raidsFrom = (state, nest) =>
  raidPlan(state)
    .filter((r) => siteOf(r.nest) === nest && state.raids[r.nest] !== undefined)
    .sort((a, b) => state.raids[a.nest] - state.raids[b.nest]);

/** Der laufende Gegenschlag dieser Wachstube, sonst undefined. */
export const sortieOf = (state, id, now) => state.sorties.find((s) => s.house === id && now < s.start + 2 * SORTIE_MS);

/**
 * Was ein Gegenschlag auf dieses Nest (Schlüssel auf der Karte) brächte: null, wenn die Fraktion keinen kennt,
 * sonst { raid, house, power, blocker, ready, running }. raid: der nächste Überfall, den er noch schwächen kann.
 * blocker: 'calm' (greift nichts von einem an), 'unseen', 'done' (schon einer unterwegs: running), 'late'
 * (brechen vorher auf), 'house' (keine Wachstube), 'rest' (alle ruhen bis ready) oder null.
 */
export function sortieOffer(state, nest, now) {
  if (!rulesOf(state).sortie) return null;
  const raids = raidsActive(state) ? raidsFrom(state, nest) : [];
  if (!raids.length) return { raid: null, house: null, power: 0, ready: 0, blocker: 'calm' };
  const all = houses(state);
  const again = (s) => s.start + SORTIE_EVERY_MS;
  const readyAt = ({ building }) => Math.max(0, ...state.sorties.filter((s) => s.house === building.id).map(again));
  const free = all.find((h) => readyAt(h) <= now);
  // Wer gerade unterwegs ist, fehlt in houses.
  const away = state.sorties.filter((s) => now < s.start + 2 * SORTIE_MS);
  const early = (r) => state.raids[r.nest] >= now + SORTIE_MS;
  const fresh = raids.find((r) => early(r) && !against(state, r.nest));
  const raid = (free && fresh) ?? raids.find((r) => against(state, r.nest)) ?? fresh ?? raids[0];
  const running = against(state, raid.nest);
  const offer = { raid, running, house: free ?? null, power: Math.round((free?.power ?? 0) * bareBonus(state, nest, now)), ready: Math.min(...all.map(readyAt), ...away.map(again)) };
  let blocker = null;
  if (!nestKnown(state, raid)) blocker = 'unseen';
  else if (running) blocker = 'done';
  else if (!all.length && !away.length) blocker = 'house';
  else if (!early(raid)) blocker = 'late';
  else if (!free) blocker = 'rest';
  return { ...offer, blocker };
}

export function startSortie(state, nest, now) {
  const offer = sortieOffer(state, nest, now);
  if (!offer || offer.blocker) return state;
  const { building, place } = offer.house;
  const key = offer.raid.nest;
  return { ...state, sorties: [...state.sorties, { nest: key, house: building.id, place, start: now, raid: state.raids[key], power: offer.power }] };
}
