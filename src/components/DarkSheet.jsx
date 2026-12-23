import { capacity } from '../game/economy.js';
import { cancelProbe, probeBlocker, probeCost, probeSeconds, startProbe } from '../game/explore.js';
import { formatAmount, formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Sheet zu einem dunklen Sektor: Sonde schicken oder zurückrufen. */
function Content({ world, state, setState, now, sector, onClose }) {
  const blocker = probeBlocker(state, world, sector);
  const cost = probeCost(state);
  const under = state.probe?.sector === sector;
  const left = state.probe && formatCountdown((state.probe.end - now) / 1000);
  const limit = capacity(state.base);
  return (
    <>
      <p>Hier war noch niemand. Eine Sonde deckt den Sektor auf, auch während du weg bist.</p>
      {under ? (
        <>
          <p>
            Sonde unterwegs, noch <strong>{left}</strong>
          </p>
          <button
            type="button"
            className="wide"
            onClick={() => {
              setState(cancelProbe);
              onClose();
            }}
          >
            Zurückrufen (+{formatAmount(cost)} Energie)
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="wide"
            disabled={blocker !== null}
            onClick={() => {
              setState((s) => startProbe(s, world, sector, Date.now()));
              onClose();
            }}
          >
            Sonde schicken · {formatAmount(cost)} Energie · {formatDuration(probeSeconds(state))}
          </button>
          {blocker === 'far' && <p className="muted">Zu weit weg: erst einen Nachbarsektor aufdecken.</p>}
          {blocker === 'busy' && <p className="muted">Eine Sonde ist schon unterwegs, noch {left}.</p>}
          {blocker === 'cost' && (
            <p className="muted">
              {cost > limit
                ? `Dein Lager fasst nur ${formatAmount(limit)} Energie: Depot oder Kommandokern ausbauen.`
                : 'Zu wenig Energie.'}
            </p>
          )}
        </>
      )}
      <p className="muted">Erkundete Sektoren: {state.explored.length}. Jede Sonde ist teurer und länger unterwegs.</p>
    </>
  );
}

export function DarkSheet({ sector, onClose, ...props }) {
  return (
    <Sheet open={sector !== null} onClose={onClose} title="Unerforscht">
      {sector !== null && <Content sector={sector} onClose={onClose} {...props} />}
    </Sheet>
  );
}
