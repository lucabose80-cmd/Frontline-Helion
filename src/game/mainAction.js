import { PENDING } from './balance.js';

/** Was der Haupt-Knopf gerade anbietet: 'collect' (mit Beträgen) oder 'crew'. */
export function mainAction(state) {
  const amounts = PENDING.map((id) => ({ id, amount: Math.floor(state.pending[id]) })).filter((p) => p.amount >= 1);
  return amounts.length ? { type: 'collect', amounts } : { type: 'crew' };
}
