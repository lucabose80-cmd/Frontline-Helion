import { BUILDINGS } from '../game/buildings.js';
import { buildingAt } from '../game/build.js';
import { buildingStage } from './stages.js';
import { decay } from './decay.js';
import { fine, isPlainBuildings } from './fine.js';
import { drawShadow, pierImage } from './foundation.js';
import { buildShare, drawScaffold } from './scaffold.js';
import { canAim, socketSprite } from './aimedArt.js';
import { ART_TILE, buildingSprite, chargeCore, lookOf } from './buildingArt.js';

// Platzhalter-Grafik bis Etappe 3: farbige Kacheln, Gebäude aus buildingArt.js.

const GROUND = ['#172133', '#192437'];
const ACCENT = '#4fe3ff';
const LIGHT = '#e8fbff';

/** checker ist die Summe der ganzzahligen Kachelkoordinaten, für das Schachbrett. */
export function drawTerrain(ctx, type, x, y, s, checker) {
  ctx.fillStyle = GROUND[checker & 1];
  ctx.fillRect(x, y, s, s);
  const rect = (color, rx, ry, rw, rh) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + Math.round(rx * s), y + Math.round(ry * s), Math.ceil(rw * s), Math.ceil(rh * s));
  };
  if (type === 'rock') {
    rect('#4a5266', 0.08, 0.2, 0.84, 0.72);
    rect('#6b748a', 0.2, 0.1, 0.5, 0.3);
  } else if (type === 'water') {
    rect('#1d5f8c', 0, 0, 1, 1);
    rect('#5fb8e8', 0.15, 0.3, 0.4, 0.08);
    rect('#5fb8e8', 0.45, 0.66, 0.4, 0.08);
  } else if (type === 'crystal') {
    for (const [cx, cy, r] of [
      [0.36, 0.56, 0.28],
      [0.68, 0.38, 0.2],
    ]) {
      ctx.fillStyle = '#c58bff';
      ctx.beginPath();
      ctx.moveTo(x + cx * s, y + (cy - r) * s);
      ctx.lineTo(x + (cx + r * 0.7) * s, y + cy * s);
      ctx.lineTo(x + cx * s, y + (cy + r) * s);
      ctx.lineTo(x + (cx - r * 0.7) * s, y + cy * s);
      ctx.fill();
    }
  } else if (type === 'ruin') {
    rect('#8a7a5c', 0.12, 0.3, 0.18, 0.6);
    rect('#8a7a5c', 0.42, 0.55, 0.22, 0.35);
    rect('#8a7a5c', 0.72, 0.18, 0.16, 0.72);
  }
}

/** Kacheln der Auswahl: das ganze Gebäude unter der Kachel, sonst nur sie selbst. */
export function selectionRect(base, tile) {
  const hit = buildingAt(base, tile.x, tile.y);
  if (!hit) return { x: tile.x, y: tile.y, w: 1, h: 1 };
  const { w, h } = BUILDINGS[hit.type];
  return { x: hit.x, y: hit.y, w, h };
}

/** Warnzeichen für ein Gebäude, dem etwas fehlt. */
function drawWarning(ctx, x, y, s) {
  const size = Math.max(9, s * 0.42);
  ctx.fillStyle = '#ffe45c';
  ctx.beginPath();
  ctx.moveTo(x + size / 2, y);
  ctx.lineTo(x + size, y + size);
  ctx.lineTo(x, y + size);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.font = `bold ${Math.round(size * 0.75)}px system-ui, sans-serif`;
  ctx.fillText('!', x + size / 2, y + size + 1);
}

const QUEUED = '#ffb454';
const COOL = '#8fd0ff';

/** Heller Rahmen um ein Gebäude: gekühlter Partner. */
function drawGlow(ctx, x, y, w, h, color) {
  ctx.fillStyle = `${color}33`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

const MERGE = '#ffe45c';

/** Rahmen um Teile, die verschmelzen können: leuchtend, wenn es geht, gestrichelt, wenn die Stufen nicht passen. */
export function drawMergeFrame(ctx, { type, x, y, ready }, s) {
  const { w, h } = BUILDINGS[type];
  const rect = [x * s + 1.5, y * s + 1.5, w * s - 3, h * s - 3];
  if (ready) {
    // Weicher Schein hinter der klaren Linie.
    ctx.strokeStyle = `${MERGE}55`;
    ctx.lineWidth = 7;
    ctx.strokeRect(...rect);
  }
  ctx.strokeStyle = ready ? MERGE : '#ffffffcc';
  ctx.lineWidth = 2;
  ctx.setLineDash(ready ? [] : [5, 4]);
  ctx.strokeRect(...rect);
  ctx.setLineDash([]);
  // Kleines Symbol oben in der Mitte: zwei Pfeile, die zusammenlaufen.
  const r = Math.max(6, s * 0.24);
  const cx = x * s + (w * s) / 2;
  const cy = y * s + 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = ready ? MERGE : '#c3cfdf';
  ctx.fill();
  ctx.fillStyle = '#000';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * r * 0.1, cy);
    ctx.lineTo(cx + side * r * 0.75, cy - r * 0.55);
    ctx.lineTo(cx + side * r * 0.75, cy + r * 0.55);
    ctx.fill();
  }
}

/** Platz in der Warteschlange als Nummer oben rechts. */
function drawQueueNumber(ctx, number, x, y, s) {
  const r = Math.max(6, s * 0.2);
  ctx.beginPath();
  ctx.arc(x - r, y + r, r, 0, Math.PI * 2);
  ctx.fillStyle = QUEUED;
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.font = `bold ${Math.round(r * 1.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), x - r, y + r + 0.5);
}

/** Umriss beim Platzieren: passende Kacheln hell, unpassende mit Kreuz. */
export function drawGhost(ctx, { type, x, y, cells }, s, accent = ACCENT) {
  for (const cell of cells) {
    const cx = cell.x * s;
    const cy = cell.y * s;
    ctx.fillStyle = cell.ok ? '#e8fbff66' : '#ff404066';
    ctx.fillRect(cx + 1, cy + 1, s - 2, s - 2);
    if (cell.ok) continue;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + 4);
    ctx.lineTo(cx + s - 4, cy + s - 4);
    ctx.moveTo(cx + s - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + s - 4);
    ctx.stroke();
  }
  const def = BUILDINGS[type];
  ctx.globalAlpha = 0.6;
  const ghost = fine(buildingSprite(type, accent));
  ctx.drawImage(ghost, ...spotOf(ghost, def, s, x * s, y * s));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x * s + 1, y * s + 1, def.w * s - 2, def.h * s - 2);
  ctx.setLineDash([]);
}

/** Schatten und Stege aller Gebäude eines Orts, vor den Gebäuden selbst. */
export function drawFoundations(ctx, buildings, s, look) {
  if (isPlainBuildings()) return;
  const spots = buildings.map((b) => ({ x: b.x, y: b.y, ...BUILDINGS[b.type] }));
  // Was nur im Wasser stehen kann, steht auf Pfählen.
  const wet = ({ terrain }) => terrain?.every((type) => type === 'water');
  for (const spot of spots) {
    const { x, y, w, h } = spot;
    if (wet(spot)) ctx.drawImage(pierImage(look), x * s, y * s, w * s, h * s);
    else drawShadow(ctx, spot, s);
  }
}

/**
 * [x, y, Breite, Höhe] eines Gebäudebilds auf der Karte. Hohe Türme ragen um image.up (32 je Kachel) oben
 * über ihre Kacheln hinaus.
 */
function spotOf(image, def, s, left, top) {
  const over = ((image.up ?? 0) / 32) * s;
  return [left, top - over, def.w * s, def.h * s + over];
}

/** Von unten her den schon fertigen Teil eines Bildes. */
function drawRising(ctx, image, left, top, def, s, progress) {
  const rows = Math.round(image.height * progress);
  if (!rows) return;
  const from = image.height - rows;
  const [x, y, width, height] = spotOf(image, def, s, left, top);
  const scale = height / image.height;
  ctx.drawImage(image, 0, from, image.width, rows, x, y + from * scale, width, rows * scale);
}

/** Farben der Ladung im Gebäudebild je Fraktion: [Zelle, Glanz]. */
const CHARGE_COLORS = { aurora: ['#4fe3ff', '#e8fbff'], ferron: ['#ff7a3c', '#ffe9a0'], vanta: ['#9a5fe0', '#e3ceff'], kael: ['#ffb454', '#fff6b0'] };

/** Stufe auf dunklem Schild unten rechts, auch über dem Gerüst lesbar. */
export function drawLevel(ctx, building, left, top, s) {
  const def = BUILDINGS[building.type];
  const right = left + def.w * s - s / 8;
  const bottom = top + def.h * s - 1;
  const size = Math.max(8, Math.round(s * 0.3));
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  const text = String(building.lvl);
  const width = Math.ceil(ctx.measureText(text).width) + 3;
  ctx.fillStyle = '#0a0e17d9';
  ctx.fillRect(right - width, bottom - size - 1, width, size + 1);
  ctx.fillStyle = LIGHT;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(text, right - 2, bottom + 1);
}

/**
 * extras nur für die eigene Basis: queue (ids), charge (0 bis 1), cooled (ids zum Hervorheben),
 * merges (Rahmen zum Verschmelzen, zeichnet drawWorld). worn(building): Schaden und Versorgung, auch im
 * Außenposten. aimed: Drehbare Türme nur als Sockel, den Kopf zeichnet effects/aim.js.
 */
export function drawBuilding(ctx, building, s, now, accent = ACCENT, warn = false, extras = {}) {
  const def = BUILDINGS[building.type];
  // Links und rechts je 2 Grafik-Pixel frei: Gasse für die Figuren.
  const inset = s / 8;
  const x = building.x * s + inset;
  const y = building.y * s + 1;
  const w = def.w * s - 2 * inset;
  const h = def.h * s - 2;
  const unfinished = building.lvl === 0;
  const progress = buildShare(building, now);
  const image = fine(decay(buildingSprite(building.type, accent, buildingStage(building.type, building.lvl)), extras.worn?.(building)));
  const left = building.x * s;
  const top = building.y * s;
  const scaffold = () => building.buildEnd !== null && drawScaffold(ctx, lookOf(accent) ?? 'aurora', { ...building, w: def.w, h: def.h }, s);
  if (unfinished) {
    // Ein Neubau wächst von unten nach oben, beim Ausbau bleibt das Gebäude stehen.
    // Was noch fehlt, schimmert als Umriss durch.
    ctx.globalAlpha = 0.25;
    ctx.drawImage(image, ...spotOf(image, def, s, left, top));
    ctx.globalAlpha = 1;
    drawRising(ctx, image, left, top, def, s, progress);
    scaffold();
  } else {
    if (building.merging) {
      // Die Teile stehen noch, das neue Gebäude wächst von unten darüber.
      for (const part of building.parts) {
        const size = BUILDINGS[part.type];
        const sprite = fine(buildingSprite(part.type, accent, buildingStage(part.type, building.lvl)));
        ctx.drawImage(sprite, left + part.dx * s, top + part.dy * s, size.w * s, size.h * s);
      }
      drawRising(ctx, image, left, top, def, s, progress);
      // Leuchtende Kante dort, wo gerade gebaut wird.
      ctx.fillStyle = MERGE;
      ctx.fillRect(x, top + def.h * s * (1 - progress) - 1, w, 2);
    } else if (extras.aimed && canAim(building.type)) {
      // Der Kopf dreht sich und liegt deshalb bei allem, was sich bewegt (effects/aim.js).
      const socket = socketSprite(building.type, lookOf(accent), buildingStage(building.type, building.lvl));
      ctx.drawImage(fine(decay(socket, extras.worn?.(building))), ...spotOf(socket, def, s, left, top));
    } else ctx.drawImage(image, ...spotOf(image, def, s, left, top));
    scaffold();
    drawLevel(ctx, building, left, top, s);
  }

  // Ist die Spule schwer beschädigt, bleibt ihre Anzeige dunkel.
  const core = extras.worn?.(building).stage !== 3 && chargeCore(building.type, lookOf(accent));
  if (core && !unfinished && extras.charge > 0) {
    const px = s / ART_TILE;
    const rows = Math.max(1, Math.round(core.h * Math.min(1, extras.charge)));
    // Einzelne Zellen statt eines durchgehenden Strichs, in der Farbe der Fraktion.
    const [color, bright] = CHARGE_COLORS[lookOf(accent) ?? 'aurora'];
    for (let row = 0; row < rows; row++) {
      if (row % 4 === 3) continue;
      const y = top + (core.y + core.h - 1 - row) * px;
      ctx.fillStyle = extras.charge >= 1 && row % 4 === 1 ? bright : color;
      ctx.fillRect(left + core.x * px, y, core.w * px, px);
      ctx.fillStyle = bright;
      ctx.fillRect(left + (core.x + 1) * px, y, px, px);
    }
  }
  if (extras.cooled?.includes(building.id)) drawGlow(ctx, x, y, w, h, COOL);

  if (warn) drawWarning(ctx, x + 2, y + 2, s);
  const place = extras.queue?.indexOf(building.id) ?? -1;
  if (place >= 0) drawQueueNumber(ctx, place + 1, x + w, y, s);

  if (building.buildEnd !== null) {
    ctx.fillStyle = '#000a';
    ctx.fillRect(x + 3, y + 3, w - 6, 4);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(x + 3, y + 3, (w - 6) * progress, 4);
  }
}

/**
 * Dasselbe Gebäude weit herausgezoomt: nur das Bild, ohne Zahl und Zeichen. Gelb umrandet, wo gebaut
 * wird. Ist ein Grafik-Pixel kleiner als ein Gerätepixel, wird geglättet, sonst fielen Pixel weg.
 */
export function drawFarBuilding(ctx, building, tile, accent, worn) {
  const { w, h } = BUILDINGS[building.type];
  const rect = [building.x * tile, building.y * tile, w * tile, h * tile];
  const image = decay(buildingSprite(building.type, accent, buildingStage(building.type, building.lvl)), worn?.(building));
  const spot = spotOf(image, BUILDINGS[building.type], tile, rect[0], rect[1]);
  ctx.imageSmoothingEnabled = tile * (ctx.getTransform().a || 1) < image.width / w;
  if (building.lvl === 0) ctx.globalAlpha = 0.5;
  ctx.drawImage(image, ...spot);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  if (building.buildEnd === null) return;
  ctx.strokeStyle = '#ffe45c';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect[0] + 0.5, rect[1] + 0.5, rect[2] - 1, rect[3] - 1);
}
