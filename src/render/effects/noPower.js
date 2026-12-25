// Ohne Strom: Über jedem Gebäude der eigenen Basis, dem er fehlt, blinkt ein großer durchgestrichener
// Blitz, und das Gebäude liegt im Dunkeln. Gilt auch bei ausgeschaltetem Licht.

import { BUILDINGS } from '../../game/buildings.js';
import { homePlot } from '../../game/sight.js';
import { worldToScreen } from '../camera.js';
import { drawBolt } from '../decay.js';
import { powerless } from '../light.js';

const cache = new WeakMap();

export function noPowerMovers({ state, world, camera, replay }) {
  if (replay || camera.tile < 9) return [];
  if (!cache.has(state)) cache.set(state, powerless(state));
  const out = cache.get(state);
  if (!out.size) return [];
  const plot = homePlot(state, world);
  return state.base.buildings
    .filter((b) => out.has(b.id) && b.lvl > 0)
    .map((b) => {
      const { w, h } = BUILDINGS[b.type];
      return {
        x: plot.x + b.x + w / 2,
        y: plot.y + b.y + h / 2,
        paint(ctx, at, { tile }, frame) {
          const corner = worldToScreen(camera, this.view, world, plot.x + b.x, plot.y + b.y);
          ctx.fillStyle = 'rgba(3,4,12,0.55)';
          ctx.fillRect(corner.x, corner.y, w * tile, h * tile);
          // Blinkt, bleibt aber auch in der dunklen Hälfte sichtbar.
          ctx.globalAlpha = frame % 10 < 6 ? 1 : 0.45;
          drawBolt(ctx, at.x, at.y, 2, Math.max(1.5, tile / 13));
          ctx.globalAlpha = 1;
        },
      };
    });
}
