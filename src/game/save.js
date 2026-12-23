import { PENDING, START_RESOURCES } from './balance.js';
import { BUILDINGS } from './buildings.js';
import { createPending, SAVE_VERSION } from './state.js';

// Schritte von einer Spielstand-Version zur nächsten.
const MIGRATIONS = {
  // Wirtschaft: Startvorräte auffüllen, Ausgang und Rechenzeit anlegen, Trupp-Nummern vergeben.
  1: (save) => {
    const res = { ...save.res };
    for (const [id, amount] of Object.entries(START_RESOURCES)) res[id] = Math.max(res[id] ?? 0, amount);
    const buildings = save.base.buildings.map((b) => ({ ...b, crew: b.buildEnd === null ? null : 0 }));
    return { ...save, v: 2, res, pending: createPending(), simTime: save.lastTick, base: { ...save.base, buildings } };
  },
  // Fabrikator und Spule.
  2: (save) => ({ ...save, v: 3, queue: [], charge: 0, boostUntil: 0 }),
  // Außenposten und Sperren.
  3: (save) => ({ ...save, v: 4, outposts: [] }),
};

export function serialize(state) {
  return JSON.stringify(state);
}

function isValid(save) {
  const { base, res } = save;
  return (
    Number.isFinite(save.seed) &&
    Number.isFinite(save.lastTick) &&
    Number.isFinite(save.simTime) &&
    PENDING.every((id) => Number.isFinite(save.pending?.[id])) &&
    Array.isArray(save.queue) &&
    Array.isArray(save.outposts) &&
    save.outposts.every((o) => typeof o.node === 'string' && typeof o.kind === 'string') &&
    Number.isFinite(save.charge) &&
    Number.isFinite(save.boostUntil) &&
    typeof res === 'object' &&
    res !== null &&
    Array.isArray(base?.tiles) &&
    base.tiles.length === base.w * base.h &&
    Array.isArray(base.buildings) &&
    base.buildings.every((b) => b.type in BUILDINGS) &&
    base.buildings.some((b) => b.type === 'core') &&
    save.queue.every((id) => base.buildings.some((b) => b.id === id))
  );
}

/** Liest einen gespeicherten Text. null, wenn er kaputt oder von einer neueren Version ist. */
export function parseSave(text) {
  try {
    let save = JSON.parse(text);
    while (save.v < SAVE_VERSION && MIGRATIONS[save.v]) save = MIGRATIONS[save.v](save);
    return save.v === SAVE_VERSION && isValid(save) ? save : null;
  } catch {
    return null;
  }
}
