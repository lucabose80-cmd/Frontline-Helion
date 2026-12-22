import { PENDING, START_RESOURCES } from './balance.js';
import { BASE_HEIGHT, BASE_WIDTH, generateTiles } from './terrain.js';

export const SAVE_VERSION = 3;

export function createPending() {
  return Object.fromEntries(PENDING.map((id) => [id, 0]));
}

/** Neue Kolonie. Seed und Uhrzeit kommen von außen. Zielbild: "Datenmodell" im Projektplan. */
export function createState(seed, now) {
  return {
    v: SAVE_VERSION,
    seed,
    lastTick: now,
    // Bis hierhin ist die Produktion gerechnet (in Schritten von 10 s).
    simTime: now,
    res: { ...START_RESOURCES },
    pending: createPending(),
    // Fabrikator: ids der eingereihten Ausbauten. Spule: Ladung und Ende der Zündung (Rechenzeit).
    queue: [],
    charge: 0,
    boostUntil: 0,
    base: {
      w: BASE_WIDTH,
      h: BASE_HEIGHT,
      tiles: generateTiles(seed),
      buildings: [{ id: 1, type: 'core', x: 5, y: 7, lvl: 1, buildEnd: null, crew: null }],
      nextId: 2,
    },
  };
}
