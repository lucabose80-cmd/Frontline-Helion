import { useState } from 'react';
import { isFull } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { formatAmount } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { ResourceSheet } from './ResourceSheet.jsx';

/** Ressourcen am oberen Rand. Antippen zeigt, woher sie kommen und was sie verbraucht. */
export function ResourceBar({ state, setState, accent }) {
  const [shown, setShown] = useState(RESOURCES[0].id);
  const [open, setOpen] = useState(false);
  // Titan und Helium erst ab der ersten Fundstelle. "Daten" steht bis zur Forschung nur im Lager.
  const found = Object.keys(state.found).length > 0;
  const list = RESOURCES.filter(({ id }) => id !== 'data' && (found || (id !== 'titan' && id !== 'helium')));
  return (
    <>
      <ul className={list.length > 7 ? 'resource-bar resource-bar--many' : 'resource-bar'} aria-label="Ressourcen" style={{ '--count': list.length }}>
        {list.map(({ id, name }) => {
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
      <ResourceSheet id={shown} open={open} onClose={() => setOpen(false)} state={state} setState={setState} accent={accent} />
    </>
  );
}
