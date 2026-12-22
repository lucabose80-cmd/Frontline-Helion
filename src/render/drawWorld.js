import { BUILDINGS } from '../game/buildings.js';
import { SEGMENT, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { worldToScreen } from './camera.js';
import { drawBuilding, drawTerrain } from './drawBase.js';

const CHUNK = 16; // Kacheln je Block
const CHUNK_TILE = 16; // Pixel je Kachel im Block
const MAX_CHUNKS = 80;
/** Unter dieser Kachelgröße reichen die Segmentbilder. */
const FAR_TILE = 9;
const FAR_PIXELS = 4;
const SPACE = '#04060b';
const ACCENT = '#4fe3ff';
const AI_COLORS = ['#ff7a59', '#b18cff', '#7ddc6f', '#ffd34d'];
// Ein paar Gebäude, damit KI-Basen wie Basen aussehen (x, y, Kantenlänge).
const AI_BLOCKS = [
  [5, 7, 2],
  [2, 5, 2],
  [8, 5, 1],
  [3, 10, 1],
  [8, 9, 2],
];

export const SITE_STYLES = {
  ruins: { letter: 'R', color: '#d9c38c' },
  nest: { letter: 'N', color: '#ff6b81' },
  wreck: { letter: 'W', color: '#c3cfdf' },
  position: { letter: 'S', color: '#7ddc6f' },
  spot: { letter: '+', color: '#7389ac' },
  boss: { letter: '!', color: '#ff4040' },
};
export const SYMBOL_RADIUS = 11;

function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function paintTerrain(world, left, top, w, h, s) {
  const canvas = newCanvas(w * s, h * s);
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const type = TERRAIN_TYPES[world.terrain[(top + y) * world.w + left + x]];
      drawTerrain(ctx, type, x * s, y * s, s, left + x + top + y);
    }
  }
  return canvas;
}

const segmentCache = new WeakMap();

/** Ein Bild je Segment mit 4 px je Kachel. Karte (weit) und Ring-Tab teilen sich diese. */
export function segmentImages(world) {
  let images = segmentCache.get(world);
  if (!images) {
    images = world.segmentIds.map((_, i) =>
      paintTerrain(world, 0, i * SEGMENT.h, SEGMENT.w, SEGMENT.h, FAR_PIXELS),
    );
    segmentCache.set(world, images);
  }
  return images;
}

const chunkCache = new WeakMap();

function chunk(world, cx, cy) {
  let chunks = chunkCache.get(world);
  if (!chunks) chunkCache.set(world, (chunks = new Map()));
  const key = cy * 64 + cx;
  let canvas = chunks.get(key);
  if (canvas) chunks.delete(key);
  else {
    const left = cx * CHUNK;
    const top = cy * CHUNK;
    canvas = paintTerrain(world, left, top, Math.min(CHUNK, world.w - left), Math.min(CHUNK, world.h - top), CHUNK_TILE);
  }
  // Zuletzt benutzte stehen hinten, die ältesten fliegen raus.
  chunks.set(key, canvas);
  if (chunks.size > MAX_CHUNKS) chunks.delete(chunks.keys().next().value);
  return canvas;
}

/** Gelände als Blöcke oder Segmentbilder, in y endlos wiederholt. */
function drawGround(ctx, world, camera, view, snap) {
  const { tile } = camera;
  const far = tile < FAR_TILE;
  const blockH = far ? SEGMENT.h : CHUNK;
  const left = view.width / 2 - camera.x * tile;
  const topWorld = camera.y - view.height / 2 / tile;
  const bottomWorld = camera.y + view.height / 2 / tile;
  const screenY = (y) => snap(view.height / 2 + (y - camera.y) * tile);
  const screenX = (x) => snap(left + x * tile);

  for (let y = Math.floor(topWorld); y < bottomWorld; ) {
    const wrapped = wrapY(world, y);
    const block = Math.floor(wrapped / blockH);
    const start = y - (wrapped - block * blockH);
    const rows = Math.min(blockH, world.h - block * blockH);
    const y0 = screenY(start);
    const height = screenY(start + rows) - y0;
    if (far) {
      ctx.drawImage(segmentImages(world)[block], screenX(0), y0, screenX(world.w) - screenX(0), height);
    } else {
      for (let cx = 0; cx * CHUNK < world.w; cx++) {
        const x0 = screenX(cx * CHUNK);
        const x1 = screenX(Math.min(world.w, (cx + 1) * CHUNK));
        if (x1 < 0 || x0 > view.width) continue;
        ctx.drawImage(chunk(world, cx, block), x0, y0, x1 - x0, height);
      }
    }
    y = start + rows;
  }

  // Rand des Rings
  ctx.fillStyle = ACCENT;
  ctx.fillRect(screenX(0) - 3, 0, 3, view.height);
  ctx.fillRect(screenX(world.w), 0, 3, view.height);
}

function drawStars(ctx, view) {
  ctx.fillStyle = SPACE;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#8fa3bd';
  for (let i = 0; i < 90; i++) ctx.fillRect((i * 733) % view.width, (i * 397) % view.height, 1, 1);
}

/** Linke obere Ecke eines Baufelds am Bildschirm, oder null, wenn es außerhalb liegt. */
function plotOnScreen(camera, view, world, origin, size) {
  const { tile } = camera;
  const centre = worldToScreen(camera, view, world, origin.x + size.w / 2, origin.y + size.h / 2);
  const width = size.w * tile;
  const height = size.h * tile;
  const x = centre.x - width / 2;
  const y = centre.y - height / 2;
  if (x > view.width || y > view.height || x + width < 0 || y + height < 0) return null;
  return { x, y, width, height };
}

function drawName(ctx, text, rect, color) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = SPACE;
  ctx.strokeText(text, rect.x + rect.width / 2, rect.y - 2);
  ctx.fillStyle = color;
  ctx.fillText(text, rect.x + rect.width / 2, rect.y - 2);
}

function frame(ctx, rect, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
}

function drawOwnBase(ctx, camera, view, world, base, origin, { selected, now, accent = ACCENT }) {
  const rect = plotOnScreen(camera, view, world, origin, base);
  if (!rect) return;
  const { tile } = camera;
  ctx.save();
  ctx.translate(rect.x, rect.y);
  for (let y = 0; y < base.h; y++) {
    for (let x = 0; x < base.w; x++) {
      drawTerrain(ctx, base.tiles[y * base.w + x].t, x * tile, y * tile, tile, origin.x + x + origin.y + y);
    }
  }
  for (const building of base.buildings) {
    if (tile >= 12) drawBuilding(ctx, building, tile, now, accent);
    else {
      const { w, h } = BUILDINGS[building.type];
      ctx.fillStyle = accent;
      ctx.fillRect(building.x * tile, building.y * tile, w * tile - 1, h * tile - 1);
    }
  }
  if (selected) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(selected.x * tile + 1, selected.y * tile + 1, tile - 2, tile - 2);
  }
  ctx.restore();
  if (tile < 12) {
    ctx.fillStyle = `${accent}22`;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  frame(ctx, rect, accent);
  drawName(ctx, 'Deine Basis', rect, accent);
}

function drawAiBase(ctx, camera, view, world, origin, size, color) {
  const rect = plotOnScreen(camera, view, world, origin, size);
  if (!rect) return;
  const { tile } = camera;
  ctx.fillStyle = `${color}2e`;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.fillStyle = color;
  for (const [x, y, s] of AI_BLOCKS) {
    ctx.fillRect(rect.x + x * tile, rect.y + y * tile, s * tile - 1, s * tile - 1);
  }
  frame(ctx, rect, color);
  drawName(ctx, 'KI-Basis', rect, color);
}

export function drawSymbol(ctx, x, y, { letter, color }, radius = SYMBOL_RADIUS) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = SPACE;
  ctx.stroke();
  ctx.fillStyle = SPACE;
  ctx.font = `bold ${Math.round(radius * 1.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x, y + 0.5);
}

/**
 * Zeichnet den sichtbaren Ausschnitt. ctx rechnet in CSS-Pixeln (ratio steckt im Transform).
 * homes: [{ origin, own }] für alle Heimatplätze.
 */
export function drawWorld(ctx, { world, camera, view, ratio, base, homes, selected, now, accent }) {
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  drawStars(ctx, view);
  drawGround(ctx, world, camera, view, snap);
  homes.forEach(({ origin, own }, i) => {
    if (!own) drawAiBase(ctx, camera, view, world, origin, base, AI_COLORS[i % AI_COLORS.length]);
  });
  drawOwnBase(ctx, camera, view, world, base, homes.find((h) => h.own).origin, { selected, now, accent });
  for (const site of world.sites) {
    const at = worldToScreen(camera, view, world, site.x + 1, site.y + 1);
    if (at.x < -20 || at.y < -20 || at.x > view.width + 20 || at.y > view.height + 20) continue;
    drawSymbol(ctx, at.x, at.y, SITE_STYLES[site.kind]);
  }
}
