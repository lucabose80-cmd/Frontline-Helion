import { createResources } from './resources.js';
import { BASE_HEIGHT, BASE_WIDTH, generateTiles } from './terrain.js';

export const SAVE_VERSION = 1;

/** Neue Kolonie. Seed und Uhrzeit kommen von außen. Zielbild: "Datenmodell" im Projektplan. */
export function createState(seed, now) {
  return {
    v: SAVE_VERSION,
    seed,
    lastTick: now,
    res: createResources(),
    base: {
      w: BASE_WIDTH,
      h: BASE_HEIGHT,
      tiles: generateTiles(seed),
      buildings: [{ id: 1, type: 'core', x: 5, y: 7, lvl: 1, buildEnd: null }],
      nextId: 2,
    },
  };
}
