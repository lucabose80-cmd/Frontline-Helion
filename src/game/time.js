import { BOOST_MIN, OFFLINE_CAP_MS, OUTPOST_SECONDS, STEP_MS } from './balance.js';
import { crewJobs, startQueued } from './crews.js';
import { coilOf, produce } from './economy.js';
import { jobSeconds } from './buildings.js';

// Zeitfortschritt. Die Uhrzeit (now, in ms) kommt immer von außen.

/** Ein Gebäude, dessen Auftrag fertig ist. Verschmelzen ändert die Stufe nicht. */
function finished({ merging, ...b }) {
  const done = { ...b, lvl: merging ? b.lvl : b.lvl + 1, buildEnd: null, crew: null };
  // Erst jetzt zählt die Großschmelze ihren Serienbetrieb.
  if (merging && b.type === 'megasmelter') done.streakMs = 0;
  return done;
}

/**
 * Schließt alles ab, was bis time fertig ist, immer das Früheste zuerst. Aus der Warteschlange
 * rückt genau zum Ende des Vorgängers nach, auch mehrmals nach langer Abwesenheit.
 * Ersetzt nur dann draft.base oder draft.outposts.
 */
function finishJobs(draft, time) {
  for (let job = crewJobs(draft)[0]; job && job.end <= time; job = crewJobs(draft)[0]) {
    const { kind, id, end } = job;
    const done = (b) => (b.id === id ? finished(b) : b);
    if (kind === 'outpost') {
      // builtAt: Ab dann weichen Transporte einer Sperre aus.
      draft.outposts = draft.outposts.map((o) => (o.id === id ? { ...finished(o), builtAt: end } : o));
    } else draft.base = { ...draft.base, buildings: draft.base.buildings.map(done) };
    startQueued(draft, end);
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
    // Uhr zurückgestellt: kein Ertrag, Bauten und Zündung dauern höchstens ihre volle Zeit.
    const coil = coilOf(draft.base);
    draft.boostUntil =
      draft.boostUntil > draft.simTime ? Math.min(draft.boostUntil, now + BOOST_MIN[coil?.lvl ?? 0] * 60000) : 0;
    draft.simTime = draft.lastTick = now;
    draft.base = {
      ...draft.base,
      buildings: draft.base.buildings.map((b) =>
        b.buildEnd === null ? b : { ...b, buildEnd: Math.min(b.buildEnd, now + jobSeconds(b) * 1000) },
      ),
    };
    draft.outposts = draft.outposts.map((o) =>
      o.buildEnd === null
        ? { ...o, builtAt: Math.min(o.builtAt, now) }
        : { ...o, buildEnd: Math.min(o.buildEnd, now + OUTPOST_SECONDS * 1000) },
    );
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
    outposts: state.outposts.map((o) => (o.buildEnd === null ? o : { ...o, buildEnd: now })),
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
      boostUntil: state.boostUntil && state.boostUntil - ms,
      base: { ...state.base, buildings },
      outposts: state.outposts.map((o) =>
        o.buildEnd === null ? { ...o, builtAt: o.builtAt - ms } : { ...o, buildEnd: o.buildEnd - ms },
      ),
    },
    now,
  );
}
