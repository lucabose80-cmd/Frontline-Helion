// Power-Modus: Zündet die Spule, fährt die ganze Basis sichtbar hoch. Erst geht das Licht aus, dann läuft
// es mit der Druckwelle nach außen wieder an, heller als zuvor, und pulsiert, solange die Zündung läuft.
// Jede Fraktion pulsiert anders. Liegt auf der bewegten Ebene, die Karte darunter wird nicht neu gemalt.

import { BUILDINGS, roleOf } from '../../game/buildings.js';
import { activeCoil, isBoosting, isBursting } from '../../game/economy.js';
import { homeFighters, isSurging } from '../../game/homeguard.js';
import { homePlot } from '../../game/sight.js';
import { worldToScreen } from '../camera.js';
import { isLightOff, lightSprite, LIGHTS, unpowered } from '../light.js';
import { BOOSTED, ignitionAge, isStillBuildings, WAVE } from './buildingEffects.js';

const DRAW_IN = 350; // ms, so lange zieht die Spule den Strom ab, wie beim Blitz der Zündung
const FLARE = 0.7; // s, so lange flammt ein Bau auf, wenn die Welle ihn erreicht

/** Wie hell ein Bau gerade pulsiert. d: Abstand zur Spule in Kacheln. */
const PULSE = {
  // Ringe aus Licht laufen ruhig nach außen.
  aurora: (frame, d) => 0.38 + 0.2 * Math.sin(frame * 0.4 - d * 0.9),
  // Herzschlag: zweimal dumpf, dann Ruhe.
  ferron: (frame) => {
    const beat = frame % 14;
    return beat < 2 || (beat >= 4 && beat < 6) ? 0.62 : 0.22;
  },
  // Unruhiges Flackern, jeder Bau für sich.
  vanta: (frame, d, id) => ((frame * 3 + id * 13) % 11 < 3 ? 0.62 : (frame + id * 5) % 17 === 0 ? 0.05 : 0.3),
  // Flutlichter schalten reihum.
  kael: (frame, d, id) => (Math.floor(frame / 4 + id) % 3 === 0 ? 0.6 : 0.28),
};

/** Kael: zwei Suchscheinwerfer kreisen vom Kraftwerk aus. */
function searchlights(ctx, at, tile, frame) {
  ctx.fillStyle = 'rgb(255,200,110)';
  for (const side of [0, Math.PI]) {
    const turn = frame * 0.11 + side;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.arc(at.x, at.y, tile * 6.5, turn - 0.14, turn + 0.14);
    ctx.fill();
  }
}

export function powerMovers({ state, world, camera, now, faction, replay }) {
  const coil = activeCoil(state.base);
  if (replay || isLightOff() || camera.tile < 9 || !coil) return [];
  const boosting = isBoosting(state);
  const fighters = isSurging(state) ? new Set(homeFighters(state).map((f) => f.building.id)) : new Set();
  const bursting = state.base.buildings.filter((b) => b.type === 'megasmelter' && isBursting(b));
  if (!boosting && !bursting.length) return [];
  const age = isStillBuildings() ? null : ignitionAge(state, now);
  const plot = homePlot(state, world);
  const { power, shape } = LIGHTS[faction];
  const dark = unpowered(state);
  const middle = (b) => ({ x: b.x + BUILDINGS[b.type].w / 2, y: b.y + BUILDINGS[b.type].h / 2 });
  const source = middle(coil);
  const lit = state.base.buildings.filter((b) => {
    if (b.lvl < 1 || b.merging || dark.has(b.id)) return false;
    if (bursting.includes(b)) return true;
    return boosting && (b === coil || fighters.has(b.id) || BOOSTED.includes(roleOf(b.type)));
  });

  return [{
    x: plot.x + source.x,
    y: plot.y + source.y,
    wide: true,
    paint(ctx, at, { tile }, frame) {
      const corner = worldToScreen(camera, this.view, world, plot.x, plot.y);
      const [w, h] = [state.base.w * tile, state.base.h * tile];
      // Wie weit die Welle schon ist, in Kacheln. Ohne frische Zündung überall.
      const reach = age === null ? Infinity : Math.max(0, (age - DRAW_IN) / 1000) * WAVE;
      ctx.save();
      if (age !== null && reach < Math.hypot(state.base.w, state.base.h)) {
        ctx.beginPath();
        ctx.rect(corner.x, corner.y, w, h);
        ctx.clip();
        ctx.beginPath();
        ctx.rect(corner.x, corner.y, w, h);
        if (reach > 0) {
          ctx.moveTo(at.x + reach * tile, at.y);
          ctx.arc(at.x, at.y, reach * tile, 0, Math.PI * 2);
        }
        ctx.fillStyle = `rgba(3,5,16,${0.62 * Math.min(1, age / DRAW_IN)})`;
        ctx.fill('evenodd');
      }
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = false;
      const sprite = lightSprite(shape, power);
      for (const b of lit) {
        const m = middle(b);
        const d = Math.hypot(m.x - source.x, m.y - source.y);
        if (d > reach) continue;
        const since = age === null ? Infinity : (age - DRAW_IN) / 1000 - d / WAVE;
        const flare = since < 0 ? 0 : Math.max(0, 1 - since / FLARE);
        const r = (Math.max(BUILDINGS[b.type].w, BUILDINGS[b.type].h) * 0.7 + 0.6 + flare) * tile;
        ctx.globalAlpha = Math.min(1, PULSE[faction](frame, d, b.id) * 0.6 + flare * 0.6);
        ctx.drawImage(sprite, at.x + (m.x - source.x) * tile - r, at.y + (m.y - source.y) * tile - r, 2 * r, 2 * r);
      }
      if (boosting && faction === 'kael' && reach > 4) {
        ctx.globalAlpha = 0.16;
        searchlights(ctx, at, tile, frame);
      }
      ctx.restore();
    },
  }];
}
