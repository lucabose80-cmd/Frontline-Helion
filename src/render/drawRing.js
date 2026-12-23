import { sectorOf, sectorRect } from '../game/explore.js';
import { formatCountdown } from '../components/format.js';
import { deltaY, SEGMENT, wrapY } from '../game/ring.js';
import { drawDrift, drawSymbol, segmentImages } from './drawWorld.js';
import { FOG_PIXELS, fogImage } from './fog.js';
import { drawSite } from './siteArt.js';

// Der ganze Ring von oben: y läuft als Winkel um die Mitte, x = 0 liegt innen.
const STRIP = 2; // Kacheln je Streifen
/** So grob sind die Schlieren auf dem Ring (Kacheln wie auf der Karte). */
const DRIFT_VIEW = { tile: 8, x: 0, y: 0 };
let veil = null;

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

export function drawRing(ctx, { world, homes, base, view, geometry, explored, fading, time = 0, probe, now }) {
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
  const strips = (target, draw) => {
    for (let y = 0; y < world.h; y += STRIP) {
      target.save();
      target.translate(centre.x, centre.y);
      target.rotate(offset + (y / world.h) * Math.PI * 2 + arc / 2);
      draw(y);
      target.restore();
    }
  };
  ctx.imageSmoothingEnabled = true;
  strips(ctx, (y) => {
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
  });

  // Derselbe Schleier wie auf der Karte, erst für sich, damit die Schlieren nur auf ihm liegen.
  veil ??= document.createElement('canvas');
  const [w, h] = [Math.ceil(view.width), Math.ceil(view.height)];
  if (veil.width !== w || veil.height !== h) Object.assign(veil, { width: w, height: h });
  const layer = veil.getContext('2d');
  layer.clearRect(0, 0, w, h);
  layer.imageSmoothingEnabled = false;
  const drawVeil = (list) => {
    const fog = fogImage(world, list);
    strips(layer, (y) => {
      layer.drawImage(fog, 0, y * FOG_PIXELS, fog.width, STRIP * FOG_PIXELS, inner, -width / 2, outer - inner, width);
    });
  };
  drawVeil(explored);
  if (fading) {
    layer.globalAlpha = fading.alpha;
    drawVeil(fading.explored);
    layer.globalAlpha = 1;
  }
  drawDrift(layer, DRIFT_VIEW, view, time);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(veil, 0, 0, w, h);

  const known = new Set(explored);
  ctx.strokeStyle = '#4fe3ff';
  for (const radius of [inner, outer]) {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const site of world.sites) {
    if (site.kind !== 'boss' || !known.has(sectorOf(world, site.x, site.y))) continue;
    const p = ringPoint(geometry, world, site.x + 1, site.y + 1);
    drawSite(ctx, 'boss', p.x, p.y, 16, 16);
  }
  for (const { origin, own, color, sector } of homes) {
    if (!known.has(sector)) continue;
    const p = ringPoint(geometry, world, origin.x + base.w / 2, origin.y + base.h / 2);
    drawSymbol(ctx, p.x, p.y, own ? { letter: 'K', color: '#4fe3ff' } : { letter: '', color }, own ? 10 : 6);
  }
  const own = homes.find((home) => home.own);
  if (probe && own) {
    const rect = sectorRect(world, probe.sector);
    const from = { x: own.origin.x + base.w / 2, y: own.origin.y + base.h / 2 };
    const share = Math.min(1, Math.max(0, (now - probe.start) / (probe.end - probe.start)));
    const p = ringPoint(
      geometry,
      world,
      from.x + (rect.x + rect.w / 2 - from.x) * share,
      from.y + deltaY(world, from.y, rect.y + rect.h / 2) * share,
    );
    ctx.fillStyle = '#4fe3ff55';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8fbff';
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#04060b';
    const text = `Sonde ${formatCountdown((probe.end - now) / 1000)}`;
    ctx.strokeText(text, p.x, p.y + 10);
    ctx.fillText(text, p.x, p.y + 10);
  }
}
