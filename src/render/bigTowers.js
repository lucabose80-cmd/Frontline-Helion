import { LINE, WHITE, sheet } from './factions/sheet.js';

// Plasmaturm auf 2 × 2 Kacheln, 32 Pixel je Kachel. Der Schaft steht auf dem Baufeld und ragt RISE Pixel
// nach oben über die Kacheln hinaus. Kopf: 64 × 64, zeigt nach oben, Drehpunkt in der Mitte.
// n ist die Ausbaustufe 0 bis 3, d die Höhe, um die der Schaft wächst (0 = bleibt in den Kacheln).

export const BIG = 64;
export const RISE = 16;
export const BIG_PIVOT = [32, 27];
const GOLD = '#ffd34d';

function pen(w, h) {
  const g = sheet(w, h);
  const mirror = (color, x, y, rw = 1, rh = 1, right = color) => {
    g.rect(color, x, y, rw, rh);
    g.rect(right, w - x - rw, y, rw, rh);
  };
  const wings = (light, dark, points) => {
    g.poly(light, points);
    g.poly(dark, points.map(([x, y]) => [w - x, y]));
  };
  return { ...g, mirror, wings };
}

const A = { light: '#eef6ff', mid: '#b7c9de', dark: '#6f86a3', deep: '#3d4d68', cyan: '#4fe3ff', blue: '#2a9fc4', pale: '#c8f7ff' };
const aurora = {
  base({ rect, oval, poly, outline, mirror, wings }, n, d) {
    // Sechseckige Plattform in drei Stufen, darauf ein schlanker Pfeiler mit Cyan-Ader und Strebebögen
    poly(A.deep, [[4, 50 + d], [12, 42 + d], [52, 42 + d], [60, 50 + d], [60, 55 + d], [51, 63 + d], [13, 63 + d], [4, 55 + d]]);
    poly(A.dark, [[6, 48 + d], [13, 41 + d], [51, 41 + d], [58, 48 + d], [50, 56 + d], [14, 56 + d]]);
    poly(A.mid, [[13, 46 + d], [18, 41 + d], [46, 41 + d], [51, 46 + d], [45, 52 + d], [19, 52 + d]]);
    wings(A.light, A.mid, [[20, 49 + d], [25, 22], [32, 20], [32, 49 + d]]);
    wings(A.mid, A.dark, [[8, 52 + d], [10, 40 + d], [22, 26], [24, 32], [15, 44 + d], [14, 54 + d]]);
    if (n > 1) wings(A.light, A.mid, [[4, 52 + d], [5, 34 + d], [9, 26 + d], [11, 36 + d], [10, 52 + d]]);
    outline();
    rect(A.light, 18, 42 + d, 28, 1);
    rect(LINE, 31, 26, 1, 22 + d);
    rect(A.blue, 29, 30, 6, 17 + d);
    rect(A.cyan, 29, 30, 4, 17 + d);
    rect(A.pale, 30, 31, 1, 14 + d);
    for (let y = 35; y < 45 + d; y += 6) rect(A.deep, 29, y, 6, 1);
    // Fugen im Lack
    mirror(A.dark, 24, 38 + d / 2, 4, 1);
    mirror(A.deep, 20, 53 + d, 1, 3);
    mirror(A.cyan, 13, 59 + d, 7, 2);
    rect(A.cyan, 25, 59 + d, 14, 2);
    rect(WHITE, 28, 59 + d, 5, 1);
    mirror(A.cyan, 7, 53 + d, 3, 1);
    mirror(A.light, 9, 42 + d, 1, 8);
    if (n) for (const x of [16, 46]) { rect(LINE, x - 1, 48 + d, 4, 6); rect(A.cyan, x, 49 + d, 2, 4); rect(WHITE, x, 49 + d, 1, 2); }
    if (n > 1) mirror(A.cyan, 7, 34 + d, 1, 12);
    if (n > 2) { rect(GOLD, 14, 56 + d, 36, 1); mirror(GOLD, 7, 30 + d, 1, 3); mirror(GOLD, 25, 28, 3, 1); }
  },
  head({ rect, oval, poly, outline, mirror, wings }, n) {
    // Offener Ring als Fassung, darin der lange Prismenkristall
    oval(A.mid, 32, 33, 14, 13);
    oval(A.light, 31, 32, 12, 11);
    wings(A.light, A.mid, [[19, 35], [14, 20], [17, 13], [22, 20], [24, 28]]);
    if (n > 1) wings(A.mid, A.dark, [[18, 40], [8, 30], [7, 21], [12, 27], [20, 34]]);
    const tip = [9, 7, 4, 2][n];
    poly(A.cyan, [[32, tip], [39, 20], [37, 38], [32, 43], [27, 38], [25, 20]]);
    outline();
    oval(A.deep, 32, 33, 9, 8.5);
    poly(LINE, [[32, tip], [40, 20], [38, 39], [32, 44], [26, 39], [24, 20]]);
    poly(A.blue, [[32, tip + 1], [39, 21], [37, 37], [32, 42]]);
    poly(A.cyan, [[32, tip + 1], [32, 42], [27, 37], [25, 21]]);
    poly(A.pale, [[32, tip + 2], [32, 22], [26, 21]]);
    poly('#7feaff', [[32, 22], [38, 21], [32, 41]]);
    rect(WHITE, 30, tip + 6, 1, 11);
    rect(WHITE, 28, 22, 1, 8);
    mirror(A.cyan, 17, 18, 1, 7);
    mirror(A.dark, 20, 39, 3, 1);
    if (n > 1) mirror(A.cyan, 10, 27, 1, 4);
    if (n > 2) { mirror(GOLD, 16, 14, 2, 2); rect(GOLD, 26, 44, 12, 1); }
  },
};

/** Hangarzellen auf Ferrons Startdeck, Versatz zur Mitte in Pixeln (auch die Startplätze im Angriff). */
export const DECK = [[0, -10], [-12, -5], [12, -5], [0, 0], [-12, 5], [12, 5], [0, 10]];

const F = { light: '#dbe4f0', mid: '#8595ad', dark: '#55637d', deep: '#3a4152', shell: '#cdb998', tan: '#a08c70', shade: '#6f604c', red: '#ff4040', hot: '#ffd0a0', hole: '#1b1012' };
const ferron = {
  base({ rect, oval, poly, hex, outline, mirror, wings }, n, d) {
    // Vier gespreizte Chrombeine, dazwischen ein Wabenstock mit Glut
    wings(F.dark, F.deep, [[22, 34], [26, 36], [16, 50 + d], [12, 50 + d]]);
    wings(F.mid, F.dark, [[18, 28], [24, 32], [15, 46 + d], [11, 62 + d], [4, 62 + d], [9, 42 + d]]);
    poly(F.shade, [[18, 30], [46, 30], [49, 40 + d], [42, 55 + d], [22, 55 + d], [15, 40 + d]]);
    poly(F.tan, [[18, 30], [34, 30], [34, 55 + d], [22, 55 + d], [15, 40 + d]]);
    rect(F.deep, 27, 54 + d, 10, 8);
    if (n) mirror(F.shell, 9, 34, 7, 10 + d / 2, F.shade);
    if (n > 1) wings(F.light, F.mid, [[9, 36], [4, 27], [10, 31], [14, 35]]);
    outline();
    oval(F.shade, 32, 29, 15, 5);
    oval(F.tan, 31, 28, 13, 4);
    const rows = d ? [[24, 32, 40], [28, 36], [24, 32, 40], [28, 36]] : [[24, 32, 40], [28, 36]];
    rows.forEach((xs, i) => {
      for (const x of xs) {
        hex(LINE, x, 39 + i * 7, 4.4);
        hex(F.hole, x, 39 + i * 7, 3.4);
        if ((x + i) % 3) { rect(F.red, x - 1, 38 + i * 7, 2, 2); rect(F.hot, x - 1, 38 + i * 7, 1, 1); }
      }
    });
    mirror(F.light, 4, 60 + d, 8, 1, F.mid);
    mirror(F.light, 11, 42 + d, 1, 12, F.mid);
    mirror(F.deep, 9, 48 + d, 6, 2);
    mirror(F.red, 11, 52 + d, 1, 2);
    rect(F.red, 30, 57 + d, 4, 2);
    if (n) mirror(F.red, 11, 37, 2, 4);
    if (n > 2) { rect(GOLD, 20, 33, 24, 1); mirror(GOLD, 7, 58 + d, 4, 1); }
  },
  head({ rect, hex, poly, outline, mirror, wings }, n) {
    // Startdeck eines Stocks: flach liegende Wabenplatte mit Hangarzellen, darin angedockte Stachler. Kein Rohr.
    const deck = (color, cx, cy, r) => poly(color, [[cx - r, cy], [cx - r / 2, cy - r * 0.68], [cx + r / 2, cy - r * 0.68], [cx + r, cy], [cx + r / 2, cy + r * 0.68], [cx - r / 2, cy + r * 0.68]]);
    deck(F.deep, 32, 37, 27);
    deck(F.dark, 32, 34, 27);
    deck(F.tan, 32, 31, 26);
    // Antenne mit Leitfeuer
    rect(F.mid, 31, 4, 2, 10);
    rect(F.red, 30, 3, 4, 3);
    if (n > 1) wings(F.mid, F.dark, [[9, 26], [2, 22], [3, 32], [8, 34]]);
    outline();
    deck(F.shell, 32, 30, 23.5);
    deck(F.tan, 32, 31, 22.5);
    const full = [3, 4, 5, 7][n];
    DECK.forEach(([dx, dy], i) => {
      const [x, y] = [32 + dx, 31 + dy];
      hex(LINE, x, y, 6.8);
      hex(F.deep, x, y, 5.8);
      hex(F.hole, x, y + 0.6, 4.8);
      if (i >= full) {
        // Leere Zelle: nur die Glut am Grund
        rect(F.red, x - 1, y + 1, 2, 1);
        return;
      }
      // Drohne hockt in der Zelle, Kopf nach vorn
      rect(F.mid, x - 5, y, 3, 2);
      rect(F.mid, x + 2, y, 3, 2);
      rect(F.shell, x - 2, y - 2, 4, 5);
      rect(F.tan, x, y - 2, 2, 5);
      rect(F.light, x - 1, y - 4, 2, 2);
      rect(F.red, x - 2, y - 1, 4, 2);
      rect(F.hot, x - 2, y - 1, 1, 1);
    });
    mirror(F.light, 10, 31, 2, 1, F.mid);
    if (n) mirror(F.red, 8, 30, 2, 2);
    if (n > 2) { rect(GOLD, 22, 47, 20, 1); mirror(GOLD, 6, 31, 3, 1); }
  },
};

const V = { edge: '#8a74b8', mid: '#5c4a86', dark: '#33265a', black: '#1c1434', violet: '#b45cff', glow: '#ecd6ff' };
const vanta = {
  base({ rect, oval, poly, outline }, n, d) {
    // Aufgebrochener Fels, aus dem ein krummer Stamm wächst; Krallen greifen nach oben
    poly(V.black, [[3, 62 + d], [8, 51 + d], [19, 45 + d], [46, 43 + d], [56, 51 + d], [61, 62 + d]]);
    poly(V.dark, [[6, 61 + d], [11, 52 + d], [22, 46 + d], [36, 46 + d], [30, 54 + d], [26, 61 + d]]);
    poly(V.dark, [[40, 59 + d], [44, 49 + d], [54, 53 + d], [57, 61 + d]]);
    poly(V.mid, [[21, 52 + d], [23, 38 + d / 2], [20, 26], [31, 21], [42, 25], [39, 38 + d / 2], [44, 52 + d], [33, 57 + d]]);
    poly(V.dark, [[33, 22], [42, 25], [39, 38 + d / 2], [44, 52 + d], [33, 57 + d]]);
    // Krallen
    poly(V.mid, [[15, 55 + d], [7, 42 + d], [8, 29 + d / 2], [13, 20 + d / 2], [13, 33 + d / 2], [17, 43 + d], [23, 53 + d]]);
    poly(V.dark, [[43, 55 + d], [51, 44 + d], [51, 34 + d / 2], [57, 25 + d / 2], [58, 40 + d], [54, 53 + d]]);
    if (n) poly(V.mid, [[6, 58 + d], [3, 48 + d], [5, 39 + d], [9, 48 + d], [14, 57 + d]]);
    if (n > 1) poly(V.dark, [[52, 58 + d], [58, 49 + d], [61, 38 + d], [62, 50 + d], [59, 60 + d]]);
    outline();
    poly(V.edge, [[22, 28], [26, 25], [26, 38 + d / 2], [24, 51 + d], [22, 51 + d], [24, 38 + d / 2]]);
    poly(V.edge, [[9, 42 + d], [9, 30 + d / 2], [12, 23 + d / 2], [11, 33 + d / 2], [13, 43 + d]]);
    // Leuchtende Risse im Stamm und im Fels
    for (let y = 31; y < 50 + d; y++) rect(V.violet, 31 + Math.round(Math.sin(y * 0.45) * 1.6), y, 2, 1);
    for (let y = 33; y < 48 + d; y += 3) rect(V.glow, 31 + Math.round(Math.sin(y * 0.45) * 1.6), y, 1, 2);
    oval(V.black, 32, 53 + d, 8, 4);
    oval(V.violet, 32, 53 + d, 5.5, 2.4);
    rect(V.glow, 29, 52 + d, 5, 1);
    for (const [x, y, w] of [[11, 57, 6], [18, 59, 3], [44, 56, 5], [49, 58, 4]]) rect(V.violet, x, y + d, w, 1);
    rect(V.glow, 13, 57 + d, 2, 1);
    rect(V.violet, 55, 32 + d / 2, 1, 6);
    if (n > 1) rect(V.violet, 60, 44 + d, 1, 5);
    if (n > 2) { rect(GOLD, 24, 46 + d, 17, 1); rect(GOLD, 9, 37 + d, 3, 1); rect(GOLD, 53, 41 + d, 4, 1); }
  },
  head({ rect, oval, poly, outline }, n) {
    // Sichelschnabel über einer großen Linse, Dornen am Rücken
    const tip = [8, 5, 2, 1][n];
    poly(V.mid, [[18, 40], [18, 25], [25, 14], [39, tip], [35, 16], [40, 25], [47, 34], [42, 44], [30, 49], [22, 46]]);
    poly(V.dark, [[18, 38], [9, 28], [11, 15], [16, 24], [22, 29]]);
    poly(V.dark, [[45, 38], [53, 29], [52, 17], [47, 24], [41, 28]]);
    if (n > 1) poly(V.dark, [[20, 45], [11, 45], [4, 37], [14, 38], [22, 40]]);
    if (n > 1) poly(V.dark, [[42, 45], [52, 46], [60, 39], [50, 38], [42, 39]]);
    outline();
    poly(V.edge, [[20, 27], [26, 15], [38, tip + 2], [29, 17], [24, 30], [20, 38]]);
    poly(V.dark, [[35, 18], [40, 26], [46, 34], [41, 43], [35, 46], [38, 34]]);
    poly(V.edge, [[10, 27], [11, 18], [15, 25], [17, 31]]);
    oval(LINE, 31, 33, 9, 9);
    oval(V.black, 31, 33, 8, 8);
    oval(V.violet, 31, 33, 5.6, 5.6);
    oval('#8a3fd6', 32.5, 34.5, 3.6, 3.6);
    oval(V.glow, 29, 31, 2, 1.6);
    for (let i = 0; i < 9; i++) rect(V.violet, 36 - Math.floor(i * 0.7), tip + 4 + i, 1, 1);
    rect(V.violet, 50, 24, 1, 6);
    rect(V.edge, 25, 43, 12, 1);
    if (n > 2) { rect(GOLD, 25, 45, 13, 1); rect(GOLD, 11, 21, 1, 4); }
  },
};

const K = { bright: '#c8d38a', light: '#a3b262', mid: '#7a8947', dark: '#4b5629', steel: '#8f9ba8', iron: '#55606e', deep: '#2a313c', orange: '#ff9a2e', bag: '#b39a63', sand: '#d6bf86' };
function bags({ oval, rect }, xs, y) {
  for (const x of xs) {
    oval(LINE, x, y, 5, 3.6);
    oval(K.bag, x, y, 4, 2.7);
    rect(K.sand, x - 3, y - 2, 4, 1);
    rect('#8d7747', x + 1, y, 1, 2);
  }
}
const kael = {
  base(g, n, d) {
    const { rect, oval, poly, outline, mirror, wings } = g;
    // Breiter Bunker mit schrägen Panzerplatten, Tor, Warnstreifen, Leiter und Sandsäcken
    poly(K.dark, [[4, 58 + d], [8, 38 + d], [16, 28], [48, 28], [56, 38 + d], [60, 58 + d], [57, 63 + d], [7, 63 + d]]);
    poly(K.mid, [[7, 57 + d], [11, 39 + d], [18, 29], [40, 29], [42, 57 + d]]);
    if (n) wings(K.steel, K.iron, [[4, 60 + d], [5, 42 + d], [11, 36 + d], [14, 60 + d]]);
    if (n > 1) wings(K.iron, K.deep, [[8, 40 + d], [9, 26 + d / 2], [15, 26 + d / 2], [16, 40 + d]]);
    outline();
    oval(K.dark, 32, 29, 17, 5);
    oval(K.light, 31, 28, 15, 3.6);
    // Plattenfugen und Nieten
    rect(K.dark, 13, 39 + d, 38, 1);
    rect(K.light, 13, 40 + d, 27, 1);
    if (d) { rect(K.dark, 15, 38, 34, 1); rect(K.light, 16, 39, 24, 1); }
    for (let x = 17; x < 49; x += 7) { rect(LINE, x, 36, 1, 1); if (d) rect(LINE, x, 36 + d, 1, 1); }
    for (let i = 0; i < 34; i++) rect((i >> 2) % 2 ? '#26220f' : K.orange, 15 + i, 43 + d, 1, 3);
    // Tor
    rect(LINE, 25, 47 + d, 14, 16);
    rect(K.iron, 26, 48 + d, 12, 15);
    rect(K.steel, 26, 48 + d, 12, 1);
    for (let y = 51; y < 62; y += 3) rect(K.deep, 26, y + d, 12, 1);
    rect('#ffe45c', 30, 49 + d, 4, 1);
    // Schießscharten mit Licht
    mirror(LINE, 17, 49 + d, 6, 4);
    mirror(K.orange, 18, 50 + d, 4, 2);
    // Leiter
    if (d) { rect(K.deep, 44, 32, 1, 10); rect(K.deep, 48, 32, 1, 10); for (let y = 33; y < 42; y += 3) rect(K.steel, 45, y, 3, 1); }
    bags(g, n > 1 ? [8, 16, 48, 56] : [9, 55], 60 + d);
    if (n) bags(g, [12, 52], 56 + d);
    if (n > 2) { rect(GOLD, 17, 34, 30, 1); mirror(GOLD, 6, 45 + d, 5, 1); }
  },
  head({ rect, oval, poly, outline, mirror }, n) {
    // Panzerkuppel mit schwerem Doppelrohr und Mündungsbremsen
    const top = [7, 4, 2, 1][n];
    for (const x of [23, 34]) {
      rect(K.iron, x, top, 7, 28);
      rect(K.steel, x - 1, top, 9, 6);
    }
    poly(K.dark, [[13, 32], [18, 23], [46, 23], [51, 32], [48, 45], [40, 51], [24, 51], [16, 45]]);
    if (n > 1) { rect(K.iron, 9, 28, 6, 14); rect(K.iron, 49, 28, 6, 14); }
    outline();
    poly(K.mid, [[14, 32], [19, 24], [45, 24], [50, 32], [47, 44], [39, 50], [25, 50], [17, 44]]);
    poly(K.light, [[16, 31], [20, 25], [42, 25], [38, 33], [24, 42], [19, 41]]);
    for (const x of [23, 34]) {
      rect(K.steel, x, top + 7, 2, 15 - top);
      rect(K.deep, x + 5, top + 7, 2, 15 - top);
      rect(K.orange, x - 1, top + 2, 9, 1);
      rect(LINE, x + 1, top, 5, 1);
      rect(LINE, x - 1, top + 5, 9, 1);
      rect(LINE, x, 17, 7, 1);
    }
    rect(LINE, 20, 24, 24, 1);
    // Luke und Sehschlitz
    oval(LINE, 32, 38, 7, 6);
    oval(K.dark, 32, 38, 6, 5);
    oval(K.mid, 31, 37, 4.5, 3.4);
    rect(K.bright, 28, 35, 4, 1);
    rect(LINE, 24, 28, 16, 3);
    rect(K.orange, 25, 29, 14, 1);
    mirror(LINE, 18, 34, 1, 1);
    mirror(LINE, 21, 45, 1, 1);
    if (n > 1) mirror(K.orange, 11, 31, 2, 6);
    if (n > 2) rect(GOLD, 25, 47, 14, 1);
  },
};

export const BIG_TOWERS = { aurora, ferron, vanta, kael };

/** Zellen eines Teils ('base' oder 'head'). d: 0 oder RISE. */
export function bigCells(look, part, n, d = RISE) {
  const g = part === 'head' ? pen(BIG, BIG) : pen(BIG, BIG + d);
  BIG_TOWERS[look][part](g, n, d);
  return g.cells;
}
