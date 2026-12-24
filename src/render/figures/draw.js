import { BUILDINGS } from '../../game/buildings.js';
import { buildingStage } from '../stages.js';
import { ART_TILE, buildingSprite } from '../buildingArt.js';
import { demoFrame } from './battle.js';
import { figurePosition, STEPS_PER_TILE } from './crowd.js';
import { beastKind, beastPose, beastSprite } from './beast.js';
import { FACTIONS, figureSprite, FIGURE_H, FIGURE_W } from './sprites.js';

/** Rand der Figuren-Ebene um das Baufeld, in Grafik-Pixeln. Oben Platz für die Angreifer. */
export const LAYER_PAD = { x: 8, top: 3 * STEPS_PER_TILE, bottom: 8 };

function sprite(ctx, image, x, y) {
  ctx.drawImage(image, x - Math.floor(image.width / 2), y - image.height + 1);
}

function dots(ctx, color, list) {
  ctx.fillStyle = color;
  for (const [x, y, size = 1] of list) ctx.fillRect(x, y, size, size);
}

function drawFigure(ctx, crowd, figure, faction, frame) {
  const { x, y } = figurePosition(crowd, figure);
  const walking = figure.path.length > 0 && figure.cheer === 0;
  const beat = (frame + figure.id * 3) >> 1;
  let pose = 'stand';
  if (walking) pose = beat % 2 ? 'walkA' : 'walkB';
  else if (figure.working) pose = (beat >> 1) % 2 ? 'buildA' : 'buildB';
  let lift = figure.cheer > 0 ? figure.cheer % 2 : 0;
  if (FACTIONS[faction].hover) lift += 1 + ((frame + figure.id * 5) % 8 < 4 ? 1 : 0);
  sprite(ctx, figureSprite(faction, pose, figure.left), x, y - lift);
  // Funken, wenn das Werkzeug unten ist.
  if (pose === 'buildB') {
    const side = figure.left ? -1 : 1;
    const spread = (frame + figure.id) % 3;
    dots(ctx, spread ? '#ffe45c' : '#fff', [
      [x + side * (4 + spread), y - 3 - lift],
      [x + side * 4, y - 5 - spread - lift],
    ]);
  }
}

/**
 * Zeichnet alle Figuren. demo ist null oder der Schritt der Kampf-Vorführung:
 * Dann sind die Bewohner in den Gebäuden und nur Wachen und Kreaturen zu sehen.
 */
export function drawFigures(ctx, { crowd, faction, frame, demo }) {
  const width = crowd.graph.w * STEPS_PER_TILE;
  const { accent } = FACTIONS[faction];
  ctx.save();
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
      sprite(ctx, beastSprite(kind, beastPose(kind, b.moving ? 'walk' : 'look', demo + b.n), b.n % 2 === 1), b.x, b.y);
    }
    for (const g of scene.guards) sprite(ctx, figureSprite(faction, g.moving ? step : 'shoot', false), g.x, g.y);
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
