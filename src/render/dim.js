import { sightSources } from '../game/sight.js';
import { worldToScreen } from './camera.js';
import { FOG_PIXELS } from './fog.js';

// "Gesehen, aber nicht in Sicht": gedämpft mit feinem Punktraster. Die Sicht wird als Loch mit hartem
// Pixelrand ausgestanzt. Nur Anzeige, was zählt, steht in game/sight.js.

/** Ein Ton, der auf drei von 16 Punkten fast deckt und sonst halb. */
const TONE = [8, 12, 24];
const STRONG = 235;
const SOFT = 140;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function canvasOf(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height });
}

let raster = null;
function rasterImage() {
  if (raster) return raster;
  raster = canvasOf(4, 4);
  const ctx = raster.getContext('2d');
  const image = ctx.createImageData(4, 4);
  BAYER.forEach((level, i) => image.data.set([...TONE, level < 3 ? STRONG : SOFT], i * 4));
  ctx.putImageData(image, 0, 0);
  return raster;
}

const holes = new Map();
/** Das Loch um ein Rechteck der Größe w × h (Punkt: 0 × 0) mit Weite r, FOG_PIXELS je Kachel. */
function hole(w, h, r) {
  const key = `${w},${h},${r}`;
  let canvas = holes.get(key);
  if (canvas) return canvas;
  canvas = canvasOf((w + 2 * r) * FOG_PIXELS, (h + 2 * r) * FOG_PIXELS);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let py = 0; py < canvas.height; py++) {
    for (let px = 0; px < canvas.width; px++) {
      const x = (px + 0.5) / FOG_PIXELS - r;
      const y = (py + 0.5) / FOG_PIXELS - r;
      const d = Math.hypot(Math.max(-x, 0, x - w), Math.max(-y, 0, y - h));
      // Gerasterter Rand von einer halben Kachel.
      if (d <= r - (BAYER[(py % 4) * 4 + (px % 4)] / 16) * 0.5) image.data[(py * canvas.width + px) * 4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  holes.set(key, canvas);
  return canvas;
}

let layer = null;

export function drawDim(ctx, { state, world, camera, view, now }) {
  const [width, height] = [Math.ceil(view.width), Math.ceil(view.height)];
  layer ??= canvasOf(width, height);
  if (layer.width !== width || layer.height !== height) Object.assign(layer, { width, height });
  const paint = layer.getContext('2d');
  paint.globalCompositeOperation = 'source-over';
  paint.clearRect(0, 0, width, height);
  paint.imageSmoothingEnabled = false;
  // Das Raster liegt fest auf der Welt, damit es beim Wischen nicht flimmert.
  const scale = camera.tile / FOG_PIXELS;
  const pattern = paint.createPattern(rasterImage(), 'repeat');
  const offset = (at) => -((at * camera.tile) % (4 * scale));
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, offset(camera.x), offset(camera.y)]));
  paint.fillStyle = pattern;
  paint.fillRect(0, 0, width, height);
  paint.globalCompositeOperation = 'destination-out';
  for (const { x, y, w, h, r } of sightSources(state, world, now)) {
    const centre = worldToScreen(camera, view, world, x + w / 2, y + h / 2);
    const [dw, dh] = [(w + 2 * r) * camera.tile, (h + 2 * r) * camera.tile];
    paint.drawImage(hole(w, h, r), centre.x - dw / 2, centre.y - dh / 2, dw, dh);
  }
  ctx.drawImage(layer, 0, 0, width, height);
}

let veil = null;

/** Dasselbe für den Ring: ein Bild der ganzen Welt mit einem Bildpunkt je Kachel. */
export function dimImage(state, world, now) {
  veil ??= canvasOf(world.w, world.h);
  if (veil.height !== world.h) veil.height = world.h;
  const ctx = veil.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, world.w, world.h);
  ctx.fillStyle = `rgb(${TONE.join(' ')} / 0.65)`;
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const { x, y, w, h, r } of sightSources(state, world, now)) {
    for (const shift of [-world.h, 0, world.h]) {
      ctx.beginPath();
      ctx.roundRect(x - r, y + shift - r, w + 2 * r, h + 2 * r, r);
      ctx.fill();
    }
  }
  return veil;
}
