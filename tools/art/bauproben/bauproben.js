// Testbilder der Bauanimationen: nur zum Ansehen, nicht Teil der App. Start: npx vite, dann
// /tools/art/bauproben/  (Aufnahme als GIF: aufnehmen.mjs).
import { FACTIONS } from '../../../src/render/figures/sprites.js';
import { buildingSprite } from '../../../src/render/buildingArt.js';
import { fine } from '../../../src/render/fine.js';
import { groundPixels, PLATES } from '../../../src/render/ground.js';
import { spriteOf } from '../../../src/render/groundArt.js';
import { factionName } from '../../../src/game/names.js';
import { paintSite } from '../../../src/render/works/site.js';
import { paintFill, paintRock, pieces } from '../../../src/render/works/clear.js';

const [W, TOP, BOTTOM, SCALE] = [160, 144, 96, 5];
const HEAD = 16;

/** Bodenstück wie im Spiel: 16 Pixel je Kachel, doppelt vergrößert. */
function ground(look, w, h, water, ox) {
  const px = 16;
  const cw = Math.ceil(w / 32) + 1;
  const ch = Math.ceil(h / 32) + 1;
  const out = groundPixels({ typeAt: (x, y) => (water && x === ox + water[0] && y === water[1] ? 'water' : 'ground'), left: ox, top: 0, w: cw, h: ch, plate: PLATES[look] });
  const small = Object.assign(document.createElement('canvas'), { width: cw * px, height: ch * px });
  small.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.buffer), cw * px, ch * px), 0, 0);
  const big = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = big.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, cw * px * 2, ch * px * 2);
  return big;
}

const stages = {};
function stage(look) {
  if (stages[look]) return stages[look];
  const image = fine(buildingSprite('smelter', FACTIONS[look].accent, 0));
  const rock = fine(spriteOf('fels0'));
  return (stages[look] = {
    image,
    floor: ground(look, W, TOP, null, 0),
    rockFloor: ground(look, 80, BOTTOM, null, 7),
    wet: ground(look, 80, BOTTOM, [1, 1], 20),
    dry: ground(look, 80, BOTTOM, null, 20),
    broken: pieces(rock),
  });
}

const canvas = Object.assign(document.createElement('canvas'), { width: W * SCALE, height: (HEAD + TOP + BOTTOM) * SCALE });
document.body.append(canvas);
const out = canvas.getContext('2d');
const frameCanvas = Object.assign(document.createElement('canvas'), { width: W, height: HEAD + TOP + BOTTOM });
const ctx = frameCanvas.getContext('2d');

const label = (text, x, y, size = 8, color = '#e8fbff', align = 'left') => {
  out.font = `bold ${size * SCALE}px system-ui, sans-serif`;
  out.textAlign = align;
  out.textBaseline = 'middle';
  out.lineWidth = SCALE * 2;
  out.strokeStyle = '#04060b';
  out.strokeText(text, x * SCALE, y * SCALE);
  out.fillStyle = color;
  out.fillText(text, x * SCALE, y * SCALE);
};

/** n: Bildnummer 0 bis FRAMES - 1. */
window.FRAMES = 90;
window.paint = (look, n) => {
  const s = stage(look);
  const share = Math.min(1, n / 72);
  const done = Math.max(0, Math.min(1, (n - 72) / 12));
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#04060b';
  ctx.fillRect(0, 0, W, HEAD + TOP + BOTTOM);
  ctx.save();
  ctx.translate(0, HEAD);
  ctx.drawImage(s.floor, 0, 0);
  paintSite(ctx, { faction: look, image: s.image, X: 48, Y: 58, share, done, frame: n, accent: FACTIONS[look].accent });
  ctx.translate(0, TOP);
  ctx.drawImage(s.rockFloor, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 80, BOTTOM);
  ctx.clip();
  paintRock(ctx, look, { X: 16, Y: 30, broken: s.broken, share, frame: n });
  ctx.restore();
  ctx.translate(80, 0);
  ctx.beginPath();
  ctx.rect(0, 0, 80, BOTTOM);
  ctx.clip();
  paintFill(ctx, look, { wet: s.wet, dry: s.dry, X: 32, Y: 32, share, frame: n });
  ctx.restore();
  ctx.fillStyle = '#04060b';
  ctx.fillRect(0, HEAD + TOP - 1, W, 2);
  ctx.fillRect(79, HEAD + TOP, 2, BOTTOM);
  out.imageSmoothingEnabled = false;
  out.drawImage(frameCanvas, 0, 0, W * SCALE, (HEAD + TOP + BOTTOM) * SCALE);
  label(FACTIONS[look].name, 6, HEAD / 2 + 0.5, 9, FACTIONS[look].accent);
  label(`Bauen: ${factionName(look, 'smelter') ?? 'Nanoschmelze'}`, W - 6, HEAD / 2 + 0.5, 7, '#e8fbff', 'right');
  label('Fels räumen', 40, HEAD + TOP + 7, 6, '#e8fbff', 'center');
  label('Wasser zuschütten', 120, HEAD + TOP + 7, 6, '#e8fbff', 'center');
  return canvas.toDataURL('image/jpeg', 0.93);
};
window.ready = true;
