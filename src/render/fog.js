import { allSectors, sectorRect } from '../game/explore.js';

// Nebel des Krieges: ein Bild der ganzen Welt, deckend über Unerforschtem, mit weichem,
// unregelmäßigem Rand ins erkundete Land. Nur Anzeige, nichts davon zählt für die Regeln.

/** Bildpunkte je Kachel. Beim Vergrößern verschwimmen sie zu Schwaden. */
export const FOG_PIXELS = 2;
// Der Rand schwankt um die Sektorgrenze: in großen Zungen bis REACH Kacheln ins erkundete Land
// und ein paar Kacheln zurück ins Unerforschte, damit nirgends ein Block zu sehen ist.
const FEATHER = 4;
const REACH = 9;
const DEEP = [14, 20, 33];
const PALE = [52, 66, 92];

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
      const warp = (noise(x, y, 10, world.h) - 0.45) * 9 + (noise(x + 17, y, 3, world.h) - 0.5) * 3;
      const alpha = smooth(Math.min(1, Math.max(0, 1 - (d + warp) / FEATHER)));
      if (!alpha) continue;
      // Große Schwaden und feinere Wirbel übereinander.
      const cloud = smooth(noise(x, y, 12, world.h) * 0.6 + noise(x + 31, y, 5, world.h) * 0.4);
      const i = (py * canvas.width + px) * 4;
      for (let c = 0; c < 3; c++) image.data[i + c] = DEEP[c] + (PALE[c] - DEEP[c]) * cloud;
      image.data[i + 3] = alpha * 255;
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

const SWIRL = 128;
let swirl = null;

/** Nahtlos kachelbare helle Schwaden auf durchsichtigem Grund. */
export function swirlImage() {
  if (swirl) return swirl;
  swirl = document.createElement('canvas');
  swirl.width = swirl.height = SWIRL;
  const ctx = swirl.getContext('2d');
  const image = ctx.createImageData(SWIRL, SWIRL);
  // In x und y nach SWIRL wiederholt.
  const periodic = (x, y, cell) => {
    const cells = SWIRL / cell;
    const [gx, gy] = [x / cell, y / cell];
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [smooth(gx - ix), smooth(gy - iy)];
    const at = (dx, dy) => hash((ix + dx) % cells, (iy + dy) % cells);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
    return top + (bottom - top) * fy;
  };
  for (let y = 0; y < SWIRL; y++) {
    for (let x = 0; x < SWIRL; x++) {
      const v = periodic(x, y, 32) * 0.65 + periodic(x, y, 8) * 0.35;
      const i = (y * SWIRL + x) * 4;
      image.data.set([120, 140, 175], i);
      image.data[i + 3] = smooth(Math.min(1, Math.max(0, (v - 0.42) * 3))) * 150;
    }
  }
  ctx.putImageData(image, 0, 0);
  return swirl;
}
