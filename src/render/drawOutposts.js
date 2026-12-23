import { OUTPOST_SIZE } from '../game/balance.js';
import { outpostRect } from '../game/outposts.js';
import { worldToScreen } from './camera.js';

// Was nur zu Außenposten gehört: Bodenplatten, Baustelle und der Umriss beim Gründen.

const LINE = '#0a0e17';

/** Linke obere Ecke am Bildschirm, oder null abseits. */
function corner(camera, view, world, x, y) {
  const size = OUTPOST_SIZE * camera.tile;
  const centre = worldToScreen(camera, view, world, x + OUTPOST_SIZE / 2, y + OUTPOST_SIZE / 2);
  const at = { x: centre.x - size / 2, y: centre.y - size / 2, size };
  return at.x > view.width || at.y > view.height || at.x + size < 0 || at.y + size < 0 ? null : at;
}

/** Befestigte Platte unter dem Außenposten, damit er sich vom Gelände abhebt. */
export function drawFloor(ctx, place, s) {
  const unit = s / 16;
  for (let y = 0; y < place.h; y++) {
    for (let x = 0; x < place.w; x++) {
      if (place.tiles[y * place.w + x].t !== 'ground') continue;
      ctx.fillStyle = (x + y) % 2 ? '#2b3447' : '#303a4f';
      ctx.fillRect(x * s, y * s, s, s);
      ctx.fillStyle = '#1b2233';
      ctx.fillRect(x * s, y * s, s, Math.max(1, unit));
      ctx.fillStyle = '#55637d';
      ctx.fillRect(x * s + 2 * unit, y * s + 2 * unit, Math.max(1, unit), Math.max(1, unit));
    }
  }
}

/** Baustellen beim Gründen und der Umriss ghost: { x, y, ok }. */
export function drawFoundings(ctx, { state, world, camera, view, now, ghost }) {
  for (const work of state.works) {
    if (work.kind !== 'found') continue;
    const at = corner(camera, view, world, work.x, work.y);
    if (!at) continue;
    const share = Math.min(1, Math.max(0, (now - work.start) / (work.buildEnd - work.start)));
    ctx.fillStyle = '#4fe3ff22';
    ctx.fillRect(at.x, at.y, at.size, at.size);
    ctx.strokeStyle = '#4fe3ff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(at.x, at.y, at.size, at.size);
    ctx.setLineDash([]);
    ctx.fillStyle = LINE;
    ctx.fillRect(at.x + 4, at.y + at.size - 10, at.size - 8, 6);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(at.x + 5, at.y + at.size - 9, (at.size - 10) * share, 4);
  }
  if (!ghost) return;
  const at = corner(camera, view, world, outpostRect(ghost).x, ghost.y);
  if (!at) return;
  ctx.fillStyle = ghost.ok ? '#e8fbff44' : '#ff404044';
  ctx.fillRect(at.x, at.y, at.size, at.size);
  ctx.strokeStyle = ghost.ok ? '#ffffff' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(at.x, at.y, at.size, at.size);
  ctx.setLineDash([]);
}
