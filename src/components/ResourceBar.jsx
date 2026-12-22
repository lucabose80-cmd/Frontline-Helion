import { RESOURCES } from '../game/resources.js';
import { formatAmount } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';

export function ResourceBar({ res }) {
  return (
    <ul className="resource-bar" aria-label="Ressourcen">
      {RESOURCES.map(({ id, name }) => (
        <li key={id} className={`resource resource--${id}`} title={name}>
          <PixelIcon id={id} />
          <span className="visually-hidden">{name}: </span>
          <span data-testid={`res-${id}`}>{formatAmount(res[id])}</span>
        </li>
      ))}
    </ul>
  );
}
