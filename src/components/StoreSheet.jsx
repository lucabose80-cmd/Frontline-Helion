import { LIMITED, PENDING } from '../game/balance.js';
import { capacity, collect, isFull, stored } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { outerCap } from '../game/stations.js';
import { formatAmount } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { Sheet } from './Sheet.jsx';

/** Lager: je Ressource Menge, Grenze und Ausgang. */
export function StoreSheet({ open, onClose, state, setState, onSupply }) {
  const cap = capacity(state.base);
  const outside = state.outposts.length + state.stations.length + state.roadTowers.length > 0;
  const waiting = PENDING.some((id) => state.pending[id] >= 1);
  return (
    <Sheet open={open} onClose={onClose} title="Lager">
      {open && (
        <>
          <ul className="store">
            {RESOURCES.map(({ id, name }) => {
              const outer = id === 'titan' || id === 'helium';
              const limited = LIMITED.includes(id) || outer;
              const max = outer ? outerCap(state) : cap;
              const pending = Math.floor(state.pending[id] ?? 0);
              return (
                <li key={id} className={`store__row resource--${id}`} data-testid={`store-${id}`}>
                  <PixelIcon id={id} />
                  <span>{name}</span>
                  <span className="store__amount">
                    {formatAmount(state.res[id])}
                    {limited && ` / ${formatAmount(max)}`}
                    {isFull(state, id) && ' · voll'}
                    {pending >= 1 && <small> +{formatAmount(pending)} im Ausgang</small>}
                  </span>
                  {limited && <meter className="store__bar" min="0" max={max} value={Math.min(max, stored(state, id))} aria-label={name} />}
                </li>
              );
            })}
          </ul>
          <button type="button" className="wide" disabled={!waiting} onClick={() => setState(collect)}>
            Einsammeln
          </button>
          {outside && (
            <button type="button" className="wide" onClick={onSupply}>
              Versorgung draußen
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
