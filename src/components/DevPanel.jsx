import { addResources, createResources, RESOURCES } from '../game/resources.js';
import { ChipSheet } from './Sheet.jsx';

const GIFT = Object.fromEntries(RESOURCES.map(({ id }) => [id, 1000]));

/** Test-Modus (?dev=1). Jede neue Funktion bekommt hier einen Schalter. */
export function DevPanel({ setState }) {
  return (
    <ChipSheet label="Test-Modus" title="Test-Modus" className="chip--dev">
      <div className="button-grid">
        <button type="button" onClick={() => setState((s) => ({ ...s, res: addResources(s.res, GIFT) }))}>
          +1000 je Ressource
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, res: createResources() }))}>
          Ressourcen leeren
        </button>
      </div>
    </ChipSheet>
  );
}
