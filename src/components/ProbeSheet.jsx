import { stepMs, typeOf } from '../game/flight.js';
import { canLeap, haltProbe, leapProbe, probeHits, recallProbe, refundOf, routeTiles } from '../game/probes.js';
import { probeName, probeText } from './factionText.js';
import { formatAmount, formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Restliche Flugzeit in Sekunden, 0 wenn die Sonde steht. Vor dem Aufschlag die Zeit bis dahin. */
export function flightLeft(probe, now) {
  return Math.max(0, (routeTiles(probe.points) * stepMs(probe) - (now - probe.start)) / 1000);
}

/** Was sie gerade tut. */
function doing(probe, left, now) {
  const { fall, stay, seconds } = typeOf(probe);
  const rest = formatDuration(Math.max(1, (probe.start + stay - now) / 1000));
  if (fall) return left > 0 ? `Fällt, Aufschlag in ${formatCountdown(left)}` : `Steht und beobachtet, noch ${rest}.`;
  if (probe.returning) return `Auf dem Heimflug, noch ${formatCountdown(left)}`;
  return left > 0 ? `Unterwegs: noch ${Math.ceil(left / seconds)} Kacheln, ${formatCountdown(left)}` : `Steht und beobachtet. Heimflug in ${rest}.`;
}

function Content({ world, state, setState, now, probe, onRoute, onFollow, onClose }) {
  const { endurance, fall, leap } = typeOf(probe);
  const hits = probeHits(state, world, probe, now);
  const left = flightLeft(probe, now);
  const order = (change) => {
    setState((s) => change(s, world, probe.id, Date.now()));
    onClose();
  };
  return (
    <>
      <p>
        Zustand{' '}
        {hits.map((hit, drone) => (
          <span key={drone} className="pips" role="img" aria-label={`${endurance - hit} von ${endurance}`}>
            {Array.from({ length: endurance }, (_, i) => (
              <i key={i} className={i < endurance - hit ? 'pips__on' : undefined} />
            ))}
          </span>
        ))}
      </p>
      <p>{doing(probe, left, now)}</p>
      {leap > 0 && (
        <button type="button" className="wide" disabled={!canLeap(probe, now)} onClick={() => order(leapProbe)}>
          {probe.leapt ? 'Lichtsprung verbraucht' : `Lichtsprung · ${leap} Kacheln voraus`}
        </button>
      )}
      <div className="button-grid">
        {!fall && (
          <>
            <button type="button" onClick={() => onRoute(probe.id)}>
              Neuer Weg
            </button>
            <button type="button" disabled={left === 0} onClick={() => order(haltProbe)}>
              Hier anhalten
            </button>
          </>
        )}
        <button type="button" disabled={probe.returning} onClick={() => order(recallProbe)}>
          {fall ? 'Aufgeben' : 'Zurückrufen'}
          {refundOf(probe, now) > 0 && ` (+${formatAmount(refundOf(probe, now))} Energie)`}
        </button>
        <button type="button" onClick={() => onFollow(probe.id)}>
          {fall ? 'Hinsehen' : 'Mitfliegen'}
        </button>
      </div>
      <p className="muted">
        {probeText(probe.kind)} {!fall && 'Treffer heilen erst zu Hause.'}
      </p>
    </>
  );
}

export function ProbeSheet({ id, onClose, ...props }) {
  const probe = props.state.probes.find((p) => p.id === id);
  return (
    <Sheet open={Boolean(probe)} onClose={onClose} title={probe ? probeName(probe.kind) : 'Sonde'}>
      {probe && <Content probe={probe} onClose={onClose} {...props} />}
    </Sheet>
  );
}
