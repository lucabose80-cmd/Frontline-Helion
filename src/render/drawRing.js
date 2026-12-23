import { allSectors, sectorOf, sectorRect } from '../game/explore.js';
import { SEGMENT, wrapY } from '../game/ring.js';
import { DARK, drawSymbol, segmentImages } from './drawWorld.js';

// Der ganze Ring von oben: y läuft als Winkel um die Mitte, x = 0 liegt innen.
const STRIP = 2; // Kacheln je Streifen

/** Maße des Rings in einem quadratischen Ausschnitt; focusY (die eigene Basis) liegt unten. */
export function ringGeometry(view, world, focusY) {
  const centre = { x: view.width / 2, y: view.height / 2 };
  const outer = Math.min(view.width, view.height) / 2 - 10;
  return { centre, outer, inner: outer * 0.62, offset: Math.PI / 2 - (focusY / world.h) * Math.PI * 2 };
}

export function ringPoint(geometry, world, x, y) {
  const { centre, inner, outer, offset } = geometry;
  const angle = offset + (y / world.h) * Math.PI * 2;
  const radius = inner + (x / world.w) * (outer - inner);
  return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
}

/** Weltstelle unter einem Punkt, oder null abseits des Rings. */
export function ringPick(geometry, world, px, py) {
  const { centre, inner, outer, offset } = geometry;
  const radius = Math.hypot(px - centre.x, py - centre.y);
  if (radius < inner - 12 || radius > outer + 12) return null;
  const angle = Math.atan2(py - centre.y, px - centre.x) - offset;
  const x = Math.min(world.w, Math.max(0, ((radius - inner) / (outer - inner)) * world.w));
  return { x, y: wrapY(world, (angle / (Math.PI * 2)) * world.h) };
}

export function drawRing(ctx, { world, homes, base, view, geometry, explored }) {
  const { centre, inner, outer, offset } = geometry;
  ctx.fillStyle = '#04060b';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#8fa3bd';
  for (let i = 0; i < 90; i++) ctx.fillRect((i * 733) % view.width, (i * 397) % view.height, 1, 1);

  // Der schwebende Kern Helion
  const glow = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, inner * 0.7);
  glow.addColorStop(0, '#ffd27a');
  glow.addColorStop(0.3, '#ff9a3caa');
  glow.addColorStop(1, '#ff9a3c00');
  ctx.fillStyle = glow;
  ctx.fillRect(centre.x - inner, centre.y - inner, inner * 2, inner * 2);
  const core = inner * 0.2;
  ctx.fillStyle = '#fff0bd';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(centre.x + core * Math.cos(a), centre.y + core * Math.sin(a));
  }
  ctx.fill();
  ctx.strokeStyle = '#ffe45c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, core * 2, core * 0.7, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Segmentbilder in schmale Streifen schneiden und um die Mitte drehen.
  const images = segmentImages(world);
  const arc = (STRIP / world.h) * Math.PI * 2;
  const width = arc * outer + 1;
  const pixels = images[0].height / SEGMENT.h;
  ctx.imageSmoothingEnabled = true;
  for (let y = 0; y < world.h; y += STRIP) {
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.rotate(offset + (y / world.h) * Math.PI * 2 + arc / 2);
    ctx.drawImage(
      images[Math.floor(y / SEGMENT.h)],
      0,
      (y % SEGMENT.h) * pixels,
      images[0].width,
      STRIP * pixels,
      inner,
      -width / 2,
      outer - inner,
      width,
    );
    ctx.restore();
  }
  // Unerforschtes bleibt dunkel.
  const known = new Set(explored);
  ctx.fillStyle = DARK;
  for (const id of allSectors(world)) {
    if (known.has(id)) continue;
    const { x, y, w, h } = sectorRect(world, id);
    const angle = (row) => offset + (row / world.h) * Math.PI * 2;
    const radius = (column) => inner + (column / world.w) * (outer - inner);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius(x + w), angle(y), angle(y + h) + 0.004);
    ctx.arc(centre.x, centre.y, radius(x), angle(y + h) + 0.004, angle(y), true);
    ctx.fill();
  }

  ctx.strokeStyle = '#4fe3ff';
  for (const radius of [inner, outer]) {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const site of world.sites) {
    if (site.kind !== 'boss' || !known.has(sectorOf(world, site.x, site.y))) continue;
    const p = ringPoint(geometry, world, site.x + 1, site.y + 1);
    drawSymbol(ctx, p.x, p.y, { letter: '!', color: '#ff4040' }, 6);
  }
  for (const { origin, own, color, sector } of homes) {
    if (!known.has(sector)) continue;
    const p = ringPoint(geometry, world, origin.x + base.w / 2, origin.y + base.h / 2);
    drawSymbol(ctx, p.x, p.y, own ? { letter: 'K', color: '#4fe3ff' } : { letter: '', color }, own ? 10 : 6);
  }
}
