import { rulesOf } from './factions.js';

// Wie Türme und Wachen auf dem Weg eines Überfalls treffen, je Art verschieden.

/** Grundstärke je Wegkachel, von der alle Arten ausgehen. */
const base = (lvl) => 3 + 2 * lvl;

/** So viele Wegkacheln jagen Drohnen den Angreifern noch nach. */
export const CHASE = 6;
/** Jede wievielte Wegkachel eine Granate trifft. */
export const SHELL_GAP = 3;
/** So viele Wegkacheln kämpft ein Trupp, der den Angreifern entgegenrennt, mit voller Stärke. */
export const CHARGE = 4;
/** Mit diesem Anteil kämpft er danach weiter, solange sie in Reichweite sind. */
export const CHARGE_REST = 0.25;
/** Stärke des zweiten Schlags von hinten (backstab), auf jeder Stufe gleich. */
export const SECOND_HIT = 8;

/** Schaden eines einzelnen Treffers (bei Dauerfeuer je Wegkachel, ohne Aufheizen). */
export function hitOf(kind, lvl) {
  if (kind === 'swarm' || kind === 'drones') return 1 + lvl;
  if (kind === 'ambush') return 15 + 10 * lvl;
  if (kind === 'backstab') return 20 + 5 * lvl;
  if (kind === 'shell') return 3 * base(lvl);
  if (kind === 'beam') return 2.5 * base(lvl);
  if (kind === 'charge') return 2 * base(lvl);
  return base(lvl);
}

/** Mittlere Stärke je gedeckter Wegkachel, zum Vergleichen. */
export function strengthOf(kind, lvl) {
  if (kind === 'ambush') return hitOf(kind, lvl) / 5;
  if (kind === 'backstab') return (hitOf(kind, lvl) + SECOND_HIT) / 5;
  if (kind === 'shell') return hitOf(kind, lvl) / SHELL_GAP;
  return hitOf(kind, lvl);
}

/**
 * Schaden je Wegkachel. near[n]: Ist Wegkachel n in Reichweite?
 * beam heizt auf, solange er am Ziel bleibt. swarm jagt nach. ambush schlägt einmal zu, in der Mitte des
 * ersten Stücks. backstab ebenso und am Ende des Stücks noch einmal schwach, wenn es lang genug ist. shell feuert sofort und dann alle drei Kacheln. charge kämpft erst mit voller Kraft,
 * dann schwächer weiter.
 */
export function strikes(kind, lvl, near) {
  const hit = hitOf(kind, lvl);
  const out = near.map(() => 0);
  if (kind === 'ambush' || kind === 'backstab') {
    const from = near.indexOf(true);
    if (from < 0) return out;
    const gap = near.indexOf(false, from);
    const last = (gap < 0 ? near.length : gap) - 1;
    out[(from + last) >> 1] = hit;
    if (kind === 'backstab' && last - from >= 2) out[last] = SECOND_HIT;
    return out;
  }
  let run = 0; // Kacheln am Stück in Reichweite
  let count = 0; // Kacheln in Reichweite insgesamt
  let chase = 0;
  near.forEach((here, n) => {
    if (here) {
      run++;
      count++;
      chase = CHASE;
    } else run = 0;
    if (kind === 'beam') out[n] = here ? hit * Math.min(1.5, 0.4 + 0.1 * run) : 0;
    else if (kind === 'swarm') out[n] = here || chase-- > 0 ? hit : 0;
    else if (kind === 'shell') out[n] = here && count % SHELL_GAP === 1 ? hit : 0;
    else if (kind === 'charge') out[n] = here ? hit * (count <= CHARGE ? 1 : CHARGE_REST) : 0;
    else out[n] = here ? hit : 0;
  });
  return out;
}

/** Schlägt diese Art aus dem Versteck zu? */
export const isHidden = (kind) => kind === 'ambush' || kind === 'backstab';

export const gunOf = (state) => rulesOf(state).gun;
export const guardOf = (state) => rulesOf(state).guard;
