import { aiBaseAt } from '../game/ai.js';
import { OUTPOST_SECONDS } from '../game/balance.js';
import { places } from '../game/outposts.js';
import { routePoints } from '../game/routes.js';
import { ICONS } from '../components/PixelIcon.jsx';
import { BUILDINGS } from '../game/buildings.js';
import { deltaY, SEGMENT, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { worldToScreen } from './camera.js';
import { drawBuilding, drawGhost, drawMergeFrame, drawTerrain, selectionRect } from './drawBase.js';

const CHUNK = 16; // Kacheln je Block
const CHUNK_TILE = 16; // Pixel je Kachel im Block
const MAX_CHUNKS = 80;
/** Unter dieser Kachelgröße reichen die Segmentbilder. */
const FAR_TILE = 9;
const FAR_PIXELS = 4;
const SPACE = '#04060b';
const ACCENT = '#4fe3ff';
export const AI_COLORS = ['#ff7a59', '#b18cff', '#7ddc6f', '#ffd34d'];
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

function drawPlot(ctx, camera, view, world, base, origin, { color, name, selected = null, stalled, ghost, now, extras }) {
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
    if (tile >= 12) drawBuilding(ctx, building, tile, now, color, stalled?.has(building.id), extras);
    else {
      const { w, h } = BUILDINGS[building.type];
      // Weit weg zeigt Gelb, wo gerade gebaut wird.
      ctx.fillStyle = building.buildEnd === null ? color : '#ffe45c';
      ctx.fillRect(building.x * tile, building.y * tile, w * tile - 1, h * tile - 1);
    }
  }
  if (ghost) drawGhost(ctx, ghost, tile, color);
  if (tile >= 12) for (const merge of extras?.merges ?? []) drawMergeFrame(ctx, merge, tile);
  if (selected) {
    const { x, y, w, h } = selectionRect(base, selected);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x * tile, y * tile, w * tile, h * tile);
  }
  ctx.restore();
  if (tile < 12) {
    ctx.fillStyle = `${color}22`;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  frame(ctx, rect, color);
  drawName(ctx, name, rect, color);
}

export const BARRIER_COLOR = '#ffb13c';

/** Halbe Kantenlänge eines Außenpostens am Bildschirm: wächst mit dem Zoom, nie unter 12 px. */
export const outpostRadius = (tile) => Math.max(12, tile);

/** Außenposten oder Sperre als Pixelbild im Kasten; im Bau gestrichelt mit Fortschrittsbalken. */
export function drawOutpost(ctx, x, y, outpost, radius, color, now) {
  const building = outpost.buildEnd !== null;
  const tint = outpost.kind === 'barrier' ? BARRIER_COLOR : color;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2;
  ctx.setLineDash(building ? [4, 3] : []);
  ctx.strokeRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.setLineDash([]);
  const pixel = (radius * 1.6) / 8;
  ctx.fillStyle = building ? `${tint}88` : tint;
  (ICONS[outpost.kind] ?? ICONS.outpost).forEach((row, py) => {
    for (let px = 0; px < 8; px++) {
      if (row[px] === '#') ctx.fillRect(x + (px - 4) * pixel, y + (py - 4) * pixel, pixel + 0.3, pixel + 0.3);
    }
  });
  if (building) {
    const done = Math.min(1, Math.max(0, 1 - (outpost.buildEnd - now) / (OUTPOST_SECONDS * 1000)));
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(x - radius, y + radius + 2, radius * 2 * done, 3);
  }
}

/** Freier Bauplatz in Reichweite: ein Ring mit Plus. */
function drawOpen(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#04060bcc';
  ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.fillRect(x - 4, y - 1, 8, 2);
  ctx.fillRect(x - 1, y - 4, 2, 8);
}

/** Linienzug in Weltkacheln (y fortlaufend) am Bildschirm. */
function drawLine(ctx, camera, view, world, points, color, dash) {
  if (points.length < 2) return;
  const { tile } = camera;
  let { x, y } = worldToScreen(camera, view, world, points[0].x, points[0].y);
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i < points.length; i++) {
    x += (points[i].x - points[i - 1].x) * tile;
    y += (points[i].y - points[i - 1].y) * tile;
    ctx.lineTo(x, y);
  }
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#04060baa';
  if (!dash) ctx.stroke();
  ctx.setLineDash(dash ?? []);
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Wege als Linienzüge: nodes (Knotenfolge), von der Kamera aus auf dem kürzesten Weg um den Ring. */
export function linePoints(world, { nodes, from, to }) {
  const points = routePoints(world, nodes);
  if (to) {
    const last = points.at(-1);
    points.push({ x: to.x, y: last.y + deltaY(world, last.y, to.y) });
  }
  if (from) points.unshift({ x: from.x, y: points[0].y + deltaY(world, points[0].y, from.y) });
  return points;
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
 * homes: [{ origin, own, color, ai }] für alle belegten Heimatplätze.
 */
export function drawWorld(ctx, { world, camera, view, ratio, base, homes, selected, stalled, ghost, now, extras, accent = ACCENT, outposts = [], open = [], lines = [], convoys = [] }) {
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  drawStars(ctx, view);
  drawGround(ctx, world, camera, view, snap);
  for (const home of homes) {
    drawPlot(
      ctx,
      camera,
      view,
      world,
      home.own ? base : aiBaseAt(home.ai, now).base,
      home.origin,
      home.own
        ? { color: accent, name: 'Deine Basis', selected, stalled, ghost, now, extras }
        : { color: home.color, name: 'KI-Basis', now },
    );
  }
  for (const { nodes, from, to, color, dash } of lines) {
    drawLine(ctx, camera, view, world, linePoints(world, { nodes, from, to }), color, dash);
  }
  const visible = (x, y) => {
    const at = worldToScreen(camera, view, world, x, y);
    return at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40 ? null : at;
  };
  const taken = new Set(outposts.map((o) => o.node));
  for (const site of world.sites) {
    const at = !taken.has(site.key) && visible(site.x + 1, site.y + 1);
    if (at) drawSymbol(ctx, at.x, at.y, SITE_STYLES[site.kind]);
  }
  for (const place of open) {
    const at = visible(place.x, place.y);
    if (at) drawOpen(ctx, at.x, at.y);
  }
  for (const convoy of convoys) {
    const at = visible(convoy.x, convoy.y);
    if (!at) continue;
    ctx.fillStyle = SPACE;
    ctx.fillRect(at.x - 5, at.y - 5, 10, 10);
    // Rot: fährt gerade durch eine Sperre, weil es keinen freien Weg gibt.
    ctx.fillStyle = convoy.forced ? '#ff4040' : '#ff9ad5';
    ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
  }
  for (const outpost of outposts) {
    const place = places(world).get(outpost.node);
    const at = place && visible(place.x, place.y);
    if (at) drawOutpost(ctx, at.x, at.y, outpost, outpostRadius(camera.tile), accent, now);
  }
}
