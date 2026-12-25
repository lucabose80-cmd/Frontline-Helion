import { BUILDINGS } from '../../game/buildings.js';
import { buildingStage } from '../stages.js';
import { ART_TILE, buildingSprite } from '../buildingArt.js';
import { demoFrame } from './battle.js';
import { figurePosition, STEPS_PER_TILE } from './crowd.js';
import { beastKind, beastPose, beastSprite } from './beast.js';
import { BEASTS } from './beastArt.js';
import { FACTIONS, figureSprite, FINE, paintFigure } from './sprites.js';

/** Rand der Figuren-Ebene um das Baufeld, in Grafik-Pixeln. Oben Platz für die Angreifer. */
export const LAYER_PAD = { x: 8, top: 3 * STEPS_PER_TILE, bottom: 8 };

function dots(ctx, color, list) {
  ctx.fillStyle = color;
  for (const [x, y, size = 1] of list) ctx.fillRect(x, y, size, size);
}

function drawFigure(ctx, crowd, figure, faction, frame) {
  const { x, y } = figurePosition(crowd, figure);
  const walking = figure.path.length > 0 && figure.cheer === 0;
  const beat = (frame + figure.id * 3) >> 1;
  let pose = beat % 9 === 0 ? 'idle' : 'stand';
  if (walking) pose = `walk${beat % 4}`;
  else if (figure.working) pose = (beat >> 1) % 2 ? 'build0' : 'build1';
  const role = figure.role === 'crew' ? 'builder' : figure.id % 3 === 0 ? 'resident2' : 'resident';
  const lift = figure.cheer > 0 ? figure.cheer % 2 : 0;
  paintFigure(ctx, figureSprite(faction, pose, figure.left, role), x, y + 1 - lift, 1);
}

/**
 * Zeichnet alle Figuren. demo ist null oder der Schritt der Kampf-Vorführung:
 * Dann sind die Bewohner in den Gebäuden und nur Wachen und Kreaturen zu sehen.
 */
export function drawFigures(ctx, { crowd, faction, frame, demo }) {
  const width = crowd.graph.w * STEPS_PER_TILE;
  const { accent } = FACTIONS[faction];
  ctx.save();
  ctx.scale(FINE, FINE);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(LAYER_PAD.x, LAYER_PAD.top);

  if (demo === null) {
    // Weiter unten stehende verdecken die oberen.
    const order = crowd.figures.filter((f) => !f.hidden).sort((a, b) => figurePosition(crowd, a).y - figurePosition(crowd, b).y);
    for (const figure of order) drawFigure(ctx, crowd, figure, faction, frame);
  } else {
    const scene = demoFrame(demo, width);
    const step = (demo >> 1) % 2 ? 'walkA' : 'walkB';
    for (const b of scene.beasts) {
      const kind = beastKind(0, b.n);
      const image = beastSprite(kind, beastPose(kind, b.moving ? 'walk' : 'look', demo + b.n), b.n % 2 === 1);
      const size = BEASTS[kind].size;
      ctx.drawImage(image, b.x - Math.floor(size / 2), b.y - size + 1, size, size);
    }
    for (const g of scene.guards) paintFigure(ctx, figureSprite(faction, g.moving ? step : 'shoot', false, 'guard'), g.x, g.y + 1, 1);
    ctx.lineWidth = 1;
    for (const shot of scene.shots) {
      ctx.strokeStyle = shot.own ? accent : '#ff6b81';
      ctx.beginPath();
      ctx.moveTo(shot.from.x + 0.5, shot.from.y);
      ctx.lineTo(shot.to.x + 0.5, shot.to.y);
      ctx.stroke();
    }
    for (const { x, y, age } of scene.bursts) {
      const r = 1 + age;
      dots(ctx, age < 4 ? '#fff' : accent, [
        [x - r, y], [x + r, y], [x, y - r], [x, y + r], [x - 1, y - 1, age < 3 ? 3 : 1],
      ]);
    }
  }

  // Kurzer Lichtblitz, wenn etwas fertig wird.
  if (crowd.flash) {
    const { building, age } = crowd.flash;
    const { w, h } = BUILDINGS[building.type];
    // Beim Start des Verschmelzens: Die Teile schieben sich von außen zusammen.
    const apart = Math.max(0, 6 - age) * 2;
    if (building.merging && apart) {
      ctx.globalAlpha = 0.85;
      for (const part of building.parts) {
        const size = BUILDINGS[part.type];
        const out = (at, length, whole) => Math.sign(at * 2 + length - whole) * apart;
        ctx.drawImage(
          buildingSprite(part.type, accent, buildingStage(part.type, building.lvl)),
          (building.x + part.dx) * ART_TILE + out(part.dx, size.w, w),
          (building.y + part.dy) * ART_TILE + out(part.dy, size.h, h),
        );
      }
    }
    ctx.globalAlpha = Math.max(0, 0.8 - age * 0.1);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      building.x * STEPS_PER_TILE - age,
      building.y * STEPS_PER_TILE - age,
      w * STEPS_PER_TILE + 2 * age,
      h * STEPS_PER_TILE + 2 * age,
    );
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
