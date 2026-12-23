import { CREW_CORE } from '../game/balance.js';
import { dequeue, queueSlots, secondsLeft, unlockLevel, upgradeCost } from '../game/build.js';
import { buildingName } from '../game/buildings.js';
import { crewJobs, crewSlots } from '../game/crews.js';
import { outpostName, outpostSecondsLeft } from '../game/outposts.js';
import { formatAmount, formatCountdown } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Name und Restzeit eines laufenden Auftrags, in der Basis oder draußen. */
export function jobTarget(state, job, now) {
  if (job.kind === 'outpost') {
    const outpost = state.outposts.find((o) => o.id === job.id);
    return { name: outpostName(outpost.kind), seconds: outpostSecondsLeft(outpost, now) };
  }
  const building = state.base.buildings.find((b) => b.id === job.id);
  return { name: buildingName(building.type), seconds: secondsLeft(building, now) };
}

/** Die eingereihten Ausbauten mit Knopf zum Herausnehmen. */
function Queue({ state, setState }) {
  const places = queueSlots(state.base);
  if (!places) return <p className="muted">Warteschlange: Fabrikator bauen (ab Kern {unlockLevel('fabricator')})</p>;
  return (
    <>
      <h2>
        Warteschlange {state.queue.length}/{places}
      </h2>
      {state.queue.length === 0 && (
        <p className="muted">Sind alle Trupps belegt, tippe ein Gebäude an und wähle "Einreihen".</p>
      )}
      <div className="list">
        {state.queue.map((id, i) => {
          const building = state.base.buildings.find((b) => b.id === id);
          const { type, lvl } = building;
          const cost = upgradeCost(state, building);
          return (
            <div key={id} className="queue-row">
              <span>
                {i + 1}. {buildingName(type)} auf Stufe {lvl + 1}
              </span>
              <button
                type="button"
                aria-label={`${buildingName(type)} herausnehmen, ${cost} Legierung zurück`}
                onClick={() => setState((s) => dequeue(s, id))}
              >
                Raus (+{formatAmount(cost)})
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Die drei Bautrupps: Auftrag und Restzeit, frei oder noch gesperrt. Darunter die Warteschlange. */
export function CrewSheet({ open, onClose, state, setState, now, onJump }) {
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  return (
    <Sheet open={open} onClose={onClose} title="Bautrupps">
      {open && (
        <>
          <div className="list">
            {CREW_CORE.map((level, crew) => {
              const job = jobs.find((j) => j.crew === crew);
              const target = job && jobTarget(state, job, now);
              return (
                <button type="button" key={level} disabled={!target} onClick={() => onJump(job)}>
                  Trupp {crew + 1}:{' '}
                  {target
                    ? `${target.name}, noch ${formatCountdown(target.seconds)}`
                    : crew < slots
                      ? 'frei'
                      : `ab Kern ${level}`}
                </button>
              );
            })}
          </div>
          <Queue state={state} setState={setState} />
        </>
      )}
    </Sheet>
  );
}
