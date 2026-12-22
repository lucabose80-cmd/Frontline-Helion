import { skipTime } from '../game/build.js';
import { addResources, createResources, RESOURCES } from '../game/resources.js';
import { ChipSheet } from './Sheet.jsx';
import { newColony } from './useGame.js';

const HOUR = 3600 * 1000;
const GIFT = Object.fromEntries(RESOURCES.map(({ id }) => [id, 1000]));

/** Test-Modus (?dev=1). Jede neue Funktion bekommt hier einen Schalter. */
export function DevPanel({ setState, showFps, onFps, onRandomSpot }) {
  return (
    <ChipSheet label="Test-Modus" title="Test-Modus" className="chip--dev">
      <div className="button-grid">
        <button type="button" onClick={() => setState((s) => ({ ...s, res: addResources(s.res, GIFT) }))}>
          +1000 je Ressource
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, res: createResources() }))}>
          Ressourcen leeren
        </button>
        <button type="button" onClick={() => setState((s) => skipTime(s, 24 * HOUR, Date.now()))}>
          Bau sofort fertig
        </button>
        <button type="button" onClick={() => setState((s) => skipTime(s, HOUR, Date.now()))}>
          1 Stunde vorspulen
        </button>
        <button type="button" onClick={() => setState(newColony())}>
          Neue Kolonie
        </button>
        <button type="button" onClick={onRandomSpot}>
          Zu zufälliger Stelle
        </button>
        <button type="button" aria-pressed={showFps} onClick={onFps}>
          Bildrate {showFps ? 'ausblenden' : 'anzeigen'}
        </button>
      </div>
    </ChipSheet>
  );
}
