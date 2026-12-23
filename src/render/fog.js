import { isKnown } from '../game/sight.js';

// Nebel des Krieges als dunkler Schleier im Pixelstil: ein Bild der ganzen Welt, deckend über
// Unerforschtem, mit gerastertem, unregelmäßigem Rand. Nur Anzeige, nichts davon zählt für die Regeln.

/** Bildpunkte je Kachel. Beim Vergrößern bleiben sie harte Pixel. */
export const FOG_PIXELS = 4;
/** So weit (Kacheln) verbiegt das Rauschen den Rand höchstens, damit nirgends ein Block zu sehen ist. */
const WARP = 2.4;
/** Kacheln je Seite eines Ausschnitts, der bei Änderungen neu gemalt wird. */
const BLOCK = 16;
/** So weit wirkt eine Kachel auf den Schleier ringsum. */
const SPILL = 3;
/** Drei Töne, vom fast Schwarzen zum Dunkelblau des Bodens. */
const TONES = [
  [5, 7, 12],
  [10, 15, 25],
  [17, 25, 40],
];
/** Raster für die Übergänge: je Punkt eine feste Schwelle. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function hash(x, y) {
  let h = Math.imul(x + 374761, 0x85ebca6b) ^ Math.imul(y + 668265, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Weiches Rauschen von 0 bis 1 in Zellen zu cell Kacheln, in y nach height Kacheln wiederholt. */
function noise(x, y, cell, height) {
  const rows = Math.round(height / cell);
  const gx = x / cell;
  const gy = (y / height) * rows;
  const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
  const [fx, fy] = [smooth(gx - ix), smooth(gy - iy)];
  const at = (dx, dy) => hash(ix + dx, (iy + dy) % rows);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return top + (bottom - top) * fy;
}

/** Bekannte Kacheln als Bytes, eines je Kachel. */
function knownTiles(world, known) {
  const tiles = new Uint8Array(world.w * world.h);
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w; x++) if (isKnown({ known }, world, x, y)) tiles[y * world.w + x] = 1;
  }
  return tiles;
}

/** Anteil bekannter Kacheln rund um einen Punkt, weich zwischen den Kachelmitten. */
function share(world, tiles, x, y) {
  const { w, h } = world;
  const [gx, gy] = [x - 0.5, y - 0.5];
  const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
  const [fx, fy] = [gx - ix, gy - iy];
  const at = (dx, dy) => tiles[((iy + dy + h) % h) * w + Math.min(w - 1, Math.max(0, ix + dx))];
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}

/** Malt den Ausschnitt aus Block (bx, by) neu. */
function paintBlock(world, tiles, ctx, bx, by) {
  const [left, top] = [bx * BLOCK, by * BLOCK];
  const [w, h] = [Math.min(BLOCK, world.w - left) * FOG_PIXELS, Math.min(BLOCK, world.h - top) * FOG_PIXELS];
  const image = ctx.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    const y = top + (py + 0.5) / FOG_PIXELS;
    for (let px = 0; px < w; px++) {
      const x = left + (px + 0.5) / FOG_PIXELS;
      const threshold = (BAYER[(py % 4) * 4 + (px % 4)] + 0.5) / 16;
      const wx = x + (noise(x, y, 3, world.h) - 0.5) * WARP;
      const wy = y + (noise(x + 17, y, 3, world.h) - 0.5) * WARP;
      // Gerasterter Rand: ein Punkt ist ganz Nebel oder gar nicht.
      if (share(world, tiles, wx, wy) > 0.25 + threshold * 0.4) continue;
      const cloud = noise(x, y, 8, world.h) * 0.65 + noise(x + 31, y, 3, world.h) * 0.35;
      const tone = TONES[Math.min(2, Math.max(0, Math.floor((cloud - 0.45) * 7 + threshold - 0.3)))];
      const i = (py * w + px) * 4;
      image.data.set(tone, i);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, left * FOG_PIXELS, top * FOG_PIXELS);
}

const cache = new WeakMap();

/** Das Nebelbild zu diesem Erkundungsstand. Neu gemalt wird nur, wo sich etwas geändert hat. */
export function fogImage(world, known) {
  let entry = cache.get(world);
  if (entry?.known === known) return entry.canvas;
  const tiles = knownTiles(world, known);
  const columns = Math.ceil(world.w / BLOCK);
  const rows = Math.ceil(world.h / BLOCK);
  const dirty = new Set();
  if (!entry) {
    const canvas = document.createElement('canvas');
    canvas.width = world.w * FOG_PIXELS;
    canvas.height = world.h * FOG_PIXELS;
    cache.set(world, (entry = { canvas, tiles: null }));
    for (let i = 0; i < columns * rows; i++) dirty.add(i);
  } else {
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === entry.tiles[i]) continue;
      const [x, y] = [i % world.w, Math.floor(i / world.w)];
      for (const dy of [-SPILL, SPILL]) {
        for (const dx of [-SPILL, SPILL]) {
          const bx = Math.floor(Math.min(world.w - 1, Math.max(0, x + dx)) / BLOCK);
          const by = Math.floor(((y + dy + world.h) % world.h) / BLOCK);
          dirty.add(by * columns + bx);
        }
      }
    }
  }
  const ctx = entry.canvas.getContext('2d');
  for (const block of dirty) paintBlock(world, tiles, ctx, block % columns, Math.floor(block / columns));
  Object.assign(entry, { known, tiles });
  return entry.canvas;
}

const DRIFT_SIZE = 128; // Bildpunkte, also 32 Kacheln
let drift = null;

/** Nahtlos kachelbare, gerasterte Schlieren eine Spur heller als der Schleier. */
export function driftImage() {
  if (drift) return drift;
  drift = document.createElement('canvas');
  drift.width = drift.height = DRIFT_SIZE;
  const ctx = drift.getContext('2d');
  const image = ctx.createImageData(DRIFT_SIZE, DRIFT_SIZE);
  // In x und y nach DRIFT_SIZE wiederholt.
  const periodic = (x, y, cell) => {
    const cells = DRIFT_SIZE / cell;
    const [gx, gy] = [x / cell, y / cell];
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [smooth(gx - ix), smooth(gy - iy)];
    const at = (dx, dy) => hash((ix + dx) % cells, (iy + dy) % cells);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
    return top + (bottom - top) * fy;
  };
  for (let y = 0; y < DRIFT_SIZE; y++) {
    for (let x = 0; x < DRIFT_SIZE; x++) {
      const v = periodic(x, y, 32) * 0.65 + periodic(x, y, 8) * 0.35;
      if ((v - 0.55) * 4 <= (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16) continue;
      const i = (y * DRIFT_SIZE + x) * 4;
      image.data.set(TONES[2], i);
      image.data[i + 3] = 190;
    }
  }
  ctx.putImageData(image, 0, 0);
  return drift;
}
