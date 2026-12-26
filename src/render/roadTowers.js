import { LINE, WHITE, sheet } from './factions/sheet.js';
import { shade } from './shade.js';

// Straßentürme je Fraktion: kleine Brüder der großen Türme, 48 × 64 feine Pixel (1,5 × 2 Kacheln, 32 je
// Kachel), Licht von oben links, der Fuß unten auf der Straße. siteArt.js setzt sie mittig in ein 64er-Bild.
const W = 48;
const H = 64;
const HEAD = 64;
const GOLD = '#ffd34d';

function pen(w = W, h = H) {
  const g = sheet(w, h);
  const mirror = (color, x, y, w = 1, h = 1, right = color) => { g.rect(color, x, y, w, h); g.rect(right, W - x - w, y, w, h); };
  const wings = (light, dark, points) => { g.poly(light, points); g.poly(dark, points.map(([x, y]) => [W - x, y])); };
  return { ...g, mirror, wings };
}

const A = { light: '#eef6ff', mid: '#b7c9de', dark: '#6f86a3', deep: '#3d4d68', cyan: '#4fe3ff', blue: '#2a9fc4', pale: '#c8f7ff' };
function aurora({ rect, oval, poly, outline, mirror, wings }, n, open) {
  // Sockel in zwei Stufen wie beim großen Turm
  poly(A.deep, [[3, 52], [10, 45], [38, 45], [45, 52], [45, 56], [37, 62], [11, 62], [3, 56]]);
  poly(A.dark, [[5, 50], [11, 44], [37, 44], [43, 50], [36, 57], [12, 57]]);
  poly(A.mid, [[11, 48], [15, 43], [33, 43], [37, 48], [32, 53], [16, 53]]);
  if (open) {
    wings(A.light, A.mid, [[12, 50], [5, 26], [7, 14], [12, 26], [19, 46]]);
    if (n) wings(A.mid, A.dark, [[8, 52], [2, 36], [3, 28], [7, 37], [13, 50]]);
    poly(A.cyan, [[24, 2], [31, 13], [24, 26], [17, 13]]);
    rect(A.dark, 20, 30, 8, 18);
  } else {
    wings(A.light, A.mid, [[15, 50], [17, 18], [24, 4], [24, 50]]);
    wings(A.mid, A.dark, [[8, 52], [10, 36], [17, 24], [18, 32], [13, 44], [13, 53]]);
    if (n > 1) wings(A.light, A.mid, [[3, 52], [4, 34], [8, 27], [9, 38], [8, 52]]);
  }
  outline();
  rect(A.light, 16, 45, 16, 1);
  if (open) {
    poly(A.pale, [[24, 4], [24, 24], [18, 13]]);
    poly(WHITE, [[24, 7], [28, 13], [24, 21], [20, 13]]);
    rect(A.cyan, 21, 29, 6, 18); rect(WHITE, 23, 27, 2, 20);
    for (const [x, y, w] of [[10, 17, 4], [14, 20, 4], [18, 22, 12], [30, 20, 4], [34, 17, 4]]) rect(A.pale, x, y, w, 2);
    mirror(A.cyan, 13, 34, 1, 12);
  } else {
    rect(LINE, 23, 16, 1, 34);
    rect(A.blue, 21, 22, 6, 27); rect(A.cyan, 21, 22, 4, 27); rect(A.pale, 22, 23, 1, 24);
    for (let y = 30; y < 46; y += 7) rect(A.deep, 21, y, 6, 1);
    poly(A.cyan, [[24, 13], [28, 20], [24, 28], [20, 20]]);
    rect(WHITE, 22, 17, 1, 6);
  }
  mirror(A.cyan, 11, 58, 6, 2); rect(A.cyan, 19, 58, 10, 2); rect(WHITE, 21, 58, 4, 1);
  mirror(A.cyan, 6, 52, 3, 1);
  if (n) for (const x of [12, 33]) { rect(LINE, x - 1, 47, 5, 7); rect(A.cyan, x, 48, 3, 5); rect(WHITE, x, 48, 1, 2); }
  if (n > 1) { rect(GOLD, 12, 56, 24, 1); for (const x of [3, 41]) { rect(LINE, x - 1, 9, 6, 9); rect(GOLD, x, 10, 4, 7); rect('#fff0a0', x, 10, 1, 3); } }
}

const F = { light: '#dbe4f0', mid: '#8595ad', dark: '#55637d', deep: '#3a4152', shell: '#cdb998', tan: '#a08c70', shade: '#6f604c', red: '#ff4040', hot: '#ffd0a0', hole: '#1b1012' };
function ferron({ rect, oval, poly, hex, outline, mirror, wings }, n, open) {
  // Vier Stelzen, darauf der Stock aus Waben unter einer Schalenhaube
  wings(F.mid, F.dark, [[11, 42], [16, 42], [8, 63], [3, 63]]);
  wings(F.dark, F.deep, [[17, 46], [21, 46], [19, 61], [15, 61]]);
  rect(F.deep, 20, 44, 8, 13);
  if (n) wings(F.tan, F.shade, [[4, 30], [11, 28], [12, 44], [6, 46], [3, 40]]);
  const lift = open ? -9 : 0;
  poly(F.dark, [[9, 26], [15, 20], [33, 20], [39, 26], [39, 42], [32, 49], [16, 49], [9, 42]]);
  poly(F.shade, [[11, 27], [16, 22], [32, 22], [37, 27], [37, 41], [31, 47], [17, 47], [11, 41]]);
  poly(F.tan, [[11, 27], [16, 22], [28, 22], [18, 34], [13, 40], [11, 39]]);
  poly(F.shade, [[9, 24 + lift], [14, 12 + lift], [24, 8 + lift], [34, 12 + lift], [39, 24 + lift], [32, 28 + lift], [16, 28 + lift]]);
  poly(F.tan, [[11, 23 + lift], [15, 13 + lift], [24, 10 + lift], [30, 12 + lift], [22, 26 + lift], [16, 26 + lift]]);
  poly(F.shell, [[14, 19 + lift], [18, 13 + lift], [25, 11 + lift], [20, 18 + lift]]);
  rect(F.mid, 23, 3 + Math.max(0, lift + 3), 2, 7);
  outline();
  rect(F.red, 22, 2 + Math.max(0, lift + 3), 4, 3);
  // Wabenzellen mit Drohnen
  const cells = [[18, 33], [30, 33], [24, 39], [24, 28], [18, 43], [30, 43]].slice(0, [3, 4, 6][n]);
  for (const [x, y] of cells) {
    hex(LINE, x, y, 5.6); hex(F.deep, x, y, 4.6); hex(F.hole, x, y + 0.5, 3.6);
    rect(F.red, x - 2, y, 4, 2); rect(open ? F.hot : F.shell, x - 1, y - 2, 2, 2); if (open) rect(WHITE, x - 1, y, 1, 1);
  }
  if (open) {
    rect(LINE, 12, 18, 24, 3); rect(F.red, 14, 19, 20, 1);
    for (const [x, y] of [[3, 8], [39, 12], [40, 30]].slice(0, n + 1)) { rect(LINE, x - 1, y - 1, 8, 6); rect(F.shell, x, y, 6, 2); rect(F.tan, x, y + 2, 6, 2); rect(F.red, x + 2, y + 1, 2, 2); rect(F.mid, x - 1, y - 2, 3, 1); rect(F.mid, x + 4, y - 2, 3, 1); }
  } else mirror(F.red, 14, 16, 3, 1);
  mirror(F.light, 10, 27, 1, 13, F.mid);
  mirror(F.red, 7, 56, 2, 2);
  if (n > 1) { rect(GOLD, 15, 48, 18, 1); rect(GOLD, 20, 9 + lift, 8, 1); }
}

const V = { edge: '#8a74b8', mid: '#5c4a86', dark: '#33265a', black: '#1c1434', violet: '#b45cff', glow: '#ecd6ff', eye: '#ffd34d' };
function vanta({ rect, oval, poly, outline }, n, open) {
  // Aufgebrochener Fels, zwei Krallen als Knospe, dazwischen das Auge
  poly(V.black, [[3, 62], [9, 52], [17, 48], [33, 47], [41, 53], [45, 62]]);
  poly(V.dark, [[6, 61], [12, 53], [20, 49], [28, 50], [23, 61]]);
  poly(V.mid, [[18, 54], [20, 40], [28, 38], [31, 54]]);
  const s = open ? 6 : 0;
  poly(V.mid, [[16, 55], [6 - s / 2, 40], [6 - s, 24], [13 - s, 10], [22 - s, 3], [18 - s, 14], [15 - s / 2, 28], [18, 42], [23, 52]]);
  poly(V.dark, [[32, 55], [42 + s / 2, 42], [43 + s, 26], [37 + s, 14], [28 + s, 6], [31 + s, 17], [33 + s / 2, 30], [30, 43], [26, 52]]);
  if (n) { poly(V.mid, [[10, 57], [3, 46], [3, 35], [8, 45], [15, 55]]); poly(V.dark, [[38, 57], [45, 47], [45, 36], [40, 46], [33, 55]]); }
  if (n > 1) poly(V.mid, [[22, 49], [23, 16], [25, 12], [27, 30], [27, 49]]);
  outline();
  poly(V.edge, [[8 - s, 25], [13 - s, 13], [20 - s, 6], [16 - s, 15], [11 - s, 25], [9 - s / 2, 38]]);
  for (let y = 38; y < 55; y++) rect(V.violet, 23 + Math.round(Math.sin(y * 0.5) * 1.6), y, 2, 1);
  const r = open ? 8 : 6;
  oval(LINE, 24, 30, r + 1.5, r);
  oval(open ? V.violet : V.dark, 24, 30, r, r - 1.2);
  oval(open ? V.glow : V.violet, 24, 30, r * 0.6, r * 0.55);
  rect(V.eye, 23, 30 - (open ? 4 : 2), 2, open ? 8 : 4);
  rect(V.glow, 24 - r / 2, 27, 2, 2);
  for (const [x, y] of [[10, 58], [34, 57], [19, 60]]) rect(V.violet, x, y, 4, 1);
  if (n > 1) { rect(GOLD, 14, 52, 3, 1); rect(GOLD, 31, 52, 3, 1); rect(V.glow, 22 - s, 3, 1, 3); rect(V.glow, 28 + s, 6, 1, 3); }
}

const K = { bright: '#c8d38a', light: '#a3b262', mid: '#7a8947', dark: '#4b5629', steel: '#8f9ba8', iron: '#55606e', deep: '#2a313c', orange: '#ff9a2e', bag: '#b39a63', sand: '#d6bf86' };
// Kael: flacher, breiter Bunker, obendrauf ein Panzerturm mit einer flachen Kanone, die ringsum schwenkt.
// Sockel und Kopf sind getrennt: Der Kopf (64 × 64, Drehpunkt in der Mitte) sitzt auf KAEL_PIVOT im Sockel.
function kaelBase({ rect, oval, poly, outline, mirror, wings }, n) {
  poly(K.dark, [[2, 48], [9, 34], [39, 34], [46, 48], [46, 56], [39, 63], [9, 63], [2, 56]]);
  poly(K.mid, [[4, 48], [10, 36], [38, 36], [44, 48], [36, 54], [12, 54]]);
  poly(K.light, [[6, 46], [11, 37], [30, 37], [14, 50]]);
  if (n) wings(K.steel, K.iron, [[2, 48], [8, 38], [12, 40], [6, 52]]);
  outline();
  // Drehkranz
  oval(LINE, 24, 40, 15, 9.6); oval(K.deep, 24, 40, 14, 8.6); oval(K.iron, 24, 39, 13, 7.6);
  for (let i = 0; i < 34; i++) rect((i >> 2) % 2 ? '#26220f' : K.orange, 7 + i, 55, 1, 3);
  mirror(LINE, 11, 59, 7, 4); mirror(K.orange, 12, 60, 5, 2);
  for (const x of n ? [6, 24, 42] : [6, 42]) { oval(LINE, x, 60, 5, 3.4); oval(K.bag, x, 60, 4, 2.5); rect(K.sand, x - 3, 58, 4, 1); }
  if (n > 1) { rect(GOLD, 10, 35, 28, 1); mirror(GOLD, 4, 49, 5, 1); }
}
/** Kopf mit Kanone nach oben. Im Kampf fährt das Rohr aus und die Optik leuchtet. */
function kaelHead({ rect, oval, poly, outline }, n, open) {
  const tip = open ? 2 : 5;
  rect(K.iron, 29, tip + 3, 6, 27 - tip); rect(K.steel, 27, tip, 10, 6);
  if (n > 1) { rect(K.iron, 23, 20, 3, 10); rect(K.iron, 38, 20, 3, 10); }
  poly(K.dark, [[22, 28], [27, 22], [37, 22], [42, 28], [43, 40], [37, 45], [27, 45], [21, 40]]);
  outline();
  rect(K.steel, 29, tip + 6, 2, 16 - tip); rect(K.deep, 33, tip + 6, 2, 16 - tip);
  rect(K.orange, 27, tip + 2, 10, 1); rect(LINE, 30, tip, 4, 1); rect(LINE, 27, tip + 6, 10, 1); rect(LINE, 29, 17, 6, 1);
  poly(K.mid, [[23, 29], [28, 23], [36, 23], [41, 29], [42, 39], [36, 43], [28, 43], [22, 39]]);
  poly(K.light, [[24, 29], [28, 24], [34, 24], [28, 33], [23, 37]]);
  rect(LINE, 27, 23, 10, 5); rect(K.iron, 28, 24, 8, 3); rect(K.steel, 28, 24, 8, 1);
  oval(LINE, 34, 36, 4.6, 4.2); oval(K.dark, 34, 36, 3.6, 3.2); oval(K.bright, 33, 35, 1.6, 1.2);
  rect(LINE, 24, 34, 4, 3); rect(open ? '#ffe45c' : K.orange, 25, 35, 2, 1);
  for (let i = 0; i < 12; i++) rect((i >> 1) % 2 ? '#26220f' : K.orange, 26 + i, 41, 1, 2);
  if (n > 2) rect(GOLD, 28, 22, 8, 1);
}
/** Drehpunkt des Kopfs im Sockelbild (48 × 64). */
export const KAEL_PIVOT = [24, 38];
/** Vom Drehpunkt bis zur Mündung in Pixeln. */
export const KAEL_REACH = 30;

/** Sockel ohne Kopf (ROAD_W × ROAD_H). */
export function kaelBaseCells(n) {
  const g = pen();
  kaelBase(g, n);
  return shade(g.cells, W);
}

/** Zellen des Kopfs, um den Drehpunkt in harten Pixeln gedreht (angle: 0 = oben, im Uhrzeigersinn), HEAD × HEAD. */
export function kaelHeadCells(n, open, angle = 0) {
  const g = pen(HEAD, HEAD);
  kaelHead(g, n, open);
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const mid = HEAD / 2;
  return shade(
    Array.from({ length: HEAD * HEAD }, (_, i) => {
      const [dx, dy] = [(i % HEAD) + 0.5 - mid, Math.floor(i / HEAD) + 0.5 - mid];
      const [x, y] = [Math.floor(mid + dx * cos + dy * sin), Math.floor(mid - dx * sin + dy * cos)];
      return x >= 0 && y >= 0 && x < HEAD && y < HEAD ? g.cells[y * HEAD + x] : null;
    }),
    HEAD,
  );
}

/** Sockel und Kopf in Ruhelage zusammen, wie ihn die Karte außerhalb eines Kampfs zeigt. */
function kaelRest(n, open) {
  const out = kaelBaseCells(n);
  const [px, py] = KAEL_PIVOT;
  kaelHeadCells(n, open).forEach((color, i) => {
    const [x, y] = [(i % HEAD) - HEAD / 2 + px, Math.floor(i / HEAD) - HEAD / 2 + py];
    if (color && x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = color;
  });
  return out;
}

const DRAW = { aurora, ferron, vanta };

export const ROAD_W = W;
export const ROAD_H = H;

/** Zellen eines Straßenturms (ROAD_W × ROAD_H), n: Ausbaustufe ab 0, open: im Kampf. */
export function roadCells(look, n, open) {
  if (look === 'kael') return kaelRest(n, open);
  const g = pen();
  DRAW[look](g, n, open);
  return shade(g.cells, W);
}
