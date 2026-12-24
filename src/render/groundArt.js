import { grid } from './siteArt.js';

// Was auf dem Boden steht: Felsen, Berge, Kristalle, Ruinen, Kiesel und Pflanzen. 16 Grafik-Pixel je
// Kachel, Licht von oben links, dunkle Kontur, wie die Gebäude.

const SHADOW = '#05070d';

/** Wie viele Formen es je Art gibt. */
export const ROCKS = { fels: 4, berg: 3, kristall: 3, ruine: 3, kiesel: 3 };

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
    rect('#3f6b55', 5, 18, 4, 1);
    rect('#5f9471', 6, 17, 2, 1);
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
  rect('#3f6b55', 5, 32, 6, 1);
  rect('#5f9471', 6, 31, 3, 1);
  rect('#3f6b55', 25, 33, 4, 1);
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

const RUINE = [
  [[3, 11, 4], [10, 15, 4], [17, 5, 4]],
  [[4, 6, 4], [16, 13, 5]],
  [[3, 15, 5], [11, 8, 4], [18, 12, 4]],
];

function ruine({ oval, rect, outline }, n) {
  oval(SHADOW, 12, 22, 11, 2.5);
  for (const [x, top, w] of RUINE[n]) {
    rect('#6d5f49', x, top, w, 22 - top);
    rect('#a8966f', x, top, 2, 22 - top);
    rect('#8a7a5c', x - 1, 20, w + 2, 2);
    // Abgebrochene Kante
    rect('#6d5f49', x + 1, top - 1, 2, 1);
  }
  rect('#8a7a5c', 11 + n, 19, 6, 3);
  outline();
  for (const [x, top] of RUINE[n]) {
    rect('#4f4433', x + 1, top + 3, 2, 1);
    rect('#c9b88e', x, top, 2, 1);
  }
}

const KIESEL = [[[0, 1, 3], [5, 3, 2]], [[1, 0, 4]], [[0, 3, 2], [3, 0, 2], [6, 2, 2]]];

function kiesel({ rect }, n) {
  for (const [x, y, w] of KIESEL[n]) {
    rect('#0b0f1a', x, y + 1, w + 1, 2);
    rect('#46516a', x, y, w, 2);
    rect('#6c7891', x, y, w - 1, 1);
  }
}

const DRAW = { fels: [24, fels], berg: [37, berg], kristall: [24, kristall], ruine: [24, ruine], kiesel: [9, kiesel] };
const PLANTS = {
  gras: [[0, 2, 3, '#2f6b5a'], [2, 0, 5, '#4d9a78'], [4, 2, 3, '#2f6b5a'], [5, 1, 4, '#3d8268']],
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
