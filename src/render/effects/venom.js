import { sculptor } from '../sculpt.js';

// Gespienes Gift, 32 Bildpunkte je Kachel: ein zäher Batzen mit Glanz und Schweif in Flugrichtung,
// Tropfen dahinter, beim Aufschlag ein Platscher, der als Lache verläuft. Jedes Bild nur einmal gerechnet.

const GIFT = ['#2f5212', '#4f8a1b', '#79bd2b', '#a6e34a', '#d4fa7c'];
const SHINE = '#f6ffd0';
const DIRS = 16;
/** Halbmesser des Batzens in Bildpunkten: Boss, gewöhnliche Tiere. */
export const BOSS_VENOM = 9;
export const BEAST_VENOM = 5;

const cache = new Map();

/** draw(s) auf ein Raster der Kantenlänge size, als Canvas. */
function sprite(key, size, draw) {
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const s = sculptor(size);
    draw(s);
    s.into({
      set(color, x, y) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      },
    });
    cache.set(key, canvas);
  }
  return cache.get(key);
}

/** Der Batzen im Flug, dir: Richtung in Sechzehnteln, wobble 0 oder 1. */
function glob(r, dir, wobble) {
  const size = Math.ceil(r * 6) + 4;
  return sprite(`glob/${r}/${dir}/${wobble}`, size, (s) => {
    const angle = (dir / DIRS) * Math.PI * 2;
    const [fx, fy] = [Math.cos(angle), Math.sin(angle)];
    const mid = size / 2;
    /** along nach vorn, side quer dazu. */
    const at = (along, side) => [mid + fx * along - fy * side, mid + fy * along + fx * side];
    const bend = wobble ? 0.25 : -0.25;
    s.limb(GIFT.slice(0, 4), [[...at(0, 0), r * 0.82], [...at(-r * 1.3, r * bend), r * 0.45], [...at(-r * 2.4, -r * bend), 0.7]]);
    s.blob(GIFT, ...at(0, 0), r * (wobble ? 1.08 : 0.96), r * (wobble ? 0.94 : 1.06), { rough: 0.14 });
    s.blob(GIFT.slice(1), ...at(r * 0.35, r * (wobble ? 0.35 : -0.35)), r * 0.6, r * 0.55);
    // Blasen und Glanz
    s.blob(GIFT.slice(0, 2), ...at(-r * 0.2, r * 0.35), r * 0.22, r * 0.22);
    const shine = Math.max(1, Math.round(r / 4));
    s.rect(SHINE, mid - r * 0.45, mid - r * 0.55, shine, shine);
    s.dot(SHINE, mid - r * 0.45 + shine + 1, mid - r * 0.55 - 1);
  });
}

/** Ein einzelner Tropfen. */
const drop = (r) => sprite(`drop/${r}`, Math.ceil(r * 2) + 4, (s) => {
  const mid = Math.ceil(r) + 2;
  s.blob(GIFT, mid, mid, r, r);
  if (r >= 2) s.dot(SHINE, mid - r * 0.4, mid - r * 0.4);
});

/** Aufschlag, stage 0 bis 4: Krone aus Spritzern, dann verlaufende Lache. */
function splash(r, stage) {
  const size = r * 8;
  return sprite(`splash/${r}/${stage}`, size, (s) => {
    const [cx, cy] = [size / 2, size / 2];
    const spread = [1.2, 1.9, 2.4, 2.7, 2.9][stage];
    // Lache mit ausgefransten Rändern
    s.blob(GIFT.slice(0, 4), cx, cy + r * 0.45, r * spread * 0.62, r * spread * 0.3, { rough: 0.3, bias: -0.05 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      s.blob(GIFT.slice(0, 4), cx + Math.cos(a) * r * spread * 0.55, cy + r * 0.45 + Math.sin(a) * r * spread * 0.24, r * 0.34, r * 0.22);
    }
    if (stage > 2) {
      s.dot(SHINE, cx - r * 0.6, cy + r * 0.3);
      if (stage === 3) s.blob(GIFT.slice(2), cx + r * 0.4, cy + r * 0.2, r * 0.2, r * 0.2);
      return;
    }
    // Die Wucht des Aufschlags: ein flacher Klatsch in der Mitte, Tropfen fliegen im Bogen weg und fallen
    if (stage === 0) s.blob(GIFT, cx, cy, r * 1.35, r * 0.85, { rough: 0.45 });
    if (stage === 1) s.blob(GIFT.slice(1), cx, cy + r * 0.25, r * 1.2, r * 0.45, { rough: 0.4 });
    const reach = [1.55, 2.4, 3.1][stage];
    const lift = [0.9, 1.5, 0.5][stage];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const high = [1.2, 0.7, 1, 0.55, 1.25, 0.8, 0.9, 0.6, 1.1][i];
      const x = cx + Math.cos(a) * r * reach * (0.75 + high * 0.25);
      const y = cy + Math.sin(a) * r * reach * 0.4 - r * lift * high;
      const w = r * (0.16 + high * 0.14) * (1 - stage * 0.2);
      // Jeder Tropfen zieht einen kurzen Faden zurück zur Mitte.
      s.limb(GIFT.slice(1), [[x - Math.cos(a) * w * (stage < 2 ? 3 : 0.5), y + (stage < 2 ? w * 1.4 : -w * 1.8), 0.6], [x, y, Math.max(1, w)]]);
    }
  });
}

/** Ein Bildpunkt des Gifts in CSS-Pixeln, eine ganze Zahl Gerätepixel. */
function unitOf(ctx, tile) {
  const ratio = ctx.getTransform().a || 1;
  return Math.max(1, Math.round((Math.max(tile, 12) * ratio) / 32)) / ratio;
}

function paint(ctx, image, x, y, unit) {
  const size = image.width * unit;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}

/**
 * Speien von from nach to. beat: Bild seit dem Ausstoß, bis flight fliegt es im Bogen, danach der
 * Aufschlag. r: BOSS_VENOM oder BEAST_VENOM, arc: Höhe des Bogens in CSS-Pixeln.
 */
export function paintVenom(ctx, { from, to, tile, beat, flight, r, arc }) {
  const unit = unitOf(ctx, tile);
  const spot = (share) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share - Math.sin(share * Math.PI) * arc });
  if (beat < flight) {
    const share = (beat + 1) / (flight + 1);
    const [here, ahead] = [spot(share), spot(share + 0.04)];
    // Tropfen, die hinterherhängen und absacken
    for (const [back, size] of [[0.3, 0.34], [0.2, 0.42], [0.12, 0.5]]) {
      if (share - back <= 0) continue;
      const p = spot(share - back);
      paint(ctx, drop(Math.max(1, Math.round(r * size))), p.x + ((beat + back * 100) % 3 - 1) * unit, p.y + back * 20 * unit, unit);
    }
    const dir = (Math.round((Math.atan2(ahead.y - here.y, ahead.x - here.x) / (Math.PI * 2)) * DIRS) + DIRS) % DIRS;
    paint(ctx, glob(r, dir, beat % 2), here.x, here.y, unit);
    return;
  }
  const stage = beat - flight;
  if (stage > 4) return;
  const alpha = ctx.globalAlpha;
  if (stage === 4) ctx.globalAlpha = alpha * 0.55;
  paint(ctx, splash(r, stage), to.x, to.y, unit);
  ctx.globalAlpha = alpha;
}
