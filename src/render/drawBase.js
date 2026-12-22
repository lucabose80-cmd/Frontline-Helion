import { BUILD_SECONDS, BUILDINGS } from '../game/buildings.js';

// Platzhalter-Grafik bis Etappe 3: farbige Kacheln, Gebäude als Rechteck mit Buchstabe.

const GROUND = ['#172133', '#192437'];
const ACCENT = '#4fe3ff';

function drawTerrain(ctx, type, x, y, s) {
  ctx.fillStyle = GROUND[(x / s + y / s) % 2];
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

function drawBuilding(ctx, building, s, now) {
  const def = BUILDINGS[building.type];
  const x = building.x * s;
  const y = building.y * s;
  const w = def.w * s;
  const h = def.h * s;
  const unfinished = building.lvl === 0;

  ctx.fillStyle = unfinished ? '#0d2a36' : '#12485c';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.setLineDash(unfinished ? [4, 3] : []);
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.setLineDash([]);

  ctx.fillStyle = '#e8fbff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(Math.min(w, h) * 0.5)}px system-ui, sans-serif`;
  ctx.fillText(def.letter, x + w / 2, y + h / 2);

  if (!unfinished) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = `${Math.max(8, Math.round(s * 0.32))}px system-ui, sans-serif`;
    ctx.fillText(String(building.lvl), x + w - 4, y + h - 3);
  }

  if (building.buildEnd !== null) {
    const total = BUILD_SECONDS[building.lvl] * 1000;
    const progress = Math.min(1, Math.max(0, 1 - (building.buildEnd - now) / total));
    ctx.fillStyle = '#000a';
    ctx.fillRect(x + 4, y + 4, w - 8, 4);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(x + 4, y + 4, (w - 8) * progress, 4);
  }
}

/** Zeichnet die ganze Kolonie mit Kachelgröße s (in Canvas-Einheiten). */
export function drawBase(ctx, base, s, { selected, now }) {
  for (let y = 0; y < base.h; y++) {
    for (let x = 0; x < base.w; x++) drawTerrain(ctx, base.tiles[y * base.w + x].t, x * s, y * s, s);
  }
  for (const building of base.buildings) drawBuilding(ctx, building, s, now);
  if (selected) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(selected.x * s + 1, selected.y * s + 1, s - 2, s - 2);
  }
}
