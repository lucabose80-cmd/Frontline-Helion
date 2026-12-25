import { fine } from './fine.js';
import { grid } from './siteArt.js';

// Fundamente und Schatten unter Gebäuden, Mauer und Tore um ein Baufeld. Je Fraktion eigen, 16 Grafik-Pixel je
// Kachel. Die Mauer steht ganz außerhalb des Baufelds und verdeckt deshalb nichts, was darin gebaut ist.

const LINE = '#0a0e17';
const PX = 16;

const cache = new Map();
function remember(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

/** Canvas w × h aus einer Zeichnung: draw(rect), rect(color, x, y, w, h). */
function canvas(w, h, draw) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  const ctx = image.getContext('2d');
  draw((color, x, y, rw, rh) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, rw, rh);
  }, ctx);
  return image;
}

const hash = (a, b) => {
  const v = Math.imul(a + 17, 73856093) ^ Math.imul(b + 31, 19349663);
  return ((v ^ (v >>> 13)) >>> 0) % 97;
};

/** Farben des Fundaments: Fläche, helle und dunkle Kante, Licht an den Ecken. */
const SLAB = {
  aurora: { top: '#4b5a78', light: '#7f93b3', side: '#2b3650', lamp: '#4fe3ff' },
  ferron: { top: '#4a4139', light: '#7a6a56', side: '#2a2420', lamp: '#ff4040' },
  vanta: { top: '#241c3a', light: '#43346b', side: '#130e22', lamp: '#8d5fd6' },
  kael: { top: '#4a4f45', light: '#727a62', side: '#272b24', lamp: '#ff9a2e' },
};

/** Fundament für w × h Kacheln, ringsum ein Pixel frei. */
export const slabImage = (look, w, h) =>
  remember(`slab/${look}/${w}/${h}`, () => {
    const { top, light, side, lamp } = SLAB[look];
    const [W, H] = [w * PX, h * PX];
    return fine(canvas(W, H, (rect) => {
      rect(LINE, 0, 0, W, H);
      rect(top, 1, 1, W - 2, H - 4);
      rect(light, 1, 1, W - 2, 1);
      rect(light, 1, 1, 1, H - 4);
      rect(side, 1, H - 3, W - 2, 2);
      // Fugen zwischen den Platten
      for (let x = PX; x < W; x += PX) rect(side, x, 2, 1, H - 5);
      for (let y = PX; y < H - 3; y += PX) rect(side, 2, y, W - 3, 1);
      if (look === 'kael') for (let x = 1; x < W - 1; x++) if ((x >> 1) % 4 < 2) rect('#a8742a', x, H - 3, 1, 1);
      if (look === 'vanta') for (let x = 2; x < W - 2; x += 3) if (hash(x, W) % 3 === 0) rect(LINE, x, H - 4, 2, 2);
      for (const [x, y] of [[1, 1], [W - 3, 1], [1, H - 5], [W - 3, H - 5]]) rect(lamp, x, y, look === 'aurora' ? 2 : 1, 1);
    }));
  });

/** Steg für Bauten im Wasser: vier Pfähle mit Kragen, dazwischen bleibt das Wasser zu sehen. */
export const pierImage = (look) =>
  remember(`pier/${look}`, () => {
    const { top, light, side, lamp } = SLAB[look];
    return fine(canvas(PX, PX, (rect) => {
      for (const y of [2, 11]) {
        rect(LINE, 1, y - 1, 14, 5);
        rect(top, 2, y, 12, 2);
        rect(light, 2, y, 12, 1);
        rect(side, 2, y + 2, 12, 1);
      }
      for (const x of [1, 12]) {
        rect(LINE, x - 1, 0, 5, 16);
        rect(top, x, 1, 3, 12);
        rect(light, x, 1, 1, 12);
        rect(side, x, 13, 3, 2);
        rect(lamp, x + 1, 1, 1, 1);
      }
      rect('#8fc4cc', 0, 15, 5, 1);
      rect('#8fc4cc', 11, 15, 5, 1);
    }));
  });

/** Schlagschatten von Gebäuden: nach rechts unten, vor dem Bild der Gebäude gezeichnet. s: Kachelgröße. */
export function drawShadow(ctx, { x, y, w, h }, s) {
  const u = s / PX;
  ctx.fillStyle = '#04060b80';
  ctx.fillRect((x + w) * s, y * s + 5 * u, 3 * u, h * s - 5 * u);
  ctx.fillRect(x * s + 4 * u, (y + h) * s, w * s - u, 3 * u);
}

/** Höhe der Mauer oben und unten und Breite an den Seiten, in Grafik-Pixeln. */
export const WALL = { high: 12, wide: 8 };

// Ein Stück Mauer quer (16 × 12, von vorn), eines längs (8 × 16, von oben gesehen) und der Eckpfosten (10 × 16).
const PIECES = {
  // Helle Lichtmauer mit durchgehendem Leuchtband
  aurora: {
    across({ rect }) {
      rect('#dfeaf6', 0, 1, 16, 2);
      rect('#9fb4cc', 0, 3, 16, 2);
      rect('#4a5a76', 0, 5, 16, 6);
      rect('#2f9cc4', 0, 7, 16, 1);
      rect('#4fe3ff', 2, 7, 10, 1);
      rect('#33415b', 15, 5, 1, 6);
    },
    down({ rect }) {
      rect('#dfeaf6', 1, 0, 2, 16);
      rect('#9fb4cc', 3, 0, 2, 16);
      rect('#4a5a76', 5, 0, 2, 16);
      rect('#4fe3ff', 3, 3, 1, 9);
      rect('#33415b', 1, 15, 6, 1);
    },
    post({ rect }) {
      rect('#eef6ff', 1, 1, 5, 14);
      rect('#9fb4cc', 6, 1, 3, 14);
      rect('#4fe3ff', 3, 4, 4, 4);
      rect('#ffffff', 4, 5, 2, 2);
      rect('#ffd34d', 1, 11, 8, 1);
    },
  },
  // Kein Mauerwerk: Pfosten, dazwischen angeschraubte Platten und ein roter Meldedraht
  ferron: {
    across({ rect }) {
      rect('#ff4040', 0, 3, 16, 1);
      rect('#8c7a60', 1, 5, 6, 5);
      rect('#6f604c', 9, 6, 6, 4);
      rect('#b9a58a', 1, 5, 6, 1);
      rect('#8595ad', 7, 1, 2, 10);
      rect('#dbe4f0', 7, 1, 1, 10);
    },
    down({ rect }) {
      rect('#ff4040', 2, 0, 1, 16);
      rect('#8c7a60', 3, 1, 3, 6);
      rect('#6f604c', 3, 9, 3, 6);
      rect('#dbe4f0', 2, 7, 4, 1);
      rect('#8595ad', 2, 8, 4, 1);
    },
    post({ rect, oval }) {
      rect('#8595ad', 3, 6, 4, 9);
      rect('#dbe4f0', 3, 6, 1, 9);
      oval('#8c7a60', 5, 4.5, 4, 3.5);
      oval('#b9a58a', 4.5, 4, 2.8, 2);
      rect('#ff4040', 3, 4, 4, 1);
    },
  },
  // Schwarze Splitter, die aus dem Boden wachsen
  vanta: {
    across({ poly, rect }) {
      for (const [x, top, w] of [[0, 4, 6], [4, 1, 6], [9, 5, 5], [12, 2, 5]]) {
        poly('#3d2f63', [[x, 11], [x + w / 2, top], [x + w, 11]]);
        poly('#6b5aa8', [[x, 11], [x + w / 2, top], [x + w / 2, 11]]);
      }
      rect('#1b1230', 0, 9, 16, 2);
      rect('#8d5fd6', 6, 9, 3, 1);
    },
    down({ poly, rect }) {
      rect('#1b1230', 2, 0, 4, 16);
      for (const y of [6, 14]) {
        poly('#3d2f63', [[1, y], [4, y - 7], [7, y]]);
        poly('#6b5aa8', [[1, y], [4, y - 7], [4, y]]);
      }
      rect('#8d5fd6', 3, 7, 2, 1);
    },
    post({ poly, rect }) {
      poly('#4f427a', [[0, 15], [2, 7], [5, 0], [8, 7], [10, 15]]);
      poly('#8270bd', [[0, 15], [2, 7], [5, 0], [5, 15]]);
      rect('#05030a', 4, 6, 2, 6);
      rect('#ffd34d', 4, 8, 2, 2);
    },
  },
  // Dicke Panzermauer mit Warnstreifen
  kael: {
    across({ rect }) {
      rect('#a3adbb', 0, 0, 16, 2);
      rect('#77808f', 0, 2, 16, 2);
      rect('#66733c', 0, 4, 16, 7);
      rect('#8b9a52', 0, 4, 16, 1);
      for (let x = 0; x < 16; x++) rect((x >> 1) % 2 ? '#26220f' : '#ff9a2e', x, 8, 1, 2);
      rect('#3d4722', 15, 4, 1, 7);
    },
    down({ rect }) {
      rect('#a3adbb', 0, 0, 3, 16);
      rect('#77808f', 3, 0, 2, 16);
      rect('#66733c', 5, 0, 3, 16);
      for (const y of [3, 11]) rect('#ff9a2e', 5, y, 3, 2);
      rect('#3d4722', 0, 15, 8, 1);
    },
    post({ rect }) {
      rect('#8b9a52', 0, 3, 10, 12);
      rect('#66733c', 6, 3, 4, 12);
      rect('#a3adbb', 1, 0, 8, 4);
      rect('#dbe4f0', 1, 0, 8, 1);
      rect(LINE, 2, 6, 6, 2);
      rect('#ff9a2e', 3, 6, 4, 1);
      for (let x = 0; x < 10; x++) rect((x >> 1) % 2 ? '#26220f' : '#ff9a2e', x, 12, 1, 2);
    },
  },
};

/** Ein Stück als feines Bild, w × h Grafik-Pixel aus der linken oberen Ecke eines Rasters. */
const piece = (look, name, w, h) =>
  remember(`${name}/${look}`, () => {
    const g = grid(16);
    PIECES[look][name](g);
    if (name === 'post') g.outline();
    return fine(canvas(w, h, (rect) => {
      // Mauern haben oben und unten bzw. links und rechts eine Kontur, zum nächsten Stück hin keine.
      if (name !== 'post') g.outline();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g.cells[y * 16 + x]) rect(g.cells[y * 16 + x], x, y, 1, 1);
    }));
  });

/** Rand der Mauer um das Baufeld im Bild, in Kacheln. */
const PAD = 1;

/** Fertige Mauern. Mit jeder Straße entstehen neue, deshalb bleiben nur die letzten. */
const walls = new Map();
const WALLS = 16;

/** Mauer um w × h Kacheln mit PAD Kacheln Rand. gates: Lücken als { side: 'top' | 'bottom' | 'left' | 'right', at (Kachel) }. */
function wallImage(look, w, h, gates) {
  const key = `${look}/${w}/${h}/${gates.map((g) => g.side + g.at).sort().join()}`;
  if (walls.has(key)) return walls.get(key);
  if (walls.size >= WALLS) walls.delete(walls.keys().next().value);
  const scale = 2;
  const image = document.createElement('canvas');
  image.width = (w + 2 * PAD) * PX * scale;
  image.height = (h + 2 * PAD) * PX * scale;
  const ctx = image.getContext('2d');
  const put = (name, pw, ph, x, y) => ctx.drawImage(piece(look, name, pw, ph), (x + PAD * PX) * scale, (y + PAD * PX) * scale);
  const open = (side, at) => gates.some((g) => g.side === side && g.at === at);
  const { high, wide } = WALL;
  for (let x = 0; x < w; x++) if (!open('top', x)) put('across', 16, high, x * PX, -high);
  for (let y = 0; y < h; y++) {
    if (!open('left', y)) put('down', wide, 16, -wide, y * PX);
    if (!open('right', y)) put('down', wide, 16, w * PX, y * PX);
  }
  for (let x = 0; x < w; x++) if (!open('bottom', x)) put('across', 16, high, x * PX, h * PX);
  for (const [x, y] of [[-9, -14], [w * PX - 1, -14], [-9, h * PX - 3], [w * PX - 1, h * PX - 3]]) put('post', 10, 16, x, y);
  walls.set(key, image);
  return image;
}

/** Mauer um das Baufeld, dessen linke obere Ecke im Ursprung liegt. */
export function drawWall(ctx, look, { w, h }, s, gates = []) {
  ctx.drawImage(wallImage(look, w, h, gates), -PAD * s, -PAD * s, (w + 2 * PAD) * s, (h + 2 * PAD) * s);
}

/** Zwei Torpfosten links und rechts (oder über und unter) der Straße. at: ihre Mitte auf dem Rand, dx: läuft sie quer hinein? */
export function drawGatePosts(ctx, look, at, tile, dx) {
  const u = tile / PX;
  const image = piece(look, 'post', 10, 16);
  for (const side of [-1, 1]) {
    const [x, y] = [at.x + (dx ? -Math.sign(dx) * 4 : side * 11) * u, at.y + (dx ? side * 11 : 0) * u];
    ctx.fillStyle = '#04060b80';
    ctx.fillRect(x - 3 * u, y + 5 * u, 11 * u, 3 * u);
    ctx.drawImage(image, x - 5 * u, y - 9 * u, 10 * u, 16 * u);
  }
}
