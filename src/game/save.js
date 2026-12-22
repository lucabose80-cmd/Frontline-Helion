import { BUILDINGS } from './buildings.js';
import { SAVE_VERSION } from './state.js';

// Schritte von einer Spielstand-Version zur nächsten, z. B. 1: (save) => ({ ...save, v: 2 }).
const MIGRATIONS = {};

export function serialize(state) {
  return JSON.stringify(state);
}

function isValid(save) {
  const { base, res } = save;
  return (
    Number.isFinite(save.seed) &&
    Number.isFinite(save.lastTick) &&
    typeof res === 'object' &&
    res !== null &&
    Array.isArray(base?.tiles) &&
    base.tiles.length === base.w * base.h &&
    Array.isArray(base.buildings) &&
    base.buildings.every((b) => b.type in BUILDINGS) &&
    base.buildings.some((b) => b.type === 'core')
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
