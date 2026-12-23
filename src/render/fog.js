import { allSectors, sectorRect } from '../game/explore.js';

// Nebel des Krieges als dunkler Schleier im Pixelstil: ein Bild der ganzen Welt, deckend über
// Unerforschtem, mit gerastertem, unregelmäßigem Rand. Nur Anzeige, nichts davon zählt für die Regeln.

/** Bildpunkte je Kachel. Beim Vergrößern bleiben sie harte Pixel. */
export const FOG_PIXELS = 4;
// Der Rand schwankt um die Sektorgrenze: in großen Zungen bis REACH Kacheln ins erkundete Land
// und ein paar Kacheln zurück ins Unerforschte, damit nirgends ein Block zu sehen ist.
const FEATHER = 4;
const REACH = 9;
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

/** Abstand eines Punkts zu einem Rechteck, in y um den Ring. */
function distance(rect, x, y, height) {
  const dx = Math.max(rect.x - x, 0, x - rect.x - rect.w);
  let dy = Infinity;
  for (const shift of [-height, 0, height]) {
    dy = Math.min(dy, Math.max(rect.y + shift - y, 0, y - rect.y - rect.h - shift));
  }
  return Math.hypot(dx, dy);
}

/** Wie weit ein unerforschter Punkt vom erkundeten Land weg ist, höchstens REACH. */
function depth(x, y, open, height) {
  let d = REACH;
  for (const rect of open) d = Math.min(d, distance(rect, x, y, height));
  return d;
}

function paint(world, explored) {
  const canvas = document.createElement('canvas');
  canvas.width = world.w * FOG_PIXELS;
  canvas.height = world.h * FOG_PIXELS;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  const dark = allSectors(world)
    .filter((id) => !explored.includes(id))
    .map((id) => sectorRect(world, id));
  const open = explored.filter((id) => allSectors(world).includes(id)).map((id) => sectorRect(world, id));
  for (let py = 0; py < canvas.height; py++) {
    const y = (py + 0.5) / FOG_PIXELS;
    // Nur Sektoren in der Nähe dieser Zeile können wirken.
    const near = dark.filter((rect) => distance(rect, rect.x, y, world.h) <= REACH);
    const inDark = dark.filter((rect) => distance(rect, rect.x, y, world.h) === 0);
    if (!near.length) continue;
    for (let px = 0; px < canvas.width; px++) {
      const x = (px + 0.5) / FOG_PIXELS;
      // Abstand zum Unerforschten; im Unerforschten negativ: Abstand zum erkundeten Land.
      let d = Infinity;
      for (const rect of near) d = Math.min(d, distance(rect, x, y, world.h));
      if (d === 0 && inDark.length) d = -depth(x, y, open, world.h);
      // Tief im Unerforschten deckt er sicher, das Rauschen für den Rand kann man sich sparen.
      let alpha = 1;
      if (d > -REACH) {
        const warp = (noise(x, y, 10, world.h) - 0.45) * 9 + (noise(x + 17, y, 3, world.h) - 0.5) * 3;
        alpha = smooth(Math.min(1, Math.max(0, 1 - (d + warp) / FEATHER)));
      }
      const threshold = (BAYER[(py % 4) * 4 + (px % 4)] + 0.5) / 16;
      // Gerasterter Rand: ein Punkt ist ganz Nebel oder gar nicht.
      if (alpha <= threshold) continue;
      const cloud = noise(x, y, 8, world.h) * 0.65 + noise(x + 31, y, 3, world.h) * 0.35;
      const tone = TONES[Math.min(2, Math.max(0, Math.floor((cloud - 0.45) * 7 + threshold - 0.3)))];
      const i = (py * canvas.width + px) * 4;
      image.data.set(tone, i);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

const cache = new WeakMap();

/** Das Nebelbild zu diesem Erkundungsstand. Gemerkt je Welt und Liste, nie je Bild gerechnet. */
export function fogImage(world, explored) {
  let images = cache.get(world);
  if (!images) cache.set(world, (images = new WeakMap()));
  let image = images.get(explored);
  if (!image) images.set(explored, (image = paint(world, explored)));
  return image;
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
