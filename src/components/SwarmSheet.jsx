import { DRONE_COST, DRONES_PER_JOB } from '../game/balance.js';
import { dronesBound } from '../game/crews.js';
import { assignment, freeDrones, hatchBlocker, hatchSeconds, operations, siteRoom, swarmRoom, toggleBreeding } from '../game/swarm.js';
import { buildingName } from '../game/buildings.js';
import { formatCountdown } from './format.js';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';

const NOTES = {
  off: 'Nachwuchs ist aus.',
  room: 'Kein Platz mehr: Drohnenstock bauen oder ausbauen.',
  alloy: `Es fehlen ${DRONE_COST} Legierung im Lager. Vielleicht liegt welche im Ausgang.`,
};

/** Der Schwarm: wer arbeitet, wer baut, wer frei ist und wann die nächste Drohne schlüpft. */
export function SwarmSheet({ open, onClose, state, setState, now }) {
  const look = useLook();
  if (!open) return <Sheet open={false} onClose={onClose} title="Schwarm" />;
  const { working, need } = assignment(state);
  const bound = Math.min(state.people.staff, dronesBound(state));
  const free = freeDrones(state);
  const room = siteRoom(state);
  const blocker = hatchBlocker(state);
  const wait = hatchSeconds(state);
  const short = operations(state).filter((job) => (assignment(state).shares.get(job.key) ?? 1) < 1);
  const next = blocker ? NOTES[blocker] : `Nächste Drohne in ${formatCountdown(Math.max(0, wait - (now - state.simTime) / 1000))}.`;
  return (
    <Sheet open onClose={onClose} title="Schwarm">
      <p className="fact">
        <span>Drohnen / Plätze</span>{' '}
        <strong data-testid="drones">
          {state.people.staff} / {swarmRoom(state.base)}
        </strong>
      </p>
      <div className="swarm-bar" role="img" aria-label={`${working} arbeiten, ${bound} bauen, ${free} frei`}>
        <span className="swarm-bar__work" style={{ flexGrow: working }} />
        <span className="swarm-bar__build" style={{ flexGrow: bound }} />
        <span className="swarm-bar__free" style={{ flexGrow: free }} />
      </div>
      <p className="swarm-legend">
        <span className="swarm-legend__work">{working} arbeiten</span>
        <span className="swarm-legend__build">{bound} bauen</span>
        <span className="swarm-legend__free" data-testid="free-drones">
          {free} frei
        </span>
      </p>
      <p data-testid="site-room">
        Noch {room.all} {room.all === 1 ? 'Neubau' : 'Neubauten'} gleichzeitig möglich, davon {room.idle} ohne etwas zu bremsen. Mehr Drohnen, mehr Baustellen.
      </p>
      <p className="muted" data-testid="hatch">
        {next}
      </p>
      {short.length > 0 && (
        <p>
          {need - working} Drohnen fehlen: {[...new Set(short.map((job) => (job.type === 'station' ? 'Station' : buildingName(job.type, look))))].join(', ')} läuft langsamer.
        </p>
      )}
      <p className="muted">
        Jeder Betrieb braucht eine Drohne je Stufe, jede Baustelle bindet {DRONES_PER_JOB}. Freie Drohnen brüten neue, jede kostet {DRONE_COST} Legierung.
      </p>
      <button type="button" className="wide" aria-pressed={state.people.breed} onClick={() => setState(toggleBreeding)}>
        Nachwuchs {state.people.breed ? 'an' : 'aus'}
      </button>
    </Sheet>
  );
}
