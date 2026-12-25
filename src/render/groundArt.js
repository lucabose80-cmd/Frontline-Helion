import { grid } from './siteArt.js';

// Was auf dem Boden steht: Felsen, Berge, Kristalle, Ruinen, Kiesel und Pflanzen. 16 Grafik-Pixel je
// Kachel, Licht von oben links, dunkle Kontur, wie die Gebäude.

const SHADOW = '#05070d';

/** Wie viele Formen es je Art gibt. */
export const ROCKS = { fels: 4, berg: 3, kristall: 3, ruine: 3, kiesel: 3, strauch: 2, stein: 2, splitter: 2, truemmer: 2 };

/** Einzelner Felsen auf einer Kachel. */
const FELS = [
  [[3, 20], [5, 10], [10, 4], [17, 5], [21, 11], [21, 20], [13, 22]],
  [[3, 20], [4, 13], [8, 8], [15, 6], [20, 9], [22, 20], [12, 22]],
  [[4, 20], [5, 12], [12, 5], [16, 7], [21, 14], [20, 21], [11, 22]],
  [[3, 21], [6, 14], [7, 7], [12, 6], [19, 12], [21, 20], [13, 22]],
];

function fels({ oval, poly, rect, outline }, n) {
  const shape = FELS[n];
  oval(SHADOW, 13, 20, 11, 3.5);
  poly('#3b4358', shape);
  const [low, side, top, right] = [shape[0], shape[1], shape[2], shape[3]];
  // Oben hell, rechts im Schatten
  poly('#59627a', [low, side, top, right, [right[0] - 3, right[1] + 7], [low[0] + 5, low[1] - 4]]);
  poly('#7d879f', [side, top, right, [right[0] - 5, right[1] + 4], [side[0] + 3, side[1] + 1]]);
  poly('#2a3044', [[right[0] - 1, right[1] + 6], right, shape[4], shape[5], [right[0] + 1, 21]]);
  outline();
  rect('#a3adc2', top[0] - 1, top[1] + 1, 3, 1);
  rect('#2a3044', 9, 14 + (n % 3), 1, 4);
  rect('#1f2536', 12, 16 - (n % 2), 3, 1);
  if (n % 2) {
    rect('#3b5a5e', 5, 18, 4, 1);
    rect('#56777a', 6, 17, 2, 1);
  }
}

const BERG = [
  [[2, 33], [4, 21], [9, 11], [15, 4], [21, 9], [28, 15], [33, 24], [34, 33], [18, 36]],
  [[2, 33], [5, 18], [8, 8], [13, 6], [19, 13], [25, 7], [32, 18], [34, 33], [18, 36]],
  [[2, 33], [3, 24], [10, 14], [17, 8], [24, 4], [29, 13], [34, 26], [33, 33], [18, 36]],
];

/** Berg auf zwei mal zwei Kacheln. */
function berg({ oval, poly, rect, outline }, n) {
  const shape = BERG[n];
  oval(SHADOW, 19, 33, 18, 4);
  poly('#3b4358', shape);
  const peak = shape.reduce((a, b) => (b[1] < a[1] ? b : a));
  poly('#59627a', [shape[0], shape[1], shape[2], peak, [peak[0] + 1, peak[1] + 12], [peak[0] - 5, 27], [7, 32]]);
  poly('#7d879f', [shape[1], shape[2], peak, [peak[0] - 1, peak[1] + 9], [9, 23]]);
  poly('#2a3044', [[peak[0] + 1, peak[1] + 12], peak, shape[5], shape[6], shape[7], [23, 35]]);
  poly('#343c51', [[peak[0] + 3, peak[1] + 14], [27, 21], [31, 31], [24, 33]]);
  outline();
  rect('#c3cbdc', peak[0] - 1, peak[1] + 1, 3, 1);
  rect('#a3adc2', peak[0] - 3, peak[1] + 3, 4, 1);
  for (const [x, y, w, h] of [[11, 20, 1, 6], [14, 26, 5, 1], [22, 24, 1, 5], [26, 28, 4, 1], [8, 29, 3, 1]]) rect('#1f2536', x, y, w, h);
  rect('#3b5a5e', 5, 32, 6, 1);
  rect('#56777a', 6, 31, 3, 1);
  rect('#3b5a5e', 25, 33, 4, 1);
}

/** Säulen: x am Boden, Höhe der Spitze, Breite, Neigung. */
const KRISTALL = [
  [[6, 11, 4, -2], [18, 9, 4, 2], [12, 2, 6, 0], [9, 14, 3, -1], [16, 15, 3, 1]],
  [[7, 5, 5, -2], [15, 9, 5, 2], [19, 14, 3, 2], [11, 14, 3, 0]],
  [[5, 14, 3, -1], [16, 4, 5, 1], [10, 9, 5, -1], [20, 13, 3, 2]],
];

function kristall({ oval, poly, rect, outline }, n) {
  oval(SHADOW, 12, 22, 10, 2.5);
  poly('#4d2f7a', [[3, 22], [5, 18], [19, 18], [22, 22], [12, 24]]);
  for (const [x, top, w, lean] of KRISTALL[n]) {
    poly('#8a4fd0', [[x - w / 2, 21], [x - w / 2 + lean, top + 4], [x + lean, top], [x + w / 2 + lean, top + 4], [x + w / 2, 21]]);
    poly('#d9a8ff', [[x - w / 2, 21], [x - w / 2 + lean, top + 4], [x + lean, top], [x + lean * 0.5, 21]]);
  }
  outline();
  for (const [x, top, , lean] of KRISTALL[n].slice(0, 3)) rect('#ffffff', x + lean - 1, top + 3, 1, 3);
}

const STONE = { wall: '#8b8274', light: '#b9af9b', dark: '#625a50', deep: '#2a2622' };

/** Mauerwerk: Umriss oben abgebrochen, helle Oberkante, versetzte Fugen. tops: Höhe der Spitze je zwei Pixel. */
function masonry({ rect }, left, tops, bottom) {
  tops.forEach((top, i) => {
    const x = left + i * 2;
    rect(STONE.wall, x, top, 2, bottom - top);
    rect(STONE.light, x, top, 2, 1);
    for (let y = bottom - 4; y > top + 1; y -= 4) {
      rect(STONE.dark, x, y, 2, 1);
      if ((i + (y >> 2)) % 3 === 0) rect(STONE.dark, x, y + 1, 1, 3);
    }
  });
}

/** Schutt vor der Mauer: [x, y, Breite]. */
function rubble({ rect }, stones) {
  for (const [x, y, w] of stones) {
    rect(STONE.dark, x, y, w, 3);
    rect(STONE.wall, x, y, w - 1, 2);
    rect(STONE.light, x, y, w - 1, 1);
  }
}

/** Reste eines Hauses, damit man sie nicht für Pfähle hält: Wand mit Fenster, Torbogen, Hausecke. */
const RUINE = [
  (g) => {
    masonry(g, 2, [6, 4, 4, 5, 5, 8, 9, 12, 14, 17], 21);
    g.rect(STONE.deep, 6, 9, 5, 6);
    g.rect(STONE.light, 5, 15, 7, 1);
    rubble(g, [[16, 20, 5], [12, 21, 3]]);
  },
  (g) => {
    masonry(g, 2, [7, 5, 4, 3, 3, 4, 4, 6, 9, 11], 21);
    g.oval(STONE.deep, 11.5, 13, 4.5, 4.5);
    g.rect(STONE.deep, 7, 13, 9, 8);
    for (const [x, y] of [[6, 10], [8, 8], [11, 7], [14, 8], [16, 10]]) g.rect(STONE.light, x, y, 2, 1);
    rubble(g, [[13, 20, 4], [18, 20, 4]]);
  },
  (g) => {
    masonry(g, 2, [3, 4, 6], 21);
    masonry(g, 8, [11, 10, 12, 12, 14, 13, 16], 21);
    g.rect(STONE.dark, 7, 8, 1, 13);
    g.rect(STONE.deep, 14, 16, 4, 5);
    rubble(g, [[9, 21, 4], [18, 20, 4]]);
  },
];

function ruine(g, n) {
  g.oval(SHADOW, 12, 22, 11, 2.5);
  RUINE[n](g);
  g.outline();
}

/** Niedriger Strauch: runde Blattballen, oben hell. */
const STRAUCH = [
  [[4, 7, 3], [8.5, 7.5, 2.6], [6.5, 4.5, 3]],
  [[4, 6, 3], [8, 7.5, 2.8]],
];

function strauch({ oval, rect, outline }, n) {
  for (const [x, y, r] of STRAUCH[n]) {
    oval('#26404a', x, y, r, r);
    oval('#3a5b62', x - 0.5, y - 0.7, r - 0.9, r - 0.9);
  }
  outline();
  for (const [x, y] of STRAUCH[n]) rect('#688a8c', Math.floor(x) - 1, Math.floor(y) - 2, 2, 1);
  rect('#ffb35c', 7, 7, 1, 1);
}

const KIESEL = [[[0, 1, 3], [5, 3, 2]], [[1, 0, 4]], [[0, 3, 2], [3, 0, 2], [6, 2, 2]]];

function kiesel({ rect }, n) {
  for (const [x, y, w] of KIESEL[n]) {
    rect('#0b0f1a', x, y + 1, w + 1, 2);
    rect('#46516a', x, y, w, 2);
    rect('#6c7891', x, y, w - 1, 1);
  }
}

/** Kleine Fassungen für Kacheln neben Bauten: Sie bleiben ganz auf ihrer Kachel und werden nirgends abgeschnitten. */
const STEIN = [
  [[2, 13], [3, 6], [7, 3], [11, 4], [13, 8], [13, 13], [8, 14]],
  [[2, 13], [4, 7], [6, 4], [10, 3], [13, 7], [13, 13], [7, 14]],
];

function stein({ oval, poly, rect, outline }, n) {
  const [low, side, top, right, down, foot, front] = STEIN[n];
  oval(SHADOW, 8, 13, 6, 2);
  poly('#3b4358', [low, side, top, right, down, foot, front]);
  poly('#59627a', [low, side, top, right, [right[0] - 2, right[1] + 5], [low[0] + 3, low[1] - 2]]);
  poly('#7d879f', [side, top, right, [right[0] - 3, right[1] + 3], [side[0] + 2, side[1] + 1]]);
  outline();
  rect('#a3adc2', top[0], top[1] + 1, 2, 1);
  rect('#1f2536', 6, 9 + n, 1, 2);
}

const SPLITTER = [
  [[4, 7, 3, -1], [9, 3, 4, 0], [12, 8, 2, 1]],
  [[5, 3, 4, 0], [10, 6, 3, 1], [3, 9, 2, -1]],
];

function splitter({ oval, poly, rect, outline }, n) {
  oval(SHADOW, 8, 13, 6, 2);
  for (const [x, top, w, lean] of SPLITTER[n]) {
    poly('#8a4fd0', [[x - w / 2, 13], [x - w / 2 + lean, top + 3], [x + lean, top], [x + w / 2 + lean, top + 3], [x + w / 2, 13]]);
    poly('#d9a8ff', [[x - w / 2, 13], [x - w / 2 + lean, top + 3], [x + lean, top], [x + lean * 0.5, 13]]);
  }
  outline();
}

function truemmer(g, n) {
  masonry(g, 2, n ? [8, 5, 4, 6, 9] : [4, 5, 7, 6, 10], 13);
  rubble(g, [[9, 11, 4]]);
  g.outline();
}

const DRAW = {
  stein: [16, stein], splitter: [16, splitter], truemmer: [16, truemmer],
  fels: [24, fels], berg: [37, berg], kristall: [24, kristall], ruine: [24, ruine], kiesel: [9, kiesel], strauch: [12, strauch],
};
const PLANTS = {
  leucht: [[1, 2, 4, '#1f5a63'], [5, 4, 2, '#1f5a63']],
};

/** Farben eines Bilds: { size, cells }. */
export function thingPixels(art) {
  if (PLANTS[art]) {
    const g = grid(8);
    for (const [x, y, h, color] of PLANTS[art]) g.rect(color, x, y, 1, h);
    if (art === 'leucht') {
      g.rect('#4fe3ff', 0, 0, 3, 2);
      g.rect('#e8fbff', 1, 0, 1, 1);
      g.rect('#2f9cc4', 4, 3, 3, 1);
    }
    return { size: 8, cells: g.cells };
  }
  const [, name, n] = /^(\D+)(\d)$/.exec(art);
  const [size, draw] = DRAW[name];
  const g = grid(size);
  draw(g, Number(n));
  return { size, cells: g.cells };
}

const cache = new Map();

export function spriteOf(art) {
  let canvas = cache.get(art);
  if (!canvas) {
    const { size, cells } = thingPixels(art);
    canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const ctx = canvas.getContext('2d');
    cells.forEach((color, i) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(i % size, Math.floor(i / size), 1, 1);
    });
    cache.set(art, canvas);
  }
  return canvas;
}
