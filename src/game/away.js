import { HOUR_MS, LIMITED } from './balance.js';
import { stored } from './economy.js';
import { shiftTime, tick } from './time.js';

// Bericht nach einer Abwesenheit: state.away = { ms, gains: { [Ressource]: Zuwachs samt Ausgang } },
// bis der Spieler ihn gelesen hat. Rechnet nichts Eigenes, sondern vergleicht vorher und nachher.

/** Ab dieser Lücke gilt man als weg. */
export const AWAY_MS = 5 * 60000;

const REPORTED = [...LIMITED, 'titan', 'helium'];

/** Hängt den Bericht an after. Ein ungelesener zählt weiter mit. */
export function withReport(before, after, ms) {
  const old = before.away;
  const gains = Object.fromEntries(
    REPORTED.map((id) => [id, (old?.gains[id] ?? 0) + stored(after, id) - stored(before, id)]),
  );
  return { ...after, away: { ms: (old?.ms ?? 0) + ms, gains } };
}

/** Wie tick, nach längerer Abwesenheit mit Bericht. */
export function tickAway(state, now) {
  const ms = now - state.lastTick;
  const after = tick(state, now);
  return ms >= AWAY_MS ? withReport(state, after, ms) : after;
}

/** Test-Modus: hours Stunden vergehen, mit Bericht. */
export function skipHours(state, hours, now) {
  return withReport(state, shiftTime(state, hours * HOUR_MS, now), hours * HOUR_MS);
}
