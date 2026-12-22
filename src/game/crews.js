import { CREW_CORE } from './balance.js';

// Bautrupps: Jeder laufende Auftrag speichert seine Trupp-Nummer (crew 0 bis 2).

export function crewSlots(state) {
  const core = state.base.buildings.find((b) => b.type === 'core');
  return CREW_CORE.filter((level) => core.lvl >= level).length || 1;
}

/** Alle laufenden Aufträge, der früheste zuerst. */
export function crewJobs(state) {
  return state.base.buildings
    .filter((b) => b.buildEnd !== null)
    .map((b) => ({ kind: 'building', id: b.id, crew: b.crew ?? 0, end: b.buildEnd }))
    .sort((a, b) => a.end - b.end || a.kind.localeCompare(b.kind) || a.id - b.id);
}

export function crewBusy(state) {
  return crewJobs(state).length >= crewSlots(state);
}

/** Kleinste freie Trupp-Nummer, sonst null. */
export function freeCrew(state) {
  const used = new Set(crewJobs(state).map((job) => job.crew));
  for (let crew = 0; crew < crewSlots(state); crew++) if (!used.has(crew)) return crew;
  return null;
}
