import { supplyOf } from '../../game/outposts.js';
import { outpostsOf } from '../../game/places.js';
import { dimOf, stageAt } from '../../game/condition.js';
import { BUILDINGS } from '../../game/buildings.js';
import { deltaY } from '../../game/ring.js';
import { homePlot } from '../../game/sight.js';
import { canAim, DECK_LOOK, headSprite, REACH, shapeOf, socketSprite } from '../aimedArt.js';
import { decay } from '../decay.js';
import { drawLevel } from '../drawBase.js';
import { fine } from '../fine.js';
import { powerless } from '../light.js';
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
export function paintAimed(ctx, at, tile, building, look, angle, worn, kick = 0) {
  const { type, lvl } = building;
  const stage = buildingStage(type, lvl);
  const u = tile / 16;
  const { tiles, up, pivot, turned } = shapeOf(type);
  const [left, top] = [at.x - (tiles * tile) / 2, at.y - (tiles * tile) / 2];
  const above = top - (up / 32) * tile;
  ctx.drawImage(fine(decay(socketSprite(type, look, stage), worn)), left, above, tiles * tile, (tiles + up / 32) * tile);
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [px, py] = [left + (pivot[0] / 32) * tile, above + (pivot[1] / 32) * tile];
  const [x, y] = [px - sin * kick * u, py + cos * kick * u];
  const size = (turned / 32) * tile;
  // Ein Startdeck liegt flach und dreht sich nicht.
  ctx.drawImage(fine(decay(headSprite(type, look, stage, look === DECK_LOOK ? 0 : angle), worn)), x - size / 2, y - size / 2, size, size);
  // Das Stufenschild zuletzt, sonst übermalt es der Turm.
  if (lvl > 0) drawLevel(ctx, building, left, top, tile);
  const reach = look === DECK_LOOK ? 0 : tile * tiles * REACH[type];
  return { x: x + sin * reach, y: y - cos * reach };
}

/** Köpfe aller Geschütze, die gerade nicht kämpfen. Die anderen zeichnet drawBattle. */
export function idleTurrets(scene) {
  const { state, world, camera, faction, now } = scene;
  if (camera.tile < NEAR) return [];
  const groups = battlesAt(scene);
  const busy = new Set(groups.flatMap((group) => engaged(group).map(({ gun }) => `${gun.rects[0].x}/${gun.rects[0].y}`)));
  const out = powerless(state);
  const turrets = (place, kind, dim) =>
    place.buildings
      .filter((b) => b.lvl > 0 && canAim(b.type) && !busy.has(`${place.x + b.x}/${place.y + b.y}`))
      .map((b) => {
        const { w, h } = BUILDINGS[b.type];
        const [x, y] = [place.x + b.x + w / 2, place.y + b.y + h / 2];
        const foes = groups.map((group) => raiderPoint(group)).map((p) => ({ ...p, far: Math.hypot(p.x - x, deltaY(world, y, p.y)) }));
        const foe = foes.filter((p) => p.far <= NOTICE).sort((p, q) => p.far - q.far)[0];
        // Sonst schaut es nach außen und schwenkt langsam.
        const rest = Math.atan2(b.x + w / 2 - place.w / 2, -(b.y + h / 2 - place.h / 2)) + Math.sin(now / 4000 + b.id) * 0.7;
        // Ohne Strom so dunkel wie das Gebäudebild darunter.
        const worn = { stage: stageAt(state, `${kind}:${b.id}`), dim: kind === 'base' && out.has(b.id) ? 2 : dim, seed: b.id };
        return {
          x,
          y,
          paint: (ctx, at, { tile }) => paintAimed(ctx, at, tile, b, faction, foe ? angleTo(world, x, y, foe) : rest, worn),
        };
      });
  // Von hinten nach vorn, wie die Gebäude darunter.
  return [
    ...turrets({ ...state.base, ...homePlot(state, world) }, 'base', dimOf(state.homeSupply.energy)),
    ...outpostsOf(state).flatMap((post) => turrets(post, 'post', dimOf(supplyOf(state, post)))),
  ].sort((a, b) => a.y - b.y);
}
