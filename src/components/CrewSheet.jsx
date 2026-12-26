import { CREW_CORE } from '../game/balance.js';
import { dequeue, queueSlots, secondsLeft, unlockLevel, upgradeCost } from '../game/build.js';
import { buildingName } from '../game/buildings.js';
import { crewJobs, crewSlots } from '../game/crews.js';
import { teamSize } from '../game/people.js';
import { freeDrones, isSwarm } from '../game/swarm.js';
import { lodeOf, stationName } from '../game/stations.js';
import { towerName } from '../game/towers.js';
import { findBuilding } from '../game/places.js';
import { costText, formatCountdown } from './format.js';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';

/** Name und Restzeit eines laufenden Auftrags. */
export function jobTarget(state, job, now, look) {
  if (job.kind === 'clearing') {
    const clearing = state.clearing.find((c) => c.id === job.id);
    return { name: clearing.restore ? 'Zurückverwandeln' : 'Räumen', seconds: Math.max(0, clearing.buildEnd - now) / 1000 };
  }
  if (job.kind === 'work') {
    const work = state.works.find((w) => w.id === job.id);
    const station = state.stations.find((s) => s.id === work.station);
    const names = { found: 'Außenposten', tower: towerName(state), repair: 'Reparatur', pave: 'Straßenausbau' };
    const name =
      names[work.kind] ?? (work.kind === 'road' || !station ? 'Straße' : stationName(lodeOf(state, station).kind, look));
    return { name, seconds: Math.max(0, work.buildEnd - now) / 1000 };
  }
  const building = findBuilding(state, job.id);
  return { name: buildingName(building.type, look), seconds: secondsLeft(building, now) };
}

/** Die eingereihten Ausbauten mit Knopf zum Herausnehmen. */
function Queue({ state, setState }) {
  const look = useLook();
  const places = queueSlots(state.base);
  if (!places) return <p className="muted">Warteschlange: {buildingName('fabricator', look)} bauen (ab Kern {unlockLevel('fabricator')})</p>;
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
                {i + 1}. {buildingName(type, look)} auf Stufe {lvl + 1}
              </span>
              <button
                type="button"
                aria-label={`${buildingName(type, look)} herausnehmen, ${costText(cost)} zurück`}
                onClick={() => setState((s) => dequeue(s, id))}
              >
                Raus (+{costText(cost)})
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
  const look = useLook();
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  const team = `${teamSize(state)} Leute`;
  return (
    <Sheet open={open} onClose={onClose} title={isSwarm(state) ? 'Baustellen' : 'Bautrupps'}>
      {open && isSwarm(state) && (
        <>
          <p className="muted">
            Neubauten brauchen keinen Trupp, nur 2 Drohnen. Ausbauten brauchen dazu einen Trupp. {freeDrones(state)} Drohnen sind frei.
          </p>
          <div className="list">
            {jobs.length === 0 && <p className="muted">Gerade wird nichts gebaut.</p>}
            {jobs.map((job) => {
              const target = jobTarget(state, job, now, look);
              return (
                <button type="button" key={`${job.kind}${job.id}`} onClick={() => onJump(job)}>
                  {job.crew === null ? '2 Drohnen' : `Trupp ${job.crew + 1}`}: {target.name}, noch {formatCountdown(target.seconds)}
                </button>
              );
            })}
          </div>
        </>
      )}
      {open && !isSwarm(state) && (
        <>
          <div className="list">
            {CREW_CORE.map((level, crew) => {
              const job = jobs.find((j) => j.crew === crew);
              const target = job && jobTarget(state, job, now, look);
              return (
                <button type="button" key={level} disabled={!target} onClick={() => onJump(job)}>
                  Trupp {crew + 1}:{' '}
                  {target
                    ? `${team} · ${target.name}, noch ${formatCountdown(target.seconds)}`
                    : crew < slots
                      ? `${team}, frei`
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
