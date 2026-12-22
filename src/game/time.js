import { OFFLINE_CAP_MS, STEP_MS } from './balance.js';
import { crewJobs } from './crews.js';
import { produce } from './economy.js';
import { BUILD_SECONDS } from './buildings.js';

// Zeitfortschritt. Die Uhrzeit (now, in ms) kommt immer von außen.

/** Schließt alles ab, was bis time fertig ist. Ersetzt nur dann draft.base. */
function finishJobs(draft, time) {
  const done = crewJobs(draft).filter((job) => job.end <= time);
  for (const job of done) {
    draft.base = {
      ...draft.base,
      buildings: draft.base.buildings.map((b) =>
        b.id === job.id ? { ...b, lvl: b.lvl + 1, buildEnd: null, crew: null } : b,
      ),
    };
  }
}

/** Ein Schritt von 10 s. Verändert draft (res und pending müssen eigene Kopien sein). */
export function step(draft) {
  draft.simTime += STEP_MS;
  finishJobs(draft, draft.simTime);
  produce(draft);
}

/** Rechnet bis now weiter, höchstens 8 Stunden weit. Verändert den übergebenen Stand nie. */
export function tick(state, now) {
  const draft = { ...state, res: { ...state.res }, pending: { ...state.pending } };
  if (now < draft.lastTick) {
    // Uhr zurückgestellt: kein Ertrag, Bauten dauern höchstens ihre volle Zeit.
    draft.simTime = draft.lastTick = now;
    draft.base = {
      ...draft.base,
      buildings: draft.base.buildings.map((b) =>
        b.buildEnd === null ? b : { ...b, buildEnd: Math.min(b.buildEnd, now + BUILD_SECONDS[b.lvl] * 1000) },
      ),
    };
  }
  const end = Math.min(now, draft.lastTick + OFFLINE_CAP_MS);
  while (draft.simTime + STEP_MS <= end) step(draft);
  // Der Rest der Abwesenheit zählt nicht.
  if (end < now) draft.simTime = now;
  // Damit die Anzeige sekundengenau ist.
  finishJobs(draft, now);
  draft.lastTick = now;
  return draft;
}

/** Test-Modus: alle laufenden Aufträge sofort fertig, ohne Ertrag. */
export function finishBuild(state, now) {
  const draft = {
    ...state,
    base: {
      ...state.base,
      buildings: state.base.buildings.map((b) => (b.buildEnd === null ? b : { ...b, buildEnd: now })),
    },
  };
  finishJobs(draft, now);
  return draft;
}

/** Test-Modus: tut so, als wären ms Millisekunden vergangen. */
export function shiftTime(state, ms, now) {
  const buildings = state.base.buildings.map((b) =>
    b.buildEnd === null ? b : { ...b, buildEnd: b.buildEnd - ms },
  );
  return tick(
    {
      ...state,
      simTime: state.simTime - ms,
      lastTick: state.lastTick - ms,
      base: { ...state.base, buildings },
    },
    now,
  );
}
