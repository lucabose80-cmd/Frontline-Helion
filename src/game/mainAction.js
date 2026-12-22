import { LIMITED, PENDING } from './balance.js';
import { canIgnite, capacity } from './economy.js';

/** Unter diesem Anteil der Lagergrenze im Ausgang geht das Zünden vor dem Einsammeln. */
const WAIT_SHARE = 0.1;

/** Was der Haupt-Knopf gerade anbietet: 'ignite', 'collect' (mit Beträgen) oder 'crew'. */
export function mainAction(state) {
  const limit = WAIT_SHARE * capacity(state.base);
  if (canIgnite(state) && LIMITED.every((id) => (state.pending[id] ?? 0) < limit)) return { type: 'ignite' };
  const amounts = PENDING.map((id) => ({ id, amount: Math.floor(state.pending[id]) })).filter((p) => p.amount >= 1);
  return amounts.length ? { type: 'collect', amounts } : { type: 'crew' };
}
