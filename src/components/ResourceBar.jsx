import { isFull } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { formatAmount } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';

export function ResourceBar({ state }) {
  return (
    <ul className="resource-bar" aria-label="Ressourcen">
      {RESOURCES.map(({ id, name }) => {
        const full = isFull(state, id);
        return (
          <li
            key={id}
            className={`resource resource--${id}${full ? ' resource--full' : ''}`}
            title={full ? `${name}: Lager voll` : name}
          >
            <PixelIcon id={id} />
            <span className="visually-hidden">
              {name}
              {full ? ' (Lager voll)' : ''}:{' '}
            </span>
            <span data-testid={`res-${id}`}>{formatAmount(state.res[id])}</span>
          </li>
        );
      })}
    </ul>
  );
}
