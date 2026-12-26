// Gemeinsames für die Bauanimationen (Testbilder, noch nicht ins Spiel eingebaut). Alles in feinen Pixeln,
// 32 je Kachel. Keine Zufallszahlen: Streuung kommt aus hash(), damit jedes Bild gleich rechnet.

export const LINE = '#04060b';

export const hash = (a, b = 0, c = 0) => {
  let v = Math.imul(a + 374761, 73856093) ^ Math.imul(b + 668265, 19349663) ^ Math.imul(c + 1274, 83492791);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Anteil von t innerhalb von [a, b]. */
export const span = (t, a, b) => clamp((t - a) / (b - a));

export const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export const rect = (ctx, color, x, y, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Linie aus harten Pixeln. */
export function line(ctx, color, x0, y0, x1, y1, size = 1) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) rect(ctx, color, lerp(x0, x1, i / n) - (size - 1) / 2, lerp(y0, y1, i / n) - (size - 1) / 2, size, size);
}

/** Gefüllte Ellipse aus Zeilen. */
export function oval(ctx, color, x, y, rx, ry) {
  for (let dy = -Math.floor(ry); dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.3)) ** 2)));
    rect(ctx, color, x - w, y + dy, 2 * w + 1, 1);
  }
}

export const shadow = (ctx, x, y, rx, ry = rx / 3, alpha = 0.45) => {
  ctx.globalAlpha = alpha;
  oval(ctx, '#000000', x, y, rx, ry);
  ctx.globalAlpha = 1;
};

/** Funkenregen um eine Stelle. */
export function sparks(ctx, x, y, frame, seed, colors, count = 6, reach = 9) {
  for (let i = 0; i < count; i++) {
    const age = (frame + Math.floor(hash(seed, i) * 8)) % 8;
    const turn = hash(seed, i, Math.floor((frame + hash(seed, i) * 8) / 8)) * Math.PI;
    const far = (age / 8) * reach;
    rect(ctx, colors[i % colors.length], x + Math.cos(turn) * far, y - Math.sin(turn) * far + (age * age) / 14, age < 3 ? 2 : 1, 1);
  }
}

/** Staubwolke, die aufsteigt und vergeht. share 0 bis 1. */
export function dust(ctx, x, y, share, color = '#8b8478', size = 7) {
  if (share <= 0 || share >= 1) return;
  for (let i = 0; i < 6; i++) {
    const dx = (hash(i, 3) - 0.5) * 2 * size * (0.4 + share);
    const dy = -hash(i, 5) * size * share;
    ctx.globalAlpha = 0.55 * (1 - share);
    oval(ctx, color, x + dx, y + dy, 2 + share * 3 * hash(i, 7), 2 + share * 2);
  }
  ctx.globalAlpha = 1;
}
