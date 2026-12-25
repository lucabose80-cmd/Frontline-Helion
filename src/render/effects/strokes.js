// Harte Pixel für Kampfbilder: Klötzchen, Linien, Ringe, Scheiben, Explosionen. u ist ein Grafik-Pixel auf dem Bildschirm.

export const LINE = '#04060b';

export const box = (ctx, color, x, y, w, h = w) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.ceil(w), Math.ceil(h));
};

export const mix = (a, b, share) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });

/** Eine Linie aus Klötzchen vom Anteil begin bis end. shift(t) verschiebt quer zur Richtung. */
export function ray(ctx, color, from, to, size, begin = 0, end = 1, shift = () => 0) {
  const length = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
  const [nx, ny] = [-(to.y - from.y) / length, (to.x - from.x) / length];
  for (let d = begin * length; d <= end * length; d += size) {
    const p = mix(from, to, d / length);
    const s = shift(d / length);
    box(ctx, color, p.x + nx * s, p.y + ny * s, size + 1);
  }
}

/** Der Punkt far Pixel von from auf to zu, aber nie dahinter. */
export function toward(from, to, far) {
  return mix(from, to, Math.min(1, far / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y))));
}

/** Ein Geschoss auf dem Weg: ein kurzer gerader Strich, share ab 0 unterwegs, ab 1 angekommen. */
export function bolt(ctx, from, to, share, length, size, [glow, core]) {
  if (share <= 0 || share >= 1) return;
  const tail = Math.max(0, share - length / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)));
  ray(ctx, glow, from, to, size, tail, share);
  ray(ctx, core, from, to, Math.max(1, size / 3), tail, share);
}

/** Klötzchen im Kreis um eine Stelle. */
export function ring(ctx, color, at, radius, size, count, turn = 0) {
  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * Math.PI * 2;
    box(ctx, color, at.x + Math.cos(angle) * radius, at.y + Math.sin(angle) * radius, size);
  }
}

/** Vierzackiger Stern. */
export function star(ctx, at, size, u, colors) {
  colors.forEach((color, n) => {
    const s = size - n * 2 * u;
    if (s <= 0) return;
    box(ctx, color, at.x, at.y, s * 2, Math.max(u, (3 - n) * u));
    box(ctx, color, at.x, at.y, Math.max(u, (3 - n) * u), s * 2);
  });
}

/** Gefüllte flache Scheibe aus Zeilen, für Schatten am Boden. */
export function pool(ctx, color, at, rx, ry, u) {
  for (let y = -ry; y <= ry; y += u) box(ctx, color, at.x, at.y + y, 2 * rx * Math.sqrt(1 - (y / ry) ** 2), u + 1);
}

/** Kleine Kampfdrohne von Ferron. */
export function drone(ctx, x, y, u, beat) {
  box(ctx, LINE, x, y, 7 * u, 5 * u);
  box(ctx, '#b9a58a', x, y, 5 * u, 3 * u);
  box(ctx, '#ff4040', x, y, 2 * u, u);
  box(ctx, beat % 2 ? '#dbe4f0' : '#6f604c', x - 4 * u, y - 2 * u, 3 * u, u);
  box(ctx, beat % 2 ? '#6f604c' : '#dbe4f0', x + 4 * u, y - 2 * u, 3 * u, u);
}

/** Höhe eines Wurfs in Pixeln. */
export const lob = (from, to, share) => Math.sin(share * Math.PI) * Math.max(24, Math.hypot(to.x - from.x, to.y - from.y) * 0.35);
