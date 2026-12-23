import { deltaY, wrapY } from '../game/ring.js';

// Kamera { x, y, tile }: Mitte in Weltkacheln, Kachelgröße in CSS-Pixeln.
// view = { width, height } in CSS-Pixeln. y läuft um den Ring, x hat Ränder.

export const MAX_TILE = 48;
const MAX_MIN_TILE = 8;
const EDGE = 1; // Kacheln Rand links und rechts

export function minTile(view, world) {
  return Math.min(MAX_MIN_TILE, view.width / (world.w + 2 * EDGE));
}

export function clampCamera(camera, view, world) {
  const tile = Math.min(MAX_TILE, Math.max(minTile(view, world), camera.tile));
  const half = view.width / tile / 2;
  // Passt die Breite ganz ins Bild, wird x zentriert.
  const x =
    half >= world.w / 2 + EDGE ? world.w / 2 : Math.min(world.w + EDGE - half, Math.max(half - EDGE, camera.x));
  return { x, y: wrapY(world, camera.y), tile };
}

/** Stelle der Welt unter dem Bildschirmpunkt. y ist auf den Ring umgerechnet. */
export function screenToWorld(camera, view, world, px, py) {
  return {
    x: camera.x + (px - view.width / 2) / camera.tile,
    y: wrapY(world, camera.y + (py - view.height / 2) / camera.tile),
  };
}

/** Bildschirmpunkt einer Weltstelle, in y auf dem kürzesten Weg um den Ring. */
export function worldToScreen(camera, view, world, x, y) {
  return {
    x: view.width / 2 + (x - camera.x) * camera.tile,
    y: view.height / 2 + deltaY(world, camera.y, y) * camera.tile,
  };
}

/** Verschiebt um Bildschirmpixel: Die Welt folgt dem Finger. */
export function pan(camera, view, world, dx, dy) {
  return clampCamera({ ...camera, x: camera.x - dx / camera.tile, y: camera.y - dy / camera.tile }, view, world);
}

/** Zoomt um factor; die Stelle unter (px, py) bleibt liegen. */
export function zoomAt(camera, view, world, factor, px, py) {
  const tile = Math.min(MAX_TILE, Math.max(minTile(view, world), camera.tile * factor));
  const shift = 1 / camera.tile - 1 / tile;
  return clampCamera(
    { x: camera.x + (px - view.width / 2) * shift, y: camera.y + (py - view.height / 2) * shift, tile },
    view,
    world,
  );
}

/** Rundet auf ganze Gerätepixel je Kachel, sonst entstehen Nahtlinien. */
export function settle(camera, view, world, ratio) {
  let tile = Math.round(camera.tile * ratio) / ratio;
  if (tile < minTile(view, world)) tile = Math.ceil(minTile(view, world) * ratio) / ratio;
  return clampCamera({ ...camera, tile }, view, world);
}

/** Ausschnitt, in dem alle Punkte (y fortlaufend) mit etwas Rand zu sehen sind. */
export function fitCamera(points, view, world) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  // Unten liegt der Hinweistext über der Karte, dort bleibt mehr Rand.
  const tile = Math.min(24, view.width / (right - left + 8), view.height / (bottom - top + 14));
  return clampCamera({ x: (left + right) / 2, y: (top + bottom) / 2 + 3, tile }, view, world);
}

/** Startansicht: das eigene Baufeld in der Mitte. */
export function homeCamera(origin, base, view, world) {
  const tile = Math.min(MAX_TILE, Math.max(24, view.width / 14));
  return clampCamera({ x: origin.x + base.w / 2, y: origin.y + base.h / 2, tile: Math.floor(tile) }, view, world);
}
