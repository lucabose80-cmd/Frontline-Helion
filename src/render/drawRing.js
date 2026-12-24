import { towerSpot } from '../game/towers.js';
import { drawMark, MARKS, marksAt } from './effects/drawRaids.js';
import { raiderPoint, raidersAt } from './effects/raids.js';
import { livingAt, probeAt } from '../game/flight.js';
import { PROBE_LOOKS } from './probeArt.js';
import { bossesOf, bossSighting } from '../game/boss.js';
import { inSight, isKnown } from '../game/sight.js';
import { SEGMENT, wrapY } from '../game/ring.js';
import { drawEmblem } from './emblem.js';
import { FACTIONS } from './figures/sprites.js';
import { dimImage } from './dim.js';
import { drawDrift, drawSymbol } from './drawWorld.js';
import { segmentImage } from './ground.js';
import { FOG_PIXELS, fogImage } from './fog.js';
import { drawSite } from './siteArt.js';
import { stationArt } from './towerArt.js';
import { lodesOf } from '../game/lodes.js';
import { roadTiles } from '../game/roads.js';
import { ROAD_MARK } from './roadArt.js';
import { lodeOf, STATION_KINDS } from '../game/stations.js';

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

const MERGE = 20; // px, näher liegende Zeichen werden eins

/** Schadenszeichen auf dem Ring: [{ px, py, x, y, count, icon }]. */
export function ringMarks(geometry, world, state) {
  const marks = [];
  // Das Dringendste zuerst, sein Zeichen gilt für alle in der Nähe.
  for (const mark of marksAt(state).sort((a, b) => MARKS.indexOf(a.icon) - MARKS.indexOf(b.icon))) {
    const p = ringPoint(geometry, world, mark.x, mark.y);
    const same = marks.find((m) => Math.hypot(m.px - p.x, m.py - p.y) < MERGE);
    if (!same) marks.push({ ...mark, px: p.x, py: p.y, count: 1 });
    else same.count++;
  }
  return marks;
}

/** Zeichen einer Sonde, an der Form zu unterscheiden. */
function drawProbeMark(ctx, { x, y }, { kind }, drones) {
  const { color } = PROBE_LOOKS[kind];
  ctx.fillStyle = `${color}44`;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  const box = (left, top, w, h) => {
    ctx.fillStyle = '#04060b';
    ctx.fillRect(x + left - 1, y + top - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(x + left, y + top, w, h);
  };
  if (kind === 'pair') for (let i = 0; i < drones; i++) box(i * 7 - 6, -2, 5, 5);
  else if (kind === 'shadow') box(-6, -1, 12, 3);
  else if (kind === 'drop') {
    for (const [size, fill] of [[7, '#04060b'], [5, color]]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y + size * 0.8);
      ctx.lineTo(x - size, y + size * 0.8);
      ctx.fill();
    }
  } else {
    box(-3, -3, 6, 6);
    if (kind !== 'light') return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawRing(ctx, { world, homes, base, view, geometry, state, time = 0, now, allSight, look = 'aurora' }) {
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
  const images = world.segmentIds.map((_, i) => segmentImage(world, i));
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

  // Außer Sicht gedämpft, wie auf der Karte.
  if (!allSight) {
    const dim = dimImage(state, world, now);
    strips(ctx, (y) => {
      ctx.drawImage(dim, 0, y, dim.width, STRIP, inner, -width / 2, outer - inner, width);
    });
  }

  // Derselbe Schleier wie auf der Karte, erst für sich, damit die Schlieren nur auf ihm liegen.
  veil ??= document.createElement('canvas');
  const [w, h] = [Math.ceil(view.width), Math.ceil(view.height)];
  if (veil.width !== w || veil.height !== h) Object.assign(veil, { width: w, height: h });
  const layer = veil.getContext('2d');
  layer.clearRect(0, 0, w, h);
  layer.imageSmoothingEnabled = false;
  const fog = fogImage(world, state.known);
  strips(layer, (y) => {
    layer.drawImage(fog, 0, y * FOG_PIXELS, fog.width, STRIP * FOG_PIXELS, inner, -width / 2, outer - inner, width);
  });
  drawDrift(layer, DRIFT_VIEW, view, time);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(veil, 0, 0, w, h);

  ctx.strokeStyle = '#4fe3ff';
  for (const radius of [inner, outer]) {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const site of world.sites) {
    if (site.kind !== 'boss' || !isKnown(state, world, site.x + 1, site.y + 1)) continue;
    const p = ringPoint(geometry, world, site.x + 1, site.y + 1);
    drawSite(ctx, 'lair', p.x, p.y, 16, 16);
  }
  // Der Boss selbst: in Sicht hell, sonst blass, wo man ihn zuletzt sah.
  for (const boss of bossesOf(world)) {
    const seen = bossSighting(state, world, boss, now, allSight);
    if (!seen) continue;
    const p = ringPoint(geometry, world, seen.x, seen.y);
    ctx.globalAlpha = seen.live ? 1 : 0.5;
    drawSite(ctx, 'boss', p.x, p.y, 16, 16);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = ROAD_MARK[look];
  for (const i of roadTiles(world, state.roads)) {
    const p = ringPoint(geometry, world, (i % world.w) + 0.5, Math.floor(i / world.w) + 0.5);
    ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
  for (const tower of state.roadTowers) {
    const { x, y } = towerSpot(state, tower);
    const p = ringPoint(geometry, world, x + 0.5, y + 0.5);
    ctx.fillStyle = '#04060b';
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    ctx.fillStyle = '#7ddc6f';
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  const taken = new Set(state.stations.map((s) => s.lode));
  for (const lode of lodesOf(world, state.seed)) {
    if (taken.has(lode.key) || !(lode.key in state.found)) continue;
    const p = ringPoint(geometry, world, lode.x + 1.5, lode.y + 1.5);
    ctx.fillStyle = '#04060b';
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    ctx.fillStyle = lode.kind === 'titan' ? '#cfe0f5' : '#ff7ad9';
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  for (const station of state.stations) {
    const p = ringPoint(geometry, world, station.x + 1.5, station.y + 1.5);
    drawSite(ctx, stationArt(look, STATION_KINDS[lodeOf(state, station).kind].type, station.lvl), p.x, p.y, 16, 16);
  }
  for (const { origin, own, faction, index } of homes) {
    if (!own && state.seen[index] === undefined) continue;
    const p = ringPoint(geometry, world, origin.x + base.w / 2, origin.y + base.h / 2);
    drawEmblem(ctx, own ? look : faction, p.x, p.y, 22, own);
  }
  for (const outpost of state.outposts) {
    const p = ringPoint(geometry, world, outpost.x + outpost.w / 2, outpost.y + outpost.h / 2);
    drawSymbol(ctx, p.x, p.y, { letter: 'A', color: FACTIONS[look].accent }, 8);
  }
  for (const probe of state.probes) {
    const at = probeAt(probe, now);
    drawProbeMark(ctx, ringPoint(geometry, world, at.x, at.y), probe, livingAt(probe, now).length);
  }
  for (const group of raidersAt(state, now)) {
    const at = raiderPoint(group);
    if (group.fading !== null || !(allSight || inSight(state, world, at.x, at.y, now))) continue;
    const p = ringPoint(geometry, world, at.x, at.y);
    ctx.fillStyle = '#04060b';
    ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
    ctx.fillStyle = Math.floor(time / 500) % 2 ? '#ffffff' : '#ff5a5a';
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
  }
  const frame = Math.floor(time / 100);
  for (const { px, py, count, icon } of ringMarks(geometry, world, state)) drawMark(ctx, px, py, icon, frame, count);
}
