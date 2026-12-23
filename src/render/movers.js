import { probeAt, probeEndurance, probeHits, shooterAt } from '../game/probes.js';
import { patrolAt, patrolsNear } from '../game/patrols.js';
import { inSight } from '../game/sight.js';
import { worldToScreen } from './camera.js';
import { beastSprite } from './figures/sprites.js';
import { drawSite } from './siteArt.js';

// Alles Bewegliche draußen, auf einer eigenen Ebene über der Karte. Jede Art liefert
// [{ x, y, paint(ctx, at, camera, frame) }]; neue Arten kommen als Eintrag in KINDS dazu.

const EXPLOSION = 2000; // ms

/** Drei Kreaturen hintereinander auf ihrer Runde. */
function patrols({ state, world, camera, view, now, allSight }) {
  const margin = Math.max(view.width, view.height) / camera.tile / 2 + 6;
  return patrolsNear(world, camera.x, camera.y, margin).flatMap((patrol) =>
    [0, 1, 2].flatMap((n) => {
      const p = patrolAt(patrol, now - n * 45000);
      if (!allSight && !inSight(state, world, p.x, p.y, now)) return [];
      const paint = (ctx, at, { tile }, frame) => {
        const sprite = beastSprite((frame >> 2) % 2 ? 'walkA' : 'walkB');
        const width = Math.max(14, tile * 1.2);
        const height = (width * sprite.height) / sprite.width;
        ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2, width, height);
      };
      return [{ x: p.x, y: p.y, paint }];
    }),
  );
}

function losses({ state, now }) {
  return state.probeLosses.map(({ x, y, at }) => ({
    x,
    y,
    paint(ctx, p, { tile }, frame) {
      drawSite(ctx, 'debris', p.x, p.y, tile * 1.5, 16);
      const age = now - at;
      if (age >= EXPLOSION) return;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + i;
        const radius = 6 + (frame % 6) * 4;
        ctx.fillStyle = i % 2 ? '#ffe45c' : '#ff7a1a';
        ctx.fillRect(p.x + Math.cos(angle) * radius - 2, p.y + Math.sin(angle) * radius - 2, 4, 4);
      }
    },
  }));
}

/** Schüsse auf eine Sonde und die Sonde selbst. */
function probes({ state, world, now }) {
  return state.probes.map((probe) => {
    const here = probeAt(probe, now);
    const shooter = shooterAt(state, world, here, now);
    const hits = probeHits(state, world, probe, now);
    const endurance = probeEndurance(state);
    return {
      x: here.x,
      y: here.y,
      paint(ctx, at, camera, frame) {
        if (shooter && frame % 6 < 3) {
          const from = worldToScreen(camera, this.view, world, shooter.x, shooter.y);
          for (const [width, color] of [[5, '#ff5a5a88'], [2, '#ffe9a0']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(at.x, at.y);
            ctx.stroke();
          }
          ctx.fillStyle = '#ffe45c';
          for (let i = 0; i < 4; i++) ctx.fillRect(at.x + ((i * 11 + frame * 5) % 18) - 9, at.y + ((i * 7 + frame * 3) % 18) - 9, 3, 3);
        }
        drawSite(ctx, 'probe', at.x, at.y - ((frame >> 2) % 2), camera.tile * 1.5, 24);
        if (!hits) return;
        for (let i = 0; i < endurance; i++) {
          ctx.fillStyle = '#04060b';
          ctx.fillRect(at.x - endurance * 3 + i * 6, at.y + 13, 6, 6);
          ctx.fillStyle = i < endurance - hits ? '#7ddc6f' : '#8e2433';
          ctx.fillRect(at.x - endurance * 3 + i * 6 + 1, at.y + 14, 4, 4);
        }
      },
    };
  });
}

const KINDS = [patrols, losses, probes];

/** Zeichnet alles Sichtbare. Gibt zurück, ob etwas im Bild war. */
export function drawMovers(ctx, scene, frame) {
  const { camera, view, world } = scene;
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.imageSmoothingEnabled = false;
  let any = false;
  for (const kind of KINDS) {
    for (const item of kind(scene)) {
      const at = worldToScreen(camera, view, world, item.x, item.y);
      if (at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40) continue;
      item.view = view;
      item.paint(ctx, at, camera, frame);
      any = true;
    }
  }
  return any;
}
