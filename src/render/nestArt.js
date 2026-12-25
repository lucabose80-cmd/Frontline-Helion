import { LINE, noise, sculptor } from './sculpt.js';

// Die Nester der beiden Arten, 96 × 96 (3 Kacheln, 32 Pixel je Kachel wie die Basistürme). Sie wachsen aus
// dem Land: ein ausgefranster Teppich, darauf der Bau. weak: Das Rudel ist fort, die Glut fast aus, die Eier leer.

export const NEST_SIZE = 96;

const CHITIN = ['#2e0c24', '#4a1736', '#6d2449', '#96345a', '#bf4a70', '#d66e8e'];
const RESIN = ['#2e0c24', '#4a1736', '#6d2449', '#8a3359'];
const FLESH = ['#2a070d', '#4d101c', '#6d1f2c', '#8e2433', '#bd3340', '#d24a52'];
const BONE = ['#6b5648', '#99836e', '#c4ae95', '#e8ddc8', '#fff8ea'];
const EGG = ['#3f5418', '#5f7a22', '#88a834', '#b9d955', '#e2f79a'];
const SHELL = ['#3a4227', '#525c36', '#6e7a48', '#8d9a62'];
const GLOW = { full: ['#a8243f', '#ff4d6d', '#ffa24d', '#ffe9a0'], weak: ['#3a1424', '#5a1f33', '#7a2f45', '#8e4a55'] };
const HOLE = '#14040b';
// Vergilbte Rippen heben sich weniger ab als der Schädel.
const OLD_BONE = ['#4a3a34', '#6b5648', '#8d7765', '#b39d86', '#d3c2aa'];
const PALE_FLESH = ['#21090e', '#361118', '#4a1a22', '#60242c', '#7a353b', '#93504f'];

/** Ei mit Glanz, geschwächt eine zerbrochene Schale. */
function egg(s, x, y, r, weak) {
  if (weak) {
    // Unten steht noch die Schale mit gezacktem Rand, ein Splitter liegt daneben
    s.part(() => {
      s.poly(SHELL[2], [[x - r, y - 1], [x - r * 0.55, y + 1], [x - r * 0.2, y - 2.5], [x + r * 0.25, y + 0.5], [x + r * 0.65, y - 2], [x + r, y], [x + r * 0.7, y + r], [x - r * 0.7, y + r]]);
      s.rect(SHELL[0], x - r * 0.6, y + r - 2, r * 1.2, 2);
      s.rect(SHELL[3], x - r * 0.7, y + 1, 1, 2);
    });
    s.part(() => s.poly(SHELL[3], [[x + r, y + r], [x + r + 3, y + r - 2], [x + r + 3, y + r + 1]]));
    return;
  }
  s.part(() => {
    s.blob(EGG, x, y, r, r * 1.25, { rough: 0.05 });
    s.rect('#f8ffd8', x - r * 0.45, y - r * 0.6, 2, 2);
    s.blob(EGG.slice(0, 2), x + 1, y + 1, r * 0.35, r * 0.5);
  });
}

/** Sechseckige Wabe, in der es glüht. */
function comb(s, x, y, weak) {
  const [deep, red, amber, light] = GLOW[weak ? 'weak' : 'full'];
  const hex = (color, r) => s.poly(color, [[x - r, y], [x - r / 2, y - r * 0.9], [x + r / 2, y - r * 0.9], [x + r, y], [x + r / 2, y + r * 0.9], [x - r / 2, y + r * 0.9]]);
  s.part(() => {
    hex(deep, 4);
    hex(red, 3);
    hex(amber, 2);
    s.rect(light, x - 1, y - 1, weak ? 1 : 2, 1);
  }, CHITIN[1]);
}

/** Ein Turm aus Chitin wie im Termitenbau: unten breit, mit Ringwülsten, oben eine Spitze. */
function spire(s, x, top, w, foot, lean = 0) {
  const height = foot - top;
  s.part(() => {
    s.limb(CHITIN, [[x, foot - w * 0.6, w], [x + lean * 0.3, foot - height * 0.45, w * 0.68], [x + lean * 0.7, top + height * 0.2, w * 0.4], [x + lean, top, 0.8]], { rough: 0.22 });
    // Ringwülste
    for (let y = top + 8; y < foot - w; y += 8) {
      const t = (y - top) / height;
      const half = Math.max(2, w * (t < 0.2 ? t * 2 : 0.3 + t * 0.62));
      const cx = x + lean * (1 - t);
      s.line(CHITIN[1], [[Math.round(cx - half), y - 1], [Math.round(cx), y + 2], [Math.round(cx + half - 1), y - 1]]);
      s.line(CHITIN[4], [[Math.round(cx - half + 1), y - 2], [Math.round(cx - 1), y + 1]]);
    }
  });
}

/** Dorn: gebogener, spitz zulaufender Stachel mit heller Spitze. */
const thorn = (s, ramp, points) => s.part(() => s.limb(ramp, points));

/** Insekten: Türme aus Chitin, darin glühende Waben, ein Schlupfloch mit Zangen am Fuß. */
function hive(g, weak) {
  const s = sculptor(NEST_SIZE);
  const [deep, red, amber, light] = GLOW[weak ? 'weak' : 'full'];
  s.creep(['#3a1730dd', '#63264add', '#3a173080'], 48, 74, 45, 21, 1);
  // Adern aus Harz ziehen ins Land
  for (const [ax, ay, mx, my, bx, by] of [[30, 76, 16, 78, 3, 74], [36, 84, 26, 92, 14, 93], [66, 82, 76, 90, 88, 89], [68, 72, 82, 70, 93, 75], [52, 86, 54, 92, 49, 95]]) {
    s.part(() => s.limb(RESIN, [[ax, ay, 2.6], [mx, my, 1.5], [bx, by, 0.7]]), '#2e0c24');
  }
  // Dornen seitlich
  thorn(s, CHITIN, [[20, 68, 5], [10, 58, 3], [5, 44, 0.6]]);
  thorn(s, CHITIN, [[76, 66, 5], [87, 55, 3], [91, 40, 0.6]]);
  thorn(s, CHITIN, [[30, 46, 3.4], [15, 34, 2], [14, 25, 0.5]]);
  spire(s, 71, 16, 12, 76, 3);
  spire(s, 24, 25, 11.5, 76, -3);
  spire(s, 47, 2, 17, 78, 1);
  // Sockel
  s.part(() => s.blob(CHITIN, 48, 72, 34, 13, { rough: 0.2 }));
  for (const [x, y, rx, ry] of [[22, 73, 11, 8], [73, 72, 12, 9], [36, 66, 9, 7], [61, 65, 9, 7]]) s.part(() => s.blob(CHITIN, x, y, rx, ry, { rough: 0.24 }));
  // Waben
  for (const [x, y] of [[44, 24], [51, 28], [40, 36], [47, 40], [55, 37], [23, 45], [27, 52], [72, 37], [68, 45], [75, 49], [69, 60], [27, 64]]) comb(s, x, y, weak);
  // Poren
  for (let i = 0; i < 70; i++) {
    const [x, y] = [16 + Math.floor(noise(i, 1, 9) * 66), 60 + Math.floor(noise(i, 2, 9) * 22)];
    s.rect(CHITIN[1], x, y, 2, 1);
  }
  // Schlupfloch mit Lippen
  s.part(() => s.blob(RESIN, 48, 72, 17, 13));
  s.part(() => {
    s.blob([HOLE], 48, 74, 13, 10);
    s.blob([deep, red], 48, 77, 10, 6.5);
    s.blob([red, amber], 48, 79, 6.5, 4);
    s.blob([amber, light], 48, 80, 3.4, 2);
  });
  for (const x of [39, 44, 51, 56]) s.part(() => s.poly('#e8799a', [[x, 62], [x + 3, 62], [x + 1.5, 68]]));
  // Zangen am Eingang
  for (const side of [-1, 1]) thorn(s, BONE, [[48 + side * 18, 80, 3.4], [48 + side * 16, 89, 2.4], [48 + side * 7, 90, 0.6]]);
  for (const [x, y, r] of [[17, 80, 5], [25, 85, 4.2], [12, 72, 3.6], [72, 83, 5.2], [81, 78, 4], [64, 89, 3.6]]) egg(s, x, y, r, weak);
  // Fäden vom Turm zum Boden
  for (const [a, b, c] of [[[25, 30], [16, 52], [13, 66]], [[72, 20], [83, 48], [84, 70]]]) s.line('#ffc2d0aa', [a, b, c]);
  s.into(g);
}

/** Bestien: Fleischhügel unter einem Riesengerippe, der Eingang ein Maul unter einem Schädel. */
function den(g, weak) {
  const s = sculptor(NEST_SIZE);
  const [deep, red, amber, light] = GLOW[weak ? 'weak' : 'full'];
  const flesh = weak ? PALE_FLESH : FLESH;
  s.creep(['#35101add', '#571a26dd', '#35101a80'], 48, 73, 45, 22, 2);
  for (const [ax, ay, mx, my, bx, by] of [[28, 76, 16, 80, 4, 78], [34, 84, 28, 91, 16, 94], [68, 78, 80, 84, 92, 82], [62, 86, 68, 93, 79, 93]]) {
    s.part(() => s.limb(flesh, [[ax, ay, 2.8], [mx, my, 1.6], [bx, by, 0.7]]), '#2a070d');
  }
  // Wirbelsäule hinter dem Hügel
  for (const [x, y, r] of [[48, 12, 5], [39, 15, 4.6], [57, 15, 4.6], [31, 21, 4], [65, 21, 4]]) {
    thorn(s, BONE, [[x, y + 3, r * 0.7], [x + (x - 48) * 0.22, y - 8, 0.6]]);
    s.part(() => s.blob(BONE, x, y + 3, r, r * 0.85, { bias: -0.08 }));
  }
  // Hügel aus Muskelwülsten
  s.part(() => s.blob(flesh, 48, 56, 39, 35, { rough: 0.16 }));
  for (const [x, y, rx, ry, angle] of [[23, 50, 14, 20, 28], [73, 50, 14, 20, -28], [33, 34, 15, 12, -24], [63, 34, 15, 12, 24], [17, 70, 13, 11, 0], [79, 70, 13, 11, 0]]) {
    s.part(() => s.blob(flesh, x, y, rx, ry, { angle, rough: 0.16 }), flesh[1]);
  }
  // Adern
  for (const path of [[[27, 36], [22, 44], [25, 52], [18, 60]], [[68, 36], [74, 45], [71, 54], [79, 62]], [[36, 28], [32, 34]], [[60, 27], [66, 30], [68, 25]]]) {
    s.line(flesh[1], path, 2);
    s.line(weak ? flesh[3] : flesh[5], path);
  }
  // Beulen
  for (const [x, y, r] of [[16, 52, 3.4], [80, 56, 3], [27, 27, 2.8], [70, 27, 3.2]]) s.part(() => s.blob([deep, red, amber, light], x, y, r, r), flesh[1]);
  // Rippen greifen um den Hügel
  for (const side of [-1, 1]) {
    for (const [top, reach, bottom, r] of [[38, 30, 72, 3.6], [52, 38, 80, 3.4], [68, 43, 87, 3]]) {
      thorn(s, OLD_BONE, [[48 + side * (reach - 13), top - 6, 0.8], [48 + side * (reach - 2), top, r * 0.65], [48 + side * (reach + 3), (top + bottom) / 2, r * 0.75], [48 + side * reach, bottom, r * 0.85]]);
    }
  }
  // Maul
  s.part(() => s.blob(flesh, 48, 70, 24, 19, { bias: 0.08 }));
  s.part(() => {
    s.blob([HOLE], 48, 72, 20, 15.5);
    s.blob([deep, red], 48, 78, 14, 9);
    s.blob([red, amber], 48, 80, 9, 5.5);
    s.blob([amber, light], 48, 82, 4.5, 2.6);
    // Zunge
    s.limb(flesh, [[48, 82, 4], [52, 89, 3.4], [58, 91, 1.4]]);
  });
  for (const [x, l, w] of [[31, 8, 5], [37, 12, 5], [43, 7, 4], [49, 7, 4], [55, 12, 5], [61, 8, 5]]) {
    const y = 60 + Math.abs(x + w / 2 - 48) * 0.22;
    s.part(() => s.limb(BONE, [[x + w / 2, y, w / 2], [x + w / 2, y + l * 0.55, w * 0.32], [x + w / 2 + (x < 46 ? 1.5 : -1.5), y + l, 0.4]]));
  }
  for (const x of [34, 41, 56, 63]) s.part(() => s.limb(BONE, [[x, 87 - Math.abs(x - 48) * 0.18, 2.4], [x + (x < 48 ? 1 : -1), 79 - Math.abs(x - 48) * 0.1, 0.4]]));
  // Riesenschädel über dem Eingang
  for (const side of [-1, 1]) {
    const X = (x) => 48 + side * x;
    s.part(() => s.limb(BONE, [[X(10), 46, 6], [X(24), 40, 4.6], [X(33), 26, 3], [X(31), 12, 0.7]]));
    s.part(() => s.limb(BONE, [[X(11), 54, 3.4], [X(19), 58, 2.4], [X(22), 68, 0.6]]));
  }
  s.part(() => {
    s.blob(BONE, 48, 46, 15, 12);
    s.blob(BONE, 48, 56, 9, 7);
    for (const side of [-1, 1]) {
      const X = (x) => 48 + side * x;
      s.poly(HOLE, [[X(3), 45], [X(11), 42], [X(12), 47], [X(8), 51], [X(4), 50]]);
      if (!weak) {
        s.rect(red, X(7) - 1, 46, 3, 2);
        s.rect(light, X(7) - 1, 46, 1, 1);
      }
      s.rect(HOLE, X(2) - 1, 55, 2, 3);
      s.rect(BONE[1], X(8) - 1, 56, 2, 4);
    }
    s.line(BONE[0], [[48, 35], [46, 40], [49, 43], [48, 48]]);
    for (const x of [41, 45, 49, 53]) s.poly(BONE[3], [[x, 61], [x + 2, 66], [x + 3, 61]]);
  });
  // Schädel und Knochen davor
  s.part(() => {
    s.blob(BONE, 17, 85, 7, 6);
    s.rect(LINE, 13, 84, 3, 3);
    s.rect(LINE, 19, 84, 3, 3);
    s.rect(LINE, 17, 88, 1, 2);
  });
  for (const [ax, ay, bx, by] of [[70, 90, 84, 86], [76, 82, 88, 88], [7, 92, 15, 93]]) {
    s.part(() => {
      s.limb(BONE, [[ax, ay, 1.6], [bx, by, 1.6]]);
      s.blob(BONE, ax, ay, 2.6, 2.6);
      s.blob(BONE, bx, by, 2.6, 2.6);
    });
  }
  // Frische Blutspuren
  if (!weak) for (const [x, y] of [[30, 90], [58, 94], [24, 94]]) {
    s.ground('#c22f3f', x, y);
    s.ground('#c22f3f', x + 1, y);
    s.ground('#ff5a5a', x + 2, y - 1);
    s.ground('#c22f3f', x + 3, y);
  }
  s.into(g);
}

/** Name des Bildes zur Art (broodOf). fill: wie voll das Nest ist, 0 bis 1. */
export const nestKind = (brood, fill = 1) => `nest-${brood}${fill < 0.5 ? 'weak' : ''}`;

/** Bilder für siteArt.js. Der Name nach dem Strich ist die Art, siehe broodOf. */
export const NEST_ART = {
  'nest-0': (g) => hive(g, false),
  'nest-1': (g) => den(g, false),
  'nest-0weak': (g) => hive(g, true),
  'nest-1weak': (g) => den(g, true),
};
