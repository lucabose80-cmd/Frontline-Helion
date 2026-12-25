import { supplyOf } from '../../game/outposts.js';
import { outpostsOf } from '../../game/places.js';
import { dimOf, stageAt } from '../../game/condition.js';
import { deltaY } from '../../game/ring.js';
import { homePlot } from '../../game/sight.js';
import { canAim, HEAD_SIZE, headSprite, pivotOf, REACH, socketSprite } from '../aimedArt.js';
import { decay } from '../decay.js';
import { fine } from '../fine.js';
import { buildingStage } from '../stages.js';
import { battlesAt, engaged, raiderPoint } from './raids.js';

// Geschütze, die sich zum Feind drehen. Den Sockel zeichnet die Karte, den Kopf die bewegte Ebene.

const NEAR = 12; // Kachelgröße, ab der Gebäude nah gezeichnet werden (wie in drawWorld)
const NOTICE = 14; // so viele Kacheln vorher drehen sie sich zu einem Rudel

/** Richtung von (x, y) nach to: 0 = oben, im Uhrzeigersinn. */
export const angleTo = (world, x, y, to) => Math.atan2(to.x - x, -deltaY(world, y, to.y));

/**
 * Zeichnet den Turm building mit Sockel und Kopf auf die Kachel um at (Mitte am Bildschirm). worn wie bei
 * decay.js. Gibt die Mündung am Bildschirm zurück.
 */
export function paintAimed(ctx, at, tile, { type, lvl }, look, angle, worn, kick = 0) {
  const stage = buildingStage(type, lvl);
  const u = tile / 16;
  const [left, top] = [at.x - tile / 2, at.y - tile / 2];
  ctx.drawImage(fine(decay(socketSprite(type, look, stage), worn)), left, top, tile, tile);
  const [px, py] = pivotOf(type);
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [x, y] = [left + px * tile - sin * kick * u, top + py * tile + cos * kick * u];
  const size = HEAD_SIZE * u;
  ctx.drawImage(fine(decay(headSprite(type, look, stage, angle), worn)), x - size / 2, y - size / 2, size, size);
  return { x: x + sin * tile * REACH[type], y: y - cos * tile * REACH[type] };
}

/** Köpfe aller Geschütze, die gerade nicht kämpfen. Die anderen zeichnet drawBattle. */
export function idleTurrets(scene) {
  const { state, world, camera, faction, now } = scene;
  if (camera.tile < NEAR) return [];
  const groups = battlesAt(scene);
  const busy = new Set(groups.flatMap((group) => engaged(group).map(({ gun }) => `${gun.rects[0].x}/${gun.rects[0].y}`)));
  const turrets = (place, kind, dim) =>
    place.buildings
      .filter((b) => b.lvl > 0 && canAim(b.type) && !busy.has(`${place.x + b.x}/${place.y + b.y}`))
      .map((b) => {
        const [x, y] = [place.x + b.x + 0.5, place.y + b.y + 0.5];
        const foes = groups.map((group) => raiderPoint(group)).map((p) => ({ ...p, far: Math.hypot(p.x - x, deltaY(world, y, p.y)) }));
        const foe = foes.filter((p) => p.far <= NOTICE).sort((p, q) => p.far - q.far)[0];
        // Sonst schaut es nach außen und schwenkt langsam.
        const rest = Math.atan2(b.x + 0.5 - place.w / 2, -(b.y + 0.5 - place.h / 2)) + Math.sin(now / 4000 + b.id) * 0.7;
        const worn = { stage: stageAt(state, `${kind}:${b.id}`), dim, seed: b.id };
        return {
          x,
          y,
          paint: (ctx, at, { tile }) => paintAimed(ctx, at, tile, b, faction, foe ? angleTo(world, x, y, foe) : rest, worn),
        };
      });
  return [
    ...turrets({ ...state.base, ...homePlot(state, world) }, 'base', dimOf(state.homeSupply.energy)),
    ...outpostsOf(state).flatMap((post) => turrets(post, 'post', dimOf(supplyOf(state, post)))),
  ];
}
