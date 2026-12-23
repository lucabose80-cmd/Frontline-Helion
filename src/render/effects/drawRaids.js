import { outpostsOf } from '../../game/places.js';
import { towerArt } from '../towerArt.js';
import { towerSpot } from '../../game/towers.js';
import { inSight, isKnown } from '../../game/sight.js';
import { worldToScreen } from '../camera.js';
import { beastSprite, figureSprite } from '../figures/sprites.js';
import { badge } from '../badge.js';
import { drawSite } from '../siteArt.js';
import { damageAt, repairTeam } from './damage.js';
import { raiderPoint, raidersAt, replayAt } from './raids.js';

// Überfälle, Schäden und Reparatur auf der Karte. Harte Pixel, keine weichen Verläufe.

const LINE = '#04060b';
const FAR = 9; // Kachelgröße, unter der Zeichen fester Größe reichen
const NEAR = 14;
const BITE_MS = 15000;

const placeAt = ({ camera, view, world }, x, y, reach = 60) => {
  const at = worldToScreen(camera, view, world, x, y);
  return at.x < -reach || at.y < -reach || at.x > view.width + reach || at.y > view.height + reach ? null : at;
};

/** Straßentürme, auch die im Bau (halb durchsichtig mit Balken). */
export function drawTowers(ctx, scene) {
  const { state, camera, now } = scene;
  const width = camera.tile * 1.5;
  for (const tower of state.roadTowers) {
    const { x, y } = towerSpot(state, tower);
    const at = placeAt(scene, x + 0.5, y + 0.5);
    if (!at) continue;
    drawSite(ctx, towerArt(state), at.x, at.y - camera.tile * 0.2, width, 12);
    if (tower.lvl > 1 && camera.tile >= 12) badge(ctx, at.x + width * 0.45, at.y - width * 0.55, String(tower.lvl), '#4fe3ff');
  }
  for (const work of state.works) {
    if (work.kind !== 'tower') continue;
    const at = placeAt(scene, work.x, work.y);
    if (!at) continue;
    // Beim Ausbau steht der Turm schon.
    if (work.tower === undefined) {
      ctx.globalAlpha = 0.5;
      drawSite(ctx, towerArt(state), at.x, at.y - camera.tile * 0.2, width, 12);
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

/** Der Umriss eines neuen Turms: { x, y, ok }. */
export function drawTowerGhost(ctx, scene, ghost) {
  const at = placeAt(scene, ghost.x + 0.5, ghost.y + 0.5);
  if (!at) return;
  const size = Math.max(16, scene.camera.tile);
  ctx.fillStyle = ghost.ok ? '#e8fbff55' : '#ff404055';
  ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  ctx.globalAlpha = 0.8;
  drawSite(ctx, towerArt(scene.state), at.x, at.y - scene.camera.tile * 0.2, scene.camera.tile * 1.5, 16);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ghost.ok ? '#ffffff' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(at.x - size / 2, at.y - size / 2, size, size);
}

/** Risse und Ruß über einem Gebäude, für jedes gleich. cover: Anteil, der noch kaputt ist. */
function drawCracks(ctx, at, width, height, cover) {
  const unit = Math.max(1, Math.round(width / 48));
  const [left, top] = [at.x - width / 2, at.y - height / 2];
  ctx.fillStyle = `rgb(6 8 14 / ${0.2 + 0.3 * cover})`;
  ctx.fillRect(left + width * 0.06, top + height * 0.08, width * 0.88, height * 0.84);
  // Zwei gezackte Risse, die mit der Reparatur kürzer werden.
  for (const [sx, sy, lean] of [[0.3, 0.15, 1], [0.72, 0.3, -1]]) {
    let [x, y] = [left + width * sx, top + height * sy];
    const length = Math.round((height * 0.55 * cover) / (2 * unit));
    for (let i = 0; i < length; i++) {
      ctx.fillStyle = i % 5 === 2 ? '#ff7a1a' : LINE;
      ctx.fillRect(Math.round(x), Math.round(y), 2 * unit, 2 * unit);
      x += (((i * 7) % 3) - 1 + lean * 0.4) * unit;
      y += 2 * unit;
    }
  }
}

/** Schäden am Boden, unter allem Beweglichen. */
export function drawDamage(ctx, scene) {
  const { state, camera, now } = scene;
  for (const { cut, x, y, phase, progress } of damageAt(state, now)) {
    const at = placeAt(scene, x, y);
    if (!at) continue;
    if (cut.kind === 'road') {
      if (phase === 'scar') {
        // Frisch geflickt: hellere Platte.
        if (camera.tile < FAR) continue;
        const size = Math.round(camera.tile * 0.6);
        ctx.fillStyle = '#7d8aa3';
        ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
        ctx.fillStyle = '#c3cfdf';
        ctx.fillRect(at.x - size / 2, at.y - size / 2, size, Math.max(1, size / 8));
      } else drawSite(ctx, 'crater', at.x, at.y, camera.tile * (1.7 - 0.7 * progress), 10);
    } else if (cut.kind === 'station' && phase === 'damaged') {
      drawCracks(ctx, at, camera.tile * 3, camera.tile * 3, 1 - progress * 0.8);
    }
  }
}

/** Eckige Rauchwolken, die in Stufen aufsteigen. */
function smoke(ctx, x, y, unit, frame) {
  for (let i = 0; i < 6; i++) {
    const age = (frame + i * 7) % 42;
    const size = unit * (2 + Math.floor(age / 12));
    const drift = Math.floor(age / 6) * unit * (i % 2 ? 0.7 : 0.3);
    ctx.fillStyle = age < 10 ? '#55505c' : age < 26 ? '#7b8499' : '#9aa3b588';
    ctx.fillRect(Math.round(x + drift - size / 2 + (i % 3) * unit), Math.round(y - Math.floor(age / 2) * unit), size, size);
  }
  ctx.fillStyle = frame % 8 < 4 ? '#ff7a1a' : '#ffe45c';
  ctx.fillRect(x - unit, y, 2 * unit, 2 * unit);
}

const SIZE = 22; // px, Zeichen für Schäden

/** Flamme (kaputt) oder Schraubenschlüssel (wird geflickt), mit blinkendem Rahmen. */
export function drawMark(ctx, x, y, repairing, frame, count = 1) {
  const half = SIZE / 2;
  ctx.fillStyle = frame % 10 < 5 ? '#ff5a5a' : '#ffffff';
  ctx.fillRect(x - half - 2, y - half - 2, SIZE + 4, SIZE + 4);
  ctx.fillStyle = '#141a2a';
  ctx.fillRect(x - half, y - half, SIZE, SIZE);
  drawSite(ctx, repairing ? 'wrench' : 'flame', x, y, 16, 16);
  if (count < 2) return;
  ctx.fillStyle = LINE;
  ctx.fillRect(x + half - 6, y - half - 6, 13, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), x + half + 0.5, y - half + 1);
}

const atWork = (state, cut, now) =>
  repairTeam(state, cut, now)?.pose === 'build' || state.works.some((w) => w.kind === 'repair' && w.cut === cut.key);

/** Alle Schadenszeichen mit ihrer Stelle, für Karte (weit) und Ring. */
export const marksAt = (state, now) =>
  damageAt(state, now)
    .filter(({ phase }) => phase === 'damaged')
    .map(({ cut, x, y }) => ({ x, y, at: cut.at, repairing: atWork(state, cut, now) }));

/** Rauch und Glut, oder weit weg das Zeichen. */
export function damageMovers({ state, camera, now }) {
  if (camera.tile < FAR) {
    return marksAt(state, now).map((mark) => ({
      ...mark,
      paint: (ctx, at, _, frame) => drawMark(ctx, at.x, at.y, mark.repairing, frame),
    }));
  }
  return damageAt(state, now)
    .filter(({ phase }) => phase !== 'scar')
    .slice(-6)
    .map(({ cut, x, y }) => {
      const post = cut.kind === 'outpost' && outpostsOf(state).find((o) => o.id === cut.id).buildings[0];
      const spot = post ? { x: x - 4 + post.x + 1, y: y - 4 + post.y + 0.6 } : { x, y: y - (cut.kind === 'station' ? 0.8 : 0) };
      return { ...spot, paint: (ctx, at, { tile }, frame) => smoke(ctx, at.x, at.y, Math.max(1, Math.round(tile / 12)), frame) };
    });
}

/** Die zwei Leute, die flicken. Sind Streuner nah, gehen sie in Deckung. */
export function repairMovers({ state, camera, now, faction }) {
  if (camera.tile < FAR) return [];
  const raiders = raidersAt(state, now).map((group) => raiderPoint(group));
  return state.cuts.slice(-4).flatMap((cut) => {
    const team = repairTeam(state, cut, now);
    if (!team) return [];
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

/** Das Rudel: [Kacheln hinter dem Ersten, Versatz x, y]. */
const PACK = [[0, 0, 0], [0.7, -0.5, 0.2], [0.9, 0.55, -0.2], [1.7, -0.2, 0.3], [2, 0.5, 0.1]];

function beast(ctx, at, tile, frame, alpha = 1) {
  const sprite = beastSprite((frame >> 1) % 2 ? 'walkA' : 'walkB');
  const width = Math.max(12, tile * 0.95);
  const height = (width * sprite.height) / sprite.width;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2, width, height);
  ctx.globalAlpha = 1;
}

/** Lichtpunkte steigen auf, wo Streuner besiegt wurden. */
function dissolve(ctx, at, tile, share) {
  for (let i = 0; i < 9; i++) {
    const size = Math.max(2, Math.round((tile / 8) * (1 - share)));
    const x = at.x + (((i * 13) % 9) - 4) * (tile / 9) * (1 + share);
    const y = at.y + (((i * 7) % 7) - 3) * (tile / 9) - share * tile * (0.6 + (i % 3) * 0.4);
    ctx.fillStyle = ['#ffffff', '#4fe3ff', '#ffe45c'][i % 3];
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
}

/**
 * Streuner, das Feuer der Abwehr und ihre Kraft als Balken. replay: { entry, start } zeigt statt der
 * laufenden einen vergangenen Überfall, so weit man die Gegend kennt.
 */
export function raiderMovers(scene) {
  const { state, world, now, allSight, camera, view, replay } = scene;
  const seen = (p) => allSight || (replay ? isKnown(state, world, p.x, p.y) : inSight(state, world, p.x, p.y, now));
  const groups = replay ? [replayAt(state, replay.entry, now - replay.start)] : raidersAt(state, now);
  const out = [];
  for (const group of groups) {
    if (group.fading >= 1 || (replay && !group.outlook.holds && group.over >= 0)) continue;
    const front = raiderPoint(group);
    if (group.fading === null && seen(front)) {
      const guns = group.outlook.shooters[group.step].filter((d) => d.supply > 0);
      out.push({
        ...front,
        paint(ctx, at, { tile }, frame) {
          guns.forEach((gun, n) => {
            if ((frame + n * 3) % 10 > 3) return;
            // Die Streife schießt vom nächsten Punkt ihrer Strecke.
            const near = gun.rects
              .map((r) => worldToScreen(camera, view, world, r.x + r.w / 2, r.y + r.h / 2))
              .reduce((a, b) => (Math.hypot(b.x - at.x, b.y - at.y) < Math.hypot(a.x - at.x, a.y - at.y) ? b : a));
            for (const [width, color] of [[5, '#4fe3ff66'], [2, '#e8fbff']]) {
              ctx.strokeStyle = color;
              ctx.lineWidth = width;
              ctx.beginPath();
              ctx.moveTo(near.x, near.y - tile * 0.5);
              ctx.lineTo(at.x, at.y);
              ctx.stroke();
            }
            ctx.fillStyle = '#ffe45c';
            for (let i = 0; i < 4; i++) ctx.fillRect(at.x + ((i * 11 + frame * 5) % 16) - 8, at.y + ((i * 7 + frame * 3) % 16) - 8, 3, 3);
          });
        },
      });
    }
    PACK.forEach(([behind, dx, dy], n) => {
      const on = raiderPoint(group, behind);
      if (!seen(on) || (n && group.walked < behind)) return;
      const p = { x: on.x + dx, y: on.y + dy };
      out.push({
        ...p,
        paint(ctx, at, { tile }, frame) {
          if (group.fading !== null) dissolve(ctx, at, Math.max(12, tile), group.fading);
          else beast(ctx, at, tile, frame + n);
        },
      });
    });
    if (group.fading === null && seen(front)) {
      out.push({
        ...front,
        paint(ctx, at, { tile }) {
          const width = Math.max(26, tile * 1.4);
          ctx.fillStyle = LINE;
          ctx.fillRect(at.x - width / 2 - 1, at.y - tile * 0.5 - 11, width + 2, 7);
          ctx.fillStyle = '#ff5a5a';
          ctx.fillRect(at.x - width / 2, at.y - tile * 0.5 - 10, width * group.left, 5);
        },
      });
    }
  }
  // Durchgekommen: Sie beißen noch kurz an ihrem Ziel.
  if (!replay) {
    for (const { cut, x, y } of damageAt(state, now)) if (now - cut.at < BITE_MS) out.push(...biters(x, y));
    return out;
  }
  const [group] = groups;
  if (!group.outlook.holds && group.over >= 0) {
    const end = raiderPoint(group);
    const road = group.raid.target.kind === 'road';
    out.push({
      ...end,
      paint(ctx, at, { tile }, frame) {
        if (road) drawSite(ctx, 'crater', at.x, at.y, tile * 1.7, 12);
        smoke(ctx, at.x, at.y, Math.max(1, Math.round(tile / 12)), frame);
      },
    });
    out.push(...biters(end.x, end.y));
  }
  return out;
}

/** Drei Streuner, die an einer Stelle nagen. */
function biters(x, y) {
  return [-1, 0, 1].map((side) => ({
    x: x + side * 0.9,
    y: y + (side ? 0.5 : -0.4),
    paint(ctx, at, { tile }, frame) {
      beast(ctx, { x: at.x, y: at.y - (((frame >> 1) + side + 1) % 2) * 2 }, tile, frame + side + 1);
      if ((frame + side) % 5 > 1) return;
      ctx.fillStyle = '#ffe45c';
      for (let i = 0; i < 3; i++) ctx.fillRect(at.x + ((i * 9 + frame * 4) % 14) - 7, at.y + 4 - i * 3, 3, 3);
    },
  }));
}
