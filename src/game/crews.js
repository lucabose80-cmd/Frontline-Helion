import { CREW_CORE } from './balance.js';
import { upgradeEnd } from './buildings.js';

// Bautrupps: Jeder laufende Auftrag speichert seine Trupp-Nummer (crew 0 bis 2).

export function crewSlots(state) {
  const core = state.base.buildings.find((b) => b.type === 'core');
  return CREW_CORE.filter((level) => core.lvl >= level).length || 1;
}

/** Alle laufenden Aufträge (in der Basis und draußen), der früheste zuerst. */
export function crewJobs(state) {
  const job = (kind) => (b) => ({ kind, id: b.id, crew: b.crew ?? 0, end: b.buildEnd });
  const running = (b) => b.buildEnd !== null;
  return [
    ...state.base.buildings.filter(running).map(job('building')),
    // KI-Basen haben keine Außenposten.
    ...(state.outposts ?? []).filter(running).map(job('outpost')),
  ].sort((a, b) => a.end - b.end || a.kind.localeCompare(b.kind) || a.id - b.id);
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
      buildings: draft.base.buildings.map((b) =>
        b.id === first ? { ...b, buildEnd: upgradeEnd(draft, b, time), crew } : b,
      ),
    };
  }
}
