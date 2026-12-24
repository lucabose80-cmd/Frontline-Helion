import { dimOf, stageAt } from '../../game/condition.js';
import { outpostsOf } from '../../game/places.js';
import { repairWork } from '../../game/repairs.js';
import { isConnected } from '../../game/roads.js';
import { supplyOf } from '../../game/outposts.js';
import { towerArt } from '../towerArt.js';
import { towerSpot, towerSupply } from '../../game/towers.js';
import { worldToScreen } from '../camera.js';
import { figureSprite } from '../figures/sprites.js';
import { badge } from '../badge.js';
import { drawSite } from '../siteArt.js';
import { drawBolt } from '../decay.js';
import { roadFumes } from '../roadBreak.js';
import { damageAt, repairTeams } from './damage.js';
import { raiderPoint, raidersAt } from './raids.js';

// Überfälle, Schäden und Reparatur auf der Karte. Harte Pixel, keine weichen Verläufe.

const LINE = '#04060b';
/** Breite eines Turmbilds und wie weit es über der Mitte seiner Kachel sitzt, in Kacheln. */
export const TOWER_WIDTH = 1.5;
export const TOWER_UP = 0.2;
const FAR = 9; // Kachelgröße, unter der Zeichen fester Größe reichen
const NEAR = 14;

const placeAt = ({ camera, view, world }, x, y, reach = 60) => {
  const at = worldToScreen(camera, view, world, x, y);
  return at.x < -reach || at.y < -reach || at.x > view.width + reach || at.y > view.height + reach ? null : at;
};

/** Schaden und Unterversorgung eines Straßenturms. */
export const towerLook = (state, tower) => ({ stage: stageAt(state, `tower:${tower.id}`), dim: dimOf(towerSupply(state, tower)), seed: tower.id });

/** Straßentürme, auch die im Bau (halb durchsichtig mit Balken). */
export function drawTowers(ctx, scene) {
  const { state, camera, now, look } = scene;
  const width = camera.tile * TOWER_WIDTH;
  for (const tower of state.roadTowers) {
    const { x, y } = towerSpot(state, tower);
    const at = placeAt(scene, x + 0.5, y + 0.5);
    if (!at) continue;
    drawSite(ctx, towerArt(look, tower), at.x, at.y - camera.tile * TOWER_UP, width, 12, towerLook(state, tower));
    if (camera.tile >= 12) drawBolt(ctx, at.x - width * 0.45, at.y - width * 0.55, dimOf(towerSupply(state, tower)));
    if (tower.lvl > 1 && camera.tile >= 12) badge(ctx, at.x + width * 0.45, at.y - width * 0.55, String(tower.lvl), '#4fe3ff');
  }
  for (const work of state.works) {
    if (work.kind !== 'tower') continue;
    const at = placeAt(scene, work.x, work.y);
    if (!at) continue;
    // Beim Ausbau steht der Turm schon.
    if (work.tower === undefined) {
      ctx.globalAlpha = 0.5;
      drawSite(ctx, towerArt(look), at.x, at.y - camera.tile * TOWER_UP, width, 12);
      ctx.globalAlpha = 1;
    }
    const half = Math.max(8, width / 2);
    const share = Math.min(1, Math.max(0, (now - work.start) / (work.buildEnd - work.start)));
    ctx.fillStyle = LINE;
    ctx.fillRect(at.x - half, at.y + half, 2 * half, 6);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(at.x - half + 1, at.y + half + 1, (2 * half - 2) * share, 4);
  }
}

/** Quadratische Schussfelder: [{ x, y, w, h, r }], wie die Regeln rechnen. */
export function drawRanges(ctx, scene, ranges) {
  const { tile } = scene.camera;
  for (const { x, y, w, h, r, color } of ranges) {
    const at = placeAt(scene, x + w / 2, y + h / 2, 1000);
    if (!at) continue;
    const [width, height] = [(w + 2 * r) * tile, (h + 2 * r) * tile];
    ctx.fillStyle = `${color}18`;
    ctx.fillRect(at.x - width / 2, at.y - height / 2, width, height);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(at.x - width / 2, at.y - height / 2, width, height);
    ctx.setLineDash([]);
  }
}

/** Wo der Turm, den man gerade setzt, die Streuner trifft: [{ x, y, power (0 bis 1) }], je stärker, desto größer. */
export function drawHits(ctx, scene, hits) {
  const { tile } = scene.camera;
  for (const { x, y, power } of hits) {
    const at = placeAt(scene, x + 0.5, y + 0.5);
    if (!at) continue;
    const size = Math.max(4, Math.round(tile * (0.3 + 0.5 * power)));
    ctx.fillStyle = LINE;
    ctx.fillRect(at.x - size / 2 - 1, at.y - size / 2 - 1, size + 2, size + 2);
    ctx.fillStyle = power > 0.66 ? '#ffffff' : '#ffe45c';
    ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  }
}

/** Der Umriss eines neuen Turms: { x, y, ok }. */
export function drawTowerGhost(ctx, scene, ghost) {
  const at = placeAt(scene, ghost.x + 0.5, ghost.y + 0.5);
  if (!at) return;
  const size = Math.max(16, scene.camera.tile);
  ctx.fillStyle = ghost.ok ? '#e8fbff55' : '#ff404055';
  ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  ctx.globalAlpha = 0.8;
  drawSite(ctx, towerArt(scene.look), at.x, at.y - scene.camera.tile * TOWER_UP, scene.camera.tile * TOWER_WIDTH, 16);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ghost.ok ? '#ffffff' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(at.x - size / 2, at.y - size / 2, size, size);
}

/** Eckige Rauchwolken, die in Stufen aufsteigen. Bei schwerem Schaden dichter und mit Flammen. */
export function smoke(ctx, x, y, unit, frame, heavy = true) {
  for (let i = 0; i < 6; i += heavy ? 1 : 2) {
    const age = (frame + i * 7) % 42;
    const size = unit * (2 + Math.floor(age / 12));
    const drift = Math.floor(age / 6) * unit * (i % 2 ? 0.7 : 0.3);
    ctx.fillStyle = age < 10 ? '#55505c' : age < 26 ? '#7b8499' : '#9aa3b588';
    ctx.fillRect(Math.round(x + drift - size / 2 + (i % 3) * unit), Math.round(y - Math.floor(age / 2) * unit), size, size);
  }
  if (!heavy) return;
  const lick = frame % 8 < 4 ? 1 : 0;
  for (const [color, dx, dy, w, h] of [['#d8401a', -3, -3, 6, 4], ['#ff7a1a', -2, -5 - lick, 3, 6], ['#ffe45c', -1, -2, 2, 3]]) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x + dx * unit), Math.round(y + dy * unit), w * unit, h * unit);
  }
}

const SIZE = 22; // px, Zeichen für Schäden

/** Flamme (kaputt), Schraubenschlüssel (Trupp kommt) oder Blitz (schlecht versorgt), mit blinkendem Rahmen. */
export function drawMark(ctx, x, y, icon, frame, count = 1) {
  const half = SIZE / 2;
  ctx.fillStyle = frame % 10 < 5 ? '#ff5a5a' : '#ffffff';
  ctx.fillRect(x - half - 2, y - half - 2, SIZE + 4, SIZE + 4);
  ctx.fillStyle = '#141a2a';
  ctx.fillRect(x - half, y - half, SIZE, SIZE);
  drawSite(ctx, icon, x, y, 16, 16);
  if (count < 2) return;
  ctx.fillStyle = LINE;
  ctx.fillRect(x + half - 6, y - half - 6, 13, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), x + half + 0.5, y - half + 1);
}

/** Zeichen vom Dringendsten zum Harmlosesten. */
export const MARKS = ['flame', 'wrench', 'bolt'];

/** Alle Zeichen draußen mit ihrer Stelle, für Karte (weit) und Ring: [{ x, y, icon }]. */
export function marksAt(state) {
  const damaged = damageAt(state)
    .filter(({ kind, stage }) => kind !== 'base' && stage > 1)
    .map(({ key, x, y }) => ({ x, y, icon: repairWork(state, key) ? 'wrench' : 'flame' }));
  const dark = outpostsOf(state)
    .filter((o) => dimOf(supplyOf(state, o)) === 2)
    .map((o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2, icon: 'bolt' }));
  const cut = state.stations
    .filter((s) => s.lvl > 0 && !isConnected(state, s))
    .map((s) => ({ x: s.x + 1.5, y: s.y + 1.5, icon: 'bolt' }));
  return [...damaged, ...dark, ...cut];
}

const MARK_SIZE = 32; // so nah (Pixel) werden Zeichen zusammengelegt
const SMOKES = 8; // so viele Rauchsäulen zugleich
/** So weit über der Mitte steigt der Rauch auf, in Kacheln. */
const RISE = { road: 0, station: 0.8, tower: 0.5 };

/** Rauch und Flammen, oder weit weg das Zeichen. */
export function damageMovers({ state, camera, faction }) {
  if (camera.tile < FAR) {
    // Liegen Zeichen übereinander, bleibt das dringendste mit einer Zahl.
    const marks = [];
    for (const mark of marksAt(state).sort((a, b) => MARKS.indexOf(a.icon) - MARKS.indexOf(b.icon))) {
      const same = marks.find((m) => Math.max(Math.abs(m.x - mark.x), Math.abs(m.y - mark.y)) * camera.tile < MARK_SIZE);
      if (same) same.count++;
      else marks.push({ ...mark, count: 1 });
    }
    return marks.map((mark) => ({ ...mark, paint: (ctx, at, _, frame) => drawMark(ctx, at.x, at.y, mark.icon, frame, mark.count) }));
  }
  // Bauwerke vor Straßen, auf der Straße raucht nur alle paar Kacheln eine.
  const smoking = [];
  const rank = ({ kind, stage }) => (kind === 'road' ? 0 : 4) + stage;
  for (const spot of damageAt(state).filter(({ stage }) => stage > 1).sort((a, b) => rank(b) - rank(a))) {
    if (smoking.length === SMOKES) break;
    if (spot.kind === 'road' && smoking.some((s) => s.kind === 'road' && Math.hypot(s.x - spot.x, s.y - spot.y) < 4)) continue;
    smoking.push(spot);
  }
  return smoking.map(({ x, y, kind, stage }) => ({
    x,
    y: y - (RISE[kind] ?? 0.3),
    paint(ctx, at, { tile }, frame) {
      const unit = Math.max(1, Math.round(tile / 14));
      if (kind === 'road') roadFumes(ctx, faction, at.x, at.y, unit, frame, stage === 3);
      else smoke(ctx, at.x, at.y, unit, frame, stage === 3);
    },
  }));
}

/** Die zwei Leute, die flicken. Sind Streuner nah, gehen sie in Deckung. */
export function repairMovers({ state, camera, now, faction }) {
  if (camera.tile < FAR) return [];
  const raiders = raidersAt(state, now).map((group) => raiderPoint(group));
  return repairTeams(state, now).flatMap(({ team }) => {
    const danger = raiders.some((r) => Math.hypot(r.x - team.x, r.y - team.y) <= 6);
    return [
      {
        x: team.x,
        y: team.y,
        paint(ctx, at, { tile }, frame) {
          if (tile < NEAR) {
            ctx.fillStyle = LINE;
            ctx.fillRect(at.x - 4, at.y - 4, 8, 8);
            ctx.fillStyle = '#ffe45c';
            ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
            return;
          }
          const scale = tile / 16;
          for (const side of [-1, 1]) {
            const step = (frame + (side > 0 ? 1 : 0)) >> 1;
            const pose = danger
              ? 'stand'
              : { walk: step % 2 ? 'walkA' : 'walkB', build: (step >> 1) % 2 ? 'buildA' : 'buildB', cheer: 'stand' }[team.pose];
            const sprite = figureSprite(faction, pose, side > 0);
            const [w, h] = [sprite.width * scale, sprite.height * scale];
            const hop = team.pose === 'cheer' && !danger ? Math.abs((frame % 6) - 3) * scale : 0;
            // Geduckt: nur die obere Hälfte schaut heraus.
            const show = danger ? 0.6 : 1;
            const [x, y] = [at.x + side * (team.pose === 'walk' ? 6 : 13) * scale - w / 2, at.y + 5 * scale - h * show - hop];
            ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height * show, x, y, w, h * show);
          }
        },
      },
    ];
  });
}
