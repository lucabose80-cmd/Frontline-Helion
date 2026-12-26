import { CREW_CORE } from './balance.js';
import { DRONES_PER_JOB } from './balance.js';
import { upgradeEnd } from './buildings.js';
import { economyOf } from './factions.js';
import { allBuildings } from './places.js';

// Bautrupps: Jeder laufende Auftrag speichert seine Trupp-Nummer (crew 0 bis 2).

export function crewSlots(state) {
  const core = state.base.buildings.find((b) => b.type === 'core');
  return CREW_CORE.filter((level) => core.lvl >= level).length || 1;
}

/** Alle laufenden Aufträge, zu Hause ('building') und draußen ('work'), der früheste zuerst. */
export function crewJobs(state) {
  return allBuildings(state)
    .filter((b) => b.buildEnd !== null)
    .map((b) => ({ kind: 'building', id: b.id, crew: b.crew === undefined ? 0 : b.crew, end: b.buildEnd }))
    .concat((state.works ?? []).map((w) => ({ kind: 'work', id: w.id, crew: w.crew, end: w.buildEnd })))
    .concat((state.clearing ?? []).map((c) => ({ kind: 'clearing', id: c.id, crew: c.crew, end: c.buildEnd })))
    .sort((a, b) => a.end - b.end || a.id - b.id);
}

/** Drohnen, die auf Baustellen stecken. */
export const dronesBound = (state) => (economyOf(state).staff === 'drones' ? DRONES_PER_JOB * crewJobs(state).length : 0);

/** Fehlen für eine weitere Baustelle die Drohnen? Notfalls kommen sie aus den Betrieben. Ohne Schwarm nie. */
export const lacksDrones = (state) => economyOf(state).staff === 'drones' && state.people.staff - dronesBound(state) < DRONES_PER_JOB;

export function crewBusy(state) {
  // Aufträge ohne Trupp (Drohnen) belegen keinen Platz.
  return crewJobs(state).filter((job) => job.crew !== null).length >= crewSlots(state);
}

/** Kleinste freie Trupp-Nummer, sonst null. */
export function freeCrew(state) {
  const used = new Set(crewJobs(state).map((job) => job.crew));
  used.delete(null);
  for (let crew = 0; crew < crewSlots(state); crew++) if (!used.has(crew)) return crew;
  return null;
}

/**
 * Füllt freie Trupps aus der Warteschlange, die Aufträge beginnen bei time.
 * Verändert draft.base und draft.queue, aber keine der alten Listen. Bezahlt ist schon.
 */
export function startQueued(draft, time) {
  while (draft.queue.length) {
    const crew = freeCrew(draft);
    if (crew === null) return;
    const [first, ...rest] = draft.queue;
    draft.queue = rest;
    draft.base = {
      ...draft.base,
      buildings: draft.base.buildings.map((b) => {
        if (b.id !== first) return b;
        const buildEnd = upgradeEnd(draft, b, time);
        return { ...b, buildEnd, buildMs: buildEnd - time, crew };
      }),
    };
  }
}
