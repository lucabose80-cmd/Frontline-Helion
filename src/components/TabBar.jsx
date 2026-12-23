import { PixelIcon } from './PixelIcon.jsx';
import { TABS } from './tabs.js';

export function TabBar({ active, alerts, onSelect }) {
  return (
    <nav className="tab-bar" aria-label="Hauptbereiche">
      {TABS.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className="tab"
          aria-current={id === active ? 'page' : undefined}
          onClick={() => onSelect(id)}
        >
          <PixelIcon id={id} size={24} />
          <span>{name}</span>
          {alerts[id] && <i className="tab__alert" role="img" aria-label={alerts[id]} />}
        </button>
      ))}
    </nav>
  );
}
