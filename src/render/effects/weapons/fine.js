import { shade } from '../../baseTowers.js';
import { LINE, sheet } from '../../factions/sheet.js';

// Werkzeug für Waffenbilder in der Feinheit der Türme und Figuren: ein feiner Pixel ist f = u / 2
// (32 je Kachel). Geschosse sind gezeichnete Sprites mit Kontur und Kantenlicht, die sich in die
// Flugrichtung drehen. Alles nur über fillRect, ohne Canvas-Zwischenspeicher.

export { LINE };

export const mix = (a, b, share) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Feste Streuung je Nummer, 0 bis 1. */
export const noise = (i, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Richtung von a nach b: 0 = oben, im Uhrzeigersinn. */
export const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y);

/** Punkt ahead feine Pixel in Richtung angle und aside quer dazu (rechts). */
export const offset = (at, angle, f, ahead, aside = 0) => ({
  x: at.x + (Math.sin(angle) * ahead + Math.cos(angle) * aside) * f,
  y: at.y + (-Math.cos(angle) * ahead + Math.sin(angle) * aside) * f,
});

/** Quadratische Kurve. side: seitlicher Bauch als Anteil der Strecke. */
export function curve(a, b, side, t, high = 0) {
  const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * side, y: (a.y + b.y) / 2 + (b.x - a.x) * side - high };
  return mix(mix(a, c, t), mix(c, b, t), t);
}

/** Rechteck aus w × h feinen Pixeln ab (x, y), auf ganze Bildschirmpixel, damit Durchscheinendes nicht streift. */
function block(ctx, x, y, w, h, f) {
  const [left, top] = [Math.round(x), Math.round(y)];
  ctx.fillRect(left, top, Math.max(1, Math.round(x + w * f) - left), Math.max(1, Math.round(y + h * f) - top));
}

export function dot(ctx, color, x, y, f, w = 1, h = w) {
  ctx.fillStyle = color;
  block(ctx, Math.round((x - (w * f) / 2) / f) * f, Math.round((y - (h * f) / 2) / f) * f, Math.round(w) || 1, Math.round(h) || 1, f);
}

/** Runde Scheibe mit Radius r (feine Pixel), squash staucht sie zum Boden. */
export function disc(ctx, color, at, r, f, squash = 1) {
  const high = Math.round(r * squash);
  if (r < 0.5) return;
  ctx.fillStyle = color;
  const [cx, cy] = [Math.round(at.x / f), Math.round(at.y / f)];
  for (let row = -high; row <= high; row++) {
    const wide = Math.round(r * Math.sqrt(Math.max(0, 1 - (row / (high + 0.5)) ** 2)));
    if (wide > 0) block(ctx, (cx - wide) * f, (cy + row) * f, wide * 2, 1, f);
  }
}

/** Weiches Leuchten aus drei durchscheinenden Scheiben. rgb: "r,g,b". */
export function glow(ctx, rgb, at, r, f, strength = 1) {
  for (const [size, alpha] of [[1, 0.13], [0.66, 0.2], [0.36, 0.34]]) disc(ctx, `rgba(${rgb},${(alpha * strength).toFixed(3)})`, at, r * size, f);
}

/** Linie entlang point(t) von t0 bis t1, Breite width(t) in feinen Pixeln. */
export function stroke(ctx, color, point, t0, t1, width, f) {
  if (t1 <= t0) return;
  const [a, m, b] = [point(t0), point((t0 + t1) / 2), point(t1)];
  const long = (Math.hypot(m.x - a.x, m.y - a.y) + Math.hypot(b.x - m.x, b.y - m.y)) / f;
  const steps = Math.max(2, Math.ceil(long));
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const w = width((t - t0) / (t1 - t0), t);
    if (w < 0.4) continue;
    const p = point(t);
    if (w >= 3) {
      dot(ctx, color, p.x, p.y, f, w, Math.max(1, w - 2));
      dot(ctx, color, p.x, p.y, f, Math.max(1, w - 2), w);
    } else dot(ctx, color, p.x, p.y, f, Math.max(1, Math.round(w)));
  }
}

export const line = (ctx, color, a, b, width, f, taper = false) =>
  stroke(ctx, color, (t) => mix(a, b, t), 0, 1, taper ? (t) => Math.max(1, width * t) : () => width, f);

/** Ring aus feinen Pixeln, flach mit squash. */
export function ringFine(ctx, color, at, r, f, { squash = 1, size = 1, turn = 0, gaps = 0 } = {}) {
  const count = Math.max(8, Math.ceil(r * 5));
  for (let i = 0; i < count; i++) {
    if (gaps && Math.floor((i / count) * gaps * 2) % 2) continue;
    const angle = turn + (i / count) * Math.PI * 2;
    dot(ctx, color, at.x + Math.cos(angle) * r * f, at.y + Math.sin(angle) * r * squash * f, f, size);
  }
}

/** Sprite zum Drehen: paint(g) zeichnet auf w × w Pixel, Spitze nach oben. */
export function makeSprite(w, paint) {
  const g = sheet(w, w);
  paint(g);
  return { w, cells: g.cells, turns: new Map() };
}

const TURNS = 24;

/** Zeilenläufe [x, y, Länge, Farbe] des gedrehten Sprites. */
function runsOf(sprite, turn) {
  if (!sprite.turns.has(turn)) {
    const { w, cells } = sprite;
    const angle = (turn / TURNS) * 2 * Math.PI;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const turned = shade(cells.map((_, n) => {
      const [dx, dy] = [(n % w) + 0.5 - w / 2, Math.floor(n / w) + 0.5 - w / 2];
      const [i, j] = [Math.floor(w / 2 + dx * cos + dy * sin), Math.floor(w / 2 - dx * sin + dy * cos)];
      return i >= 0 && j >= 0 && i < w && j < w ? cells[j * w + i] : null;
    }), w);
    const runs = [];
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const color = turned[y * w + x];
        if (!color) continue;
        let len = 1;
        while (x + len < w && turned[y * w + x + len] === color) len++;
        runs.push([x, y, len, color]);
        x += len - 1;
      }
    }
    sprite.turns.set(turn, runs);
  }
  return sprite.turns.get(turn);
}

/** Zeichnet das Sprite mit der Mitte bei at, gedreht in Richtung angle. tint: einfarbiger Schemen. */
export function stamp(ctx, sprite, at, angle, f, scale = 1, tint = null) {
  const turn = ((Math.round((angle / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;
  const size = f * scale;
  const left = Math.round((at.x - (sprite.w * size) / 2) / f) * f;
  const top = Math.round((at.y - (sprite.w * size) / 2) / f) * f;
  for (const [x, y, len, color] of runsOf(sprite, turn)) {
    ctx.fillStyle = tint ?? color;
    block(ctx, left + x * size, top + y * size, len, 1, size);
  }
}

/** Funken: kurze Striche, die von at wegfliegen und fallen. age in Bildern. */
export function sparks(ctx, at, age, f, { count = 10, speed = 5, seed = 0, colors, fall = 0.6 }) {
  for (let i = 0; i < count; i++) {
    const angle = noise(seed + i, 1) * Math.PI * 2;
    const v = speed * (0.5 + noise(seed + i, 2));
    const place = (t) => ({ x: at.x + Math.cos(angle) * v * t * f, y: at.y + (Math.sin(angle) * v * t * 0.7 + fall * t * t) * f });
    stroke(ctx, colors[i % colors.length], place, Math.max(0, age - 0.8), age + 0.2, (t) => 0.6 + t, f);
  }
}

/** Rauchballen mit hellem Rand oben links. fade 0 bis 1. */
export function puff(ctx, at, r, f, fade = 1, [dark, light] = ['92,88,104', '150,146,160']) {
  disc(ctx, `rgba(${dark},${(0.55 * fade).toFixed(3)})`, at, r, f, 0.85);
  disc(ctx, `rgba(${light},${(0.5 * fade).toFixed(3)})`, { x: at.x - r * 0.22 * f, y: at.y - r * 0.25 * f }, r * 0.6, f, 0.8);
}
