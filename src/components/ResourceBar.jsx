import { useState } from 'react';
import { isFull } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { formatAmount } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { ResourceSheet } from './ResourceSheet.jsx';

/** Ressourcen am oberen Rand. Antippen zeigt, woher sie kommen und was sie verbraucht. */
export function ResourceBar({ state, accent }) {
  const [shown, setShown] = useState(RESOURCES[0].id);
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul className="resource-bar" aria-label="Ressourcen">
        {RESOURCES.map(({ id, name }) => {
          const full = isFull(state, id);
          return (
            <li key={id}>
              <button
                type="button"
                className={`resource resource--${id}${full ? ' resource--full' : ''}`}
                title={full ? `${name}: Lager voll` : name}
                onClick={() => {
                  setShown(id);
                  setOpen(true);
                }}
              >
                <PixelIcon id={id} />
                <span className="visually-hidden">
                  {name}
                  {full ? ' (Lager voll)' : ''}:{' '}
                </span>
                <span data-testid={`res-${id}`}>{formatAmount(state.res[id])}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <ResourceSheet id={shown} open={open} onClose={() => setOpen(false)} state={state} accent={accent} />
    </>
  );
}
