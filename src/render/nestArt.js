// Die Nester der beiden Arten, 48 × 48 (3 Kacheln). weak: Das Rudel ist fort, die Glut fast aus, die Eier leer.

const LINE = '#0a0e17';
const SHADOW = '#05070d';
const BONE = ['#a8957f', '#e8ddc8', '#fff6e4'];
const GLOW = { full: ['#ff4d6d', '#ffa24d', '#ffe9a0'], weak: ['#5a1f33', '#7a2f45', '#8e4a55'] };
const EGG = ['#7f9e2f', '#c9e86a', '#f6ffd0'];

/** Ei auf dem Boden, geschwächt eine zerbrochene Schale. */
function egg({ set, rect, oval }, x, y, r, weak) {
  oval(LINE, x, y, r + 1, r + 1.8);
  if (weak) {
    oval('#5e6b3a', x, y + 0.5, r, r + 0.6);
    rect(LINE, Math.round(x - r), Math.round(y - r - 1), Math.round(2 * r), Math.ceil(r));
    set('#a9bd7a', Math.round(x - r), Math.round(y));
    return;
  }
  oval(EGG[0], x, y, r, r + 0.8);
  oval(EGG[1], x - 0.4, y - 0.4, r - 0.7, r - 0.2);
  rect(EGG[2], Math.floor(x - r / 2), Math.floor(y - r / 2), 1, 2);
}

/** Insekten: Türme aus Chitin wie ein Termitenbau, darin glühende Waben, ein Schlupfloch am Fuß. */
function hive(g, weak) {
  const { set, rect, oval, poly, outline } = g;
  const [red, amber, light] = GLOW[weak ? 'weak' : 'full'];
  oval(SHADOW, 25, 40, 22, 7);
  // Schleimteppich
  oval('#3a1730', 24, 39, 22, 6.5);
  oval('#54203f', 23, 38, 19, 5);
  const spire = (x, top, w, foot) => {
    poly('#6d2449', [[x - w, foot], [x - w * 0.72, top + 10], [x - 1.4, top], [x + 1.4, top], [x + w * 0.72, top + 10], [x + w, foot]]);
    poly('#a53a63', [[x - w * 0.85, foot], [x - w * 0.6, top + 10], [x - 1.2, top + 1], [x + 0.4, top + 1], [x + w * 0.2, top + 12], [x + w * 0.3, foot]]);
    poly('#d35a7c', [[x - w * 0.62, foot - 5], [x - w * 0.45, top + 11], [x - 0.8, top + 3], [x - w * 0.1, top + 13], [x - w * 0.25, foot - 5]]);
  };
  // Dornen seitlich
  for (const [a, b, c] of [[[8, 32], [1, 22], [12, 26]], [[40, 32], [47, 20], [36, 26]]]) { poly('#7a2f55', [a, b, c]); set('#ffc2d0', b[0], b[1]); }
  spire(11, 13, 7, 40);
  spire(37, 9, 7.5, 40);
  spire(24, 1, 11, 41);
  oval('#6d2449', 24, 37, 18, 6);
  oval('#a53a63', 21, 35.5, 14, 4);
  outline();
  // Ringwülste
  for (const [x, y, w] of [[19, 12, 9], [17, 19, 13], [16, 26, 15], [7, 22, 7], [6, 29, 9], [33, 19, 8], [32, 27, 10]]) {
    rect('#4a1736', x, y, w, 1);
    rect('#ffc2d0', x + 1, y + 1, 2, 1);
  }
  // Waben
  for (const [x, y] of [[21, 15], [25, 16], [19, 22], [24, 22], [28, 23], [9, 25], [12, 26], [35, 22], [38, 23], [36, 30], [10, 32]]) {
    rect(LINE, x - 1, y, 5, 3);
    rect(LINE, x, y - 1, 3, 5);
    rect(amber, x, y, 3, 3);
    set(light, x, y);
    set(red, x + 2, y + 2);
  }
  // Schlupfloch
  oval(LINE, 24, 36, 7.5, 6);
  oval(red, 24, 37.5, 5.5, 4);
  oval(amber, 24, 38.5, 3.5, 2.4);
  oval(light, 24, 39, 1.8, 1.2);
  for (const x of [19, 22, 26, 28]) rect('#ffc2d0', x, 31, 1, 3);
  for (const [x, y, r] of [[8, 41, 2.6], [13, 44, 2.2], [36, 43, 2.8], [42, 40, 2.2], [31, 45, 1.9]]) egg(g, x, y, r, weak);
}

/** Bestien: Fleischhügel unter einem Riesengerippe, Eingang wie ein Maul, Schädel und Knochen davor. */
function den(g, weak) {
  const { set, rect, oval, poly, outline } = g;
  const [red, amber, light] = GLOW[weak ? 'weak' : 'full'];
  oval(SHADOW, 25, 40, 22, 7);
  oval('#2c0f16', 24, 39, 22, 6.5);
  oval('#4d101c', 23, 38, 19, 5);
  // Hügel
  poly('#6d1f2c', [[3, 40], [5, 28], [11, 19], [19, 14], [29, 14], [37, 19], [43, 28], [45, 40]]);
  poly('#8e2433', [[5, 38], [7, 28], [13, 20], [20, 15], [28, 15], [33, 20], [35, 30], [33, 39]]);
  poly('#c22f3f', [[9, 30], [13, 22], [20, 17], [26, 17], [22, 23], [14, 30]]);
  // Hörner über dem Eingang
  poly(BONE[1], [[17, 20], [9, 14], [5, 4], [8, 2], [13, 10], [22, 16]]);
  poly(BONE[1], [[31, 20], [39, 14], [43, 4], [40, 2], [35, 10], [26, 16]]);
  outline();
  poly(BONE[2], [[9, 11], [6, 4], [8, 3], [12, 11]]);
  poly(BONE[0], [[36, 12], [42, 5], [42, 8], [38, 14]]);
  // Rippen greifen um den Hügel
  for (const [x, dir] of [[10, -1], [5, -1], [38, 1], [43, 1]]) {
    const y = Math.abs(x - 24) > 16 ? 25 : 20;
    const bow = [[x, y], [x + 3 * dir, y + 6], [x + 3 * dir, y + 13], [x - dir, y + 18], [x + dir, y + 12], [x + dir * 0.8, y + 6], [x - 2 * dir, y + 1]];
    poly(LINE, bow.map(([a, b]) => [a + dir, b]));
    poly(LINE, bow.map(([a, b]) => [a - dir, b + 1]));
    poly(BONE[dir < 0 ? 1 : 0], bow);
  }
  // Adern
  for (const [x, y, w] of [[13, 25, 4], [16, 22, 3], [30, 23, 4], [32, 28, 3], [12, 34, 3]]) rect('#4d101c', x, y, w, 1);
  for (const [x, y] of [[17, 18], [22, 17], [12, 24]]) rect('#ff5a5a', x, y, 2, 1);
  // Maul
  oval(LINE, 24, 33, 10, 8.5);
  oval('#3a0c14', 24, 34, 8.5, 7);
  oval(red, 24, 36.5, 6.5, 4.5);
  oval(amber, 24, 38, 4, 2.6);
  oval(light, 24, 38.8, 2, 1.2);
  for (const [x, l] of [[17, 4], [20, 5], [23, 4], [26, 5], [29, 4]]) poly(BONE[1], [[x, 26 - (Math.abs(x - 23) < 4 ? 1 : 0)], [x + 3, 26 - (Math.abs(x - 23) < 4 ? 1 : 0)], [x + 1.5, 26 + l]]);
  for (const x of [18, 28]) poly(BONE[0], [[x, 41], [x + 1.5, 37], [x + 3, 41]]);
  // Schädel und Knochen
  oval(LINE, 9, 43, 4.4, 3.8);
  oval(BONE[1], 9, 42.6, 3.4, 2.8);
  rect(LINE, 7, 42, 2, 2);
  rect(LINE, 10, 42, 2, 2);
  rect(BONE[2], 8, 40, 2, 1);
  for (const [x, y] of [[33, 44], [39, 42]]) {
    rect(LINE, x - 1, y - 2, 8, 5);
    rect(BONE[1], x, y, 6, 1);
    for (const dx of [0, 5]) rect(BONE[1], x + dx, y - 1, 1, 3);
  }
  if (!weak) for (const [x, y] of [[15, 45], [29, 46]]) { rect('#c22f3f', x, y, 3, 1); set('#ff5a5a', x, y); }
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
