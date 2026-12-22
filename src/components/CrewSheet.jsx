import { CREW_CORE } from '../game/balance.js';
import { secondsLeft } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';
import { crewJobs, crewSlots } from '../game/crews.js';
import { formatCountdown } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Die drei Bautrupps: Auftrag und Restzeit, frei oder noch gesperrt. */
export function CrewSheet({ open, onClose, state, now, onJump }) {
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  return (
    <Sheet open={open} onClose={onClose} title="Bautrupps">
      {open && (
        <div className="list">
          {CREW_CORE.map((level, crew) => {
            const job = jobs.find((j) => j.crew === crew);
            const building = job && state.base.buildings.find((b) => b.id === job.id);
            return (
              <button type="button" key={level} disabled={!building} onClick={() => onJump(building)}>
                Trupp {crew + 1}:{' '}
                {building
                  ? `${BUILDINGS[building.type].name}, noch ${formatCountdown(secondsLeft(building, now))}`
                  : crew < slots
                    ? 'frei'
                    : `ab Kern ${level}`}
              </button>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
