import { CORE_GUARD_LESS, LOW, MIN_CORE, SUPPLY_MIN } from './balance.js';
import { strengthShare } from './condition.js';
import { rulesOf } from './factions.js';
import { guardOf, gunOf } from './guns.js';
import { postUse } from './outposts.js';

// Verteidigung der Hauptbasis: Plasmatürme, Wachen und Miliz. Wie sie kämpfen, steht in guns.js.
// state.homeSupply = { energy, food }: Anteil des Bedarfs im letzten Rechenschritt, in Prozent.

/**
 * Wer die Hauptbasis verteidigt: [{ building, kind ('turret' oder 'guard'), fight, range, lvl,
 * use (je Stunde) }]. Ohne Wachstube starten die Wachen vom Kern.
 */
export function homeFighters(state) {
  const guard = guardOf(state);
  const out = [];
  const squad = (building, lvl, use) => out.push({ building, kind: 'guard', fight: guard.kind, range: guard.range, lvl, use: scaled(use, lvl) });
  let militia = null;
  for (const b of state.base.buildings) {
    if (b.lvl < 1) continue;
    if (b.type === 'plasma') {
      const { kind, range } = gunOf(state);
      out.push({ building: b, kind: 'turret', fight: kind, range, lvl: b.lvl, use: scaled(postUse(state, b.type), b.lvl) });
    } else if (b.type === 'guard' && guard.from === 'guard') squad(b, b.lvl, guard.use);
    else if (b.type === 'core' && guard.from !== 'guard' && b.lvl >= MIN_CORE.guard) squad(b, b.lvl - CORE_GUARD_LESS, guard.use);
    else if (b.type === 'arcology' && rulesOf(state).militia && !(militia?.lvl >= b.lvl)) militia = b;
  }
  // Die Miliz isst schon als Bewohner. Nur die größte Arkologie stellt eine.
  if (militia) squad(militia, Math.ceil(militia.lvl / 2), {});
  return out;
}

const scaled = (use, lvl) => Object.fromEntries(Object.entries(use).map(([id, perHour]) => [id, perHour * LOW[lvl]]));

/** Verbrauch der Verteidiger je Stunde: [{ building, type, id, perHour }]. */
export const homeUse = (state) =>
  homeFighters(state).flatMap(({ building, use }) => Object.entries(use).map(([id, perHour]) => ({ building, type: building.type, id, perHour })));

/** Summe daraus, { energy, food } je Stunde. */
export function homeNeed(uses) {
  const need = { energy: 0, food: 0 };
  for (const { id, perHour } of uses) need[id] += perHour;
  return need;
}

/** Wirksame Kraft eines Verteidigers in Prozent: Versorgung mal Zustand, nie unter der Grenze. */
export function homeShare(state, { building, use }) {
  const supply = Math.min(100, ...Object.keys(use).map((id) => state.homeSupply[id]));
  return strengthShare(state, `base:${building.id}`, Math.max(SUPPLY_MIN, supply));
}
