import { PROBE_RETURN_MS, PROBE_SECONDS_PER_TILE } from '../game/balance.js';
import { haltProbe, probeEndurance, probeHits, recallProbe, refundOf, routeTiles } from '../game/probes.js';
import { formatAmount, formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Restliche Flugzeit in Sekunden, 0 wenn die Sonde steht. */
export function flightLeft(probe, now) {
  return Math.max(0, routeTiles(probe.points) * PROBE_SECONDS_PER_TILE - (now - probe.start) / 1000);
}

function Content({ world, state, setState, now, probe, onRoute, onFollow, onClose }) {
  const endurance = probeEndurance(state);
  const health = endurance - probeHits(state, world, probe, now);
  const left = flightLeft(probe, now);
  const order = (change) => {
    setState((s) => change(s, world, probe.id, Date.now()));
    onClose();
  };
  return (
    <>
      <p>
        Zustand{' '}
        <span className="pips" role="img" aria-label={`${health} von ${endurance}`}>
          {Array.from({ length: endurance }, (_, i) => (
            <i key={i} className={i < health ? 'pips__on' : undefined} />
          ))}
        </span>
      </p>
      <p>
        {probe.returning
          ? `Auf dem Heimflug, noch ${formatCountdown(left)}`
          : left > 0
            ? `Unterwegs: noch ${Math.ceil(left / PROBE_SECONDS_PER_TILE)} Kacheln, ${formatCountdown(left)}`
            : `Steht und beobachtet. Heimflug in ${formatDuration((probe.start + PROBE_RETURN_MS - now) / 1000)}.`}
      </p>
      <div className="button-grid">
        <button type="button" onClick={() => onRoute(probe.id)}>
          Neuer Weg
        </button>
        <button type="button" disabled={left === 0} onClick={() => order(haltProbe)}>
          Hier anhalten
        </button>
        <button type="button" disabled={probe.returning} onClick={() => order(recallProbe)}>
          Zurückrufen
          {refundOf(probe, now) > 0 && ` (+${formatAmount(refundOf(probe, now))} Energie)`}
        </button>
        <button type="button" onClick={() => onFollow(probe.id)}>
          Mitfliegen
        </button>
      </div>
      <p className="muted">Treffer heilen erst zu Hause.</p>
    </>
  );
}

export function ProbeSheet({ id, onClose, ...props }) {
  const probe = props.state.probes.find((p) => p.id === id);
  return (
    <Sheet open={Boolean(probe)} onClose={onClose} title="Sonde">
      {probe && <Content probe={probe} onClose={onClose} {...props} />}
    </Sheet>
  );
}
