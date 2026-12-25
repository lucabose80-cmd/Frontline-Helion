import { BUILDINGS } from '../game/buildings.js';
import { clearPlan, hiddenIds } from '../game/clearing.js';
import { perches } from '../game/build.js';

// Was man vom Räumen auf der Karte sieht: die Arbeit auf der Kachel, die Auswahl, Vantas Versteck und
// Kaels Sockel. Alles in Grafik-Pixeln (16 je Kachel), s: Kachelgröße.

const LINE = '#04060b';

const rect = (ctx, s, x, y) => (color, px, py, w, h) => {
  const u = s / 16;
  ctx.fillStyle = color;
  ctx.fillRect(x * s + px * u, y * s + py * u, w * u, h * u);
};

/** Eine Kachel in Arbeit: share 0 bis 1. from: was verschwindet (oder bei restore zurückkommt). */
function drawWork(ctx, s, x, y, from, restore, share) {
  const r = rect(ctx, s, x, y);
  const grown = restore ? 1 - share : share;
  if (from === 'water') {
    // Vom Ufer her füllt sich das Becken mit Erde.
    const edge = Math.round(grown * 8);
    for (const [px, py, w, h] of [[0, 0, 16, edge], [0, 16 - edge, 16, edge], [0, edge, edge, 16 - 2 * edge], [16 - edge, edge, edge, 16 - 2 * edge]]) {
      if (w > 0 && h > 0) r('#27324a', px, py, w, h);
    }
    if (edge > 0 && edge < 8) r('#8fc4cc', edge, edge, 16 - 2 * edge, 1);
  } else {
    // Die Brocken werden in drei Schritten kleiner.
    const step = Math.min(2, Math.floor(grown * 3));
    r('#1b1b2e99', 1, 1, 14, 14);
    for (const [px, py] of [[2, 9], [9, 3], [8, 10], [3, 3]].slice(0, 4 - step)) {
      const size = 5 - step;
      r(LINE, px - 1, py - 1, size + 2, size + 1);
      r('#59627a', px, py, size, size - 1);
      r('#7d879f', px, py, size - 1, 1);
    }
  }
  r(LINE, 1, 13, 14, 3);
  r('#ffe45c', 2, 14, Math.round(share * 12), 1);
}

/** Sockel unter einem Turm auf Fels, damit er sichtbar höher steht. */
function drawSocket(ctx, s, b) {
  const r = rect(ctx, s, b.x, b.y);
  r(LINE, 0, 5, 16, 11);
  r('#3b4358', 1, 8, 14, 7);
  r('#59627a', 1, 8, 6, 4);
  r('#2a3044', 9, 11, 6, 4);
  r('#8595ad', 1, 6, 14, 2);
  r('#a3adbb', 1, 6, 14, 1);
  r('#ff9a2e', 2, 7, 1, 1);
  r('#ff9a2e', 13, 7, 1, 1);
}

/** Versteck: dunkel eingelassen, mit violetten Winkeln an den Ecken. */
function drawHidden(ctx, s, b) {
  const { w, h } = BUILDINGS[b.type];
  const r = rect(ctx, s, b.x, b.y);
  const [W, H] = [w * 16, h * 16];
  r('#0d0a1a8c', 0, 0, W, H);
  for (const [px, py, dx, dy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    r('#b18cff', dx > 0 ? px : px - 5, dy > 0 ? py : py - 2, 5, 2);
    r('#b18cff', dx > 0 ? px : px - 2, dy > 0 ? py : py - 5, 2, 5);
  }
}

/** Was zum Räumen zu einem Ort gehört: { jobs, hidden, perch, preview }. */
export function terrainLook(state, placeId, selected, now) {
  const jobs = (state.clearing ?? []).filter((c) => c.place === placeId);
  const plan = selected ? clearPlan(state, selected.x, selected.y, placeId) : null;
  return { jobs, hidden: hiddenIds(state), perch: perches(state), preview: plan?.tiles ?? [], now };
}

/** Unter den Gebäuden: Arbeit auf den Kacheln und Sockel. */
export function drawBelow(ctx, place, s, { jobs, perch, now }) {
  for (const job of jobs) {
    job.tiles.forEach((part, n) => {
      const tile = place.tiles[part.i];
      // Bei der Kolonne wartet, was noch nicht dran ist.
      const active = job.together || n === 0;
      const share = active ? Math.min(1, Math.max(0, (now - job.start - job.march * 1000) / Math.max(1, job.buildEnd - job.start - job.march * 1000))) : 0;
      drawWork(ctx, s, part.i % place.w, Math.floor(part.i / place.w), job.restore ? tile.was : tile.t, job.restore, share);
    });
  }
  if (!perch) return;
  for (const b of place.buildings) {
    if (b.type !== 'plasma' && b.type !== 'turret') continue;
    const { w, h } = BUILDINGS[b.type];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) if (place.tiles[(b.y + dy) * place.w + b.x + dx].t === 'rock') drawSocket(ctx, s, { x: b.x + dx, y: b.y + dy });
    }
  }
}

/** Über den Gebäuden: Versteck und die Kacheln, die ein Tipp räumt. */
export function drawAbove(ctx, place, s, { hidden, preview }) {
  for (const b of place.buildings) if (hidden.has(b.id)) drawHidden(ctx, s, b);
  if (preview.length < 2) return;
  ctx.strokeStyle = '#ffe45c';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  for (const i of preview) ctx.strokeRect((i % place.w) * s + 2, Math.floor(i / place.w) * s + 2, s - 4, s - 4);
  ctx.setLineDash([]);
}
