import { createRng } from './rng.js';

export const BASE_WIDTH = 12;
export const BASE_HEIGHT = 16;

/** Um den Kommandokern bleibt immer freier Boden, damit der Start nie verbaut ist. */
export const CLEAR_ZONE = { x: 3, y: 5, w: 6, h: 6 };

// Flecken je Geländeart: Anzahl und Kacheln pro Fleck.
const PATCHES = [
  { t: 'water', count: 2, size: 6 },
  { t: 'rock', count: 3, size: 5 },
  { t: 'crystal', count: 3, size: 3 },
  { t: 'ruin', count: 3, size: 1 },
];

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function generateTiles(seed, w = BASE_WIDTH, h = BASE_HEIGHT) {
  const rng = createRng(seed);
  const tiles = Array.from({ length: w * h }, () => ({ t: 'ground' }));
  const isFree = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < h &&
    tiles[y * w + x].t === 'ground' &&
    !(x >= CLEAR_ZONE.x && x < CLEAR_ZONE.x + CLEAR_ZONE.w && y >= CLEAR_ZONE.y && y < CLEAR_ZONE.y + CLEAR_ZONE.h);

  for (const { t, count, size } of PATCHES) {
    for (let patch = 0; patch < count; patch++) {
      let x;
      let y;
      do {
        x = rng.int(w);
        y = rng.int(h);
      } while (!isFree(x, y));
      const cells = [[x, y]];
      tiles[y * w + x] = { t };
      // Der Fleck wächst zufällig an seinen Rändern.
      for (let tries = 0; cells.length < size && tries < 40; tries++) {
        const [cx, cy] = cells[rng.int(cells.length)];
        const [dx, dy] = STEPS[rng.int(STEPS.length)];
        if (!isFree(cx + dx, cy + dy)) continue;
        tiles[(cy + dy) * w + cx + dx] = { t };
        cells.push([cx + dx, cy + dy]);
      }
    }
  }
  return tiles;
}
