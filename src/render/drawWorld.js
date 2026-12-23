import { aiBaseAt } from '../game/ai.js';
import { neighbourSectors, sectorOf, sectorRect } from '../game/explore.js';
import { formatCountdown } from '../components/format.js';
import { BUILDINGS } from '../game/buildings.js';
import { deltaY, SECTOR, SEGMENT, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { worldToScreen } from './camera.js';
import { drawBuilding, drawGhost, drawMergeFrame, drawTerrain, selectionRect } from './drawBase.js';

const CHUNK = 16; // Kacheln je Block
const CHUNK_TILE = 16; // Pixel je Kachel im Block
const MAX_CHUNKS = 80;
/** Unter dieser Kachelgröße reichen die Segmentbilder. */
const FAR_TILE = 9;
const FAR_PIXELS = 4;
const SPACE = '#04060b';
export const DARK = '#070a11';
const ACCENT = '#4fe3ff';
export const AI_COLORS = ['#ff7a59', '#b18cff', '#7ddc6f', '#ffd34d'];
export const SITE_STYLES = {
  ruins: { letter: 'R', color: '#d9c38c' },
  nest: { letter: 'N', color: '#ff6b81' },
  wreck: { letter: 'W', color: '#c3cfdf' },
  position: { letter: 'S', color: '#7ddc6f' },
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

/** Linienzug in Weltkacheln (y fortlaufend) am Bildschirm. */
function drawLine(ctx, camera, view, world, points, color) {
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
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#04060baa';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = SPACE;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/**
 * Deckt unerforschte Sektoren zu. Angrenzende bekommen einen schwachen Rand und eine Beschriftung.
 * fading: Map Sektor → Deckkraft für gerade aufgedeckte.
 */
function drawDark(ctx, world, camera, view, snap, explored, fading) {
  const { tile } = camera;
  const next = new Set(explored.flatMap((id) => neighbourSectors(world, id)).filter((id) => !explored.includes(id)));
  const top = Math.floor((camera.y - view.height / 2 / tile) / SECTOR.h) * SECTOR.h;
  const bottom = camera.y + view.height / 2 / tile;
  const screenX = (x) => snap(view.width / 2 + (x - camera.x) * tile);
  const screenY = (y) => snap(view.height / 2 + (y - camera.y) * tile);
  for (let y = top; y < bottom; y += SECTOR.h) {
    for (let x = 0; x < world.w; x += SECTOR.w) {
      const id = sectorOf(world, x, y);
      const dark = !explored.includes(id);
      const alpha = dark ? 1 : fading?.get(id);
      if (!alpha) continue;
      const [x0, y0] = [screenX(x), screenY(y)];
      const [width, height] = [screenX(x + SECTOR.w) - x0, screenY(y + SECTOR.h) - y0];
      ctx.globalAlpha = alpha;
      ctx.fillStyle = DARK;
      ctx.fillRect(x0, y0, width, height);
      ctx.globalAlpha = 1;
      if (!next.has(id)) continue;
      ctx.strokeStyle = `${ACCENT}55`;
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 3, y0 + 3, width - 6, height - 6);
      // Die Beschriftung bleibt im sichtbaren Teil des Sektors.
      const [left, right] = [Math.max(0, x0), Math.min(view.width, x0 + width)];
      const [up, down] = [Math.max(0, y0), Math.min(view.height, y0 + height)];
      if (right - left < 90 || down - up < 24) continue;
      label(ctx, 'Unerforscht', (left + right) / 2, (up + down) / 2, '#8fa3bd');
    }
  }
}

/** Die Sonde fliegt als Punkt von der Basis zur Mitte ihres Sektors. */
function drawProbe(ctx, camera, view, world, probe, from, now) {
  const rect = sectorRect(world, probe.sector);
  const to = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  const share = Math.min(1, Math.max(0, (now - probe.start) / (probe.end - probe.start)));
  const x = from.x + (to.x - from.x) * share;
  const y = from.y + deltaY(world, from.y, to.y) * share;
  const at = worldToScreen(camera, view, world, x, y);
  ctx.fillStyle = `${ACCENT}55`;
  ctx.beginPath();
  ctx.arc(at.x, at.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8fbff';
  ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
  label(ctx, `Sonde ${formatCountdown((probe.end - now) / 1000)}`, at.x, at.y + 18, '#e8fbff');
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
export function drawWorld(ctx, { world, camera, view, ratio, base, homes, selected, stalled, ghost, now, extras, accent = ACCENT, explored, fading, probe, lines = [] }) {
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  drawStars(ctx, view);
  drawGround(ctx, world, camera, view, snap);
  drawDark(ctx, world, camera, view, snap, explored, fading);
  for (const home of homes) {
    if (!explored.includes(home.sector)) continue;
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
  for (const { points, color } of lines) drawLine(ctx, camera, view, world, points, color);
  const visible = (x, y) => {
    const at = worldToScreen(camera, view, world, x, y);
    return at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40 ? null : at;
  };
  for (const site of world.sites) {
    // Baupunkte aus 0.6.0 werden nicht mehr gezeigt.
    if (!SITE_STYLES[site.kind] || !explored.includes(sectorOf(world, site.x, site.y))) continue;
    const at = visible(site.x + 1, site.y + 1);
    if (at) drawSymbol(ctx, at.x, at.y, SITE_STYLES[site.kind]);
  }
  const own = homes.find((h) => h.own);
  if (probe && own) {
    drawProbe(ctx, camera, view, world, probe, { x: own.origin.x + base.w / 2, y: own.origin.y + base.h / 2 }, now);
  }
}
