import { LINE, WHITE, sheet } from './factions/sheet.js';

// Türme der Basis (Plasmaturm) und der Außenposten (Geschützturm) in der Feinheit der Figuren:
// 32 Grafik-Pixel je Kachel, je Fraktion eigener Sockel und drehbarer Kopf. Der Kopf zeigt im Bild
// nach oben, sein Drehpunkt liegt in PIVOT. Links und rechts bleiben 4 Pixel Gasse.
// Drehen und Zwischenspeichern: aimedArt.js.

export const TOWER_SIZE = 32;
export const PIVOT = { turret: [16, 17] };
const GOLD = '#ffd34d';

/** Raster mit 4 Pixeln Gasse: sheet() hält selbst nur 2 frei. */
function pen() {
  const g = sheet(TOWER_SIZE, TOWER_SIZE);
  const { rect } = g;
  const mirror = (color, x, y, w = 1, h = 1, right = color) => {
    rect(color, x, y, w, h);
    rect(right, TOWER_SIZE - x - w, y, w, h);
  };
  const wings = (light, dark, points) => {
    g.poly(light, points);
    g.poly(dark, points.map(([x, y]) => [TOWER_SIZE - x, y]));
  };
  return { ...g, mirror, wings };
}

// ---------- Aurora: weißer Lack, Cyan ----------
const A = { light: '#eef6ff', mid: '#b7c9de', dark: '#6f86a3', deep: '#3d4d68', cyan: '#4fe3ff', blue: '#2a9fc4', pale: '#c8f7ff' };

const aurora = {
  turret: {
    base({ rect, oval, poly, outline, mirror }, n) {
      poly(A.deep, [[5, 20], [27, 20], [28, 27], [24, 31], [8, 31], [4, 27]]);
      poly(A.dark, [[6, 18], [26, 18], [27, 25], [5, 25]]);
      oval(A.mid, 16, 19, 10, 6);
      outline();
      oval(A.light, 15, 18, 8, 4.4);
      oval(A.deep, 16, 18, 5.5, 3.2);
      mirror(A.cyan, 7, 27, 3, 2);
      rect(A.cyan, 13, 28, 6, 1);
      mirror(A.mid, 11, 27, 1, 3);
      if (n > 1) {
        rect(GOLD, 8, 25, 16, 1);
        mirror(GOLD, 6, 22, 1, 2);
      }
    },
    head({ rect, oval, poly, outline, mirror }, n) {
      // Flache Kuppel mit Magnetschienen statt Rohren
      const rails = [[14], [10, 18], [8, 14, 20]][n];
      for (const x of rails) rect(A.mid, x, n === 2 && x === 14 ? 1 : 3, 4, 13);
      poly(A.light, [[10, 13], [22, 13], [25, 19], [21, 23], [11, 23], [7, 19]]);
      outline();
      for (const x of rails) {
        const top = n === 2 && x === 14 ? 1 : 3;
        rect(A.light, x, top, 1, 12);
        rect(A.deep, x + 1, top + 1, 2, 10);
        for (let y = top + 2; y < 12; y += 3) rect(A.cyan, x + 1, y, 2, 1);
        rect(A.pale, x + 1, top, 2, 1);
      }
      oval(A.mid, 16, 18, 6, 4);
      oval(A.light, 15, 17, 4.4, 3);
      oval(A.blue, 16, 18, 2.6, 2);
      rect(A.cyan, 14, 17, 3, 1);
      rect(WHITE, 14, 17, 1, 1);
      mirror(A.dark, 10, 20, 3, 1);
      if (n > 1) rect(GOLD, 12, 22, 8, 1);
    },
  },
};

// ---------- Ferron: Chrom, dunkles Metall, rote Lichter ----------
const F = { light: '#dbe4f0', mid: '#8595ad', dark: '#55637d', deep: '#3a4152', shell: '#cdb998', tan: '#a08c70', shade: '#6f604c', red: '#ff4040', hot: '#ffd0a0', hole: '#1b1012' };

const ferron = {
  turret: {
    base({ rect, oval, poly, outline, mirror, wings }, n) {
      wings(F.mid, F.dark, [[9, 17], [13, 20], [8, 31], [4, 31], [6, 24]]);
      rect(F.deep, 13, 22, 6, 9);
      oval(F.shade, 16, 21, 10, 6);
      oval(F.tan, 15, 20, 8, 4.6);
      outline();
      oval(F.deep, 16, 18, 5.5, 3);
      for (const x of [9, 14, 19]) {
        rect(F.hole, x, 23, 4, 3);
        rect(F.red, x + 1, 24, 2, 1);
      }
      mirror(F.light, 4, 30, 4, 1, F.mid);
      mirror(F.light, 8, 25, 1, 3, F.mid);
      if (n > 1) rect(GOLD, 9, 22, 14, 1);
    },
    head({ rect, oval, poly, outline, mirror }, n) {
      // Werferkorb: Stachelrohre aus einer Chromhülle
      const tubes = [[14], [10, 18], [8, 14, 20]][n];
      for (const x of tubes) {
        const top = n === 2 && x === 14 ? 1 : 4;
        rect(F.mid, x, top + 3, 4, 11);
        poly(F.light, [[x, top + 4], [x + 2, top - 1], [x + 4, top + 4]]);
      }
      oval(F.tan, 16, 18, 9, 6);
      outline();
      oval(F.shell, 15, 17, 7, 4.2);
      for (const x of tubes) {
        const top = n === 2 && x === 14 ? 1 : 4;
        rect(F.light, x, top + 4, 1, 6);
        rect(F.red, x + 1, top + 5, 2, 2);
        rect(F.deep, x, top + 9, 4, 1);
      }
      oval(F.hole, 16, 18, 3.4, 2.4);
      oval(F.red, 16, 18, 2.2, 1.5);
      rect(F.hot, 15, 17, 2, 1);
      mirror(F.shade, 9, 20, 3, 1);
      if (n > 1) rect(GOLD, 12, 22, 8, 1);
    },
  },
};

// ---------- Vanta: Schwarz, Violett, schief und spitz ----------
const V = { edge: '#8a74b8', mid: '#5c4a86', dark: '#33265a', black: '#1c1434', violet: '#b45cff', glow: '#ecd6ff' };

const vanta = {
  turret: {
    base({ rect, oval, poly, outline, wings }, n) {
      // Klappe im Boden, die Zacken stehen offen
      poly(V.black, [[4, 24], [8, 19], [24, 19], [28, 24], [24, 31], [8, 31]]);
      wings(V.mid, V.dark, [[4, 24], [5, 15], [9, 20], [10, 25]]);
      oval(V.dark, 16, 23, 9, 5.5);
      outline();
      oval(V.black, 16, 21, 6.5, 3.4);
      rect(V.edge, 7, 27, 7, 1);
      rect(V.violet, 10, 29, 12, 1);
      rect(V.glow, 14, 29, 4, 1);
      if (n > 1) rect(GOLD, 9, 26, 14, 1);
    },
    head({ rect, oval, poly, outline, wings }, n) {
      // Dornenwerfer: zwei Zinken wie eine Armbrust, dazwischen der Bolzen
      wings(V.edge, V.mid, [[11, 19], [8, 9], [10, n ? 2 : 5], [13, 11], [15, 17]]);
      if (n > 1) wings(V.mid, V.dark, [[10, 20], [5, 14], [5, 8], [8, 13], [13, 17]]);
      poly(V.dark, [[10, 16], [22, 16], [21, 21], [16, 24], [11, 21]]);
      outline();
      rect(V.violet, 15, n ? 4 : 7, 2, 12);
      rect(V.glow, 15, n ? 4 : 7, 1, 5);
      poly(V.glow, [[14, n ? 5 : 8], [16, n ? 1 : 4], [18, n ? 5 : 8]]);
      oval(V.black, 16, 19, 3, 2.4);
      rect(V.violet, 15, 18, 2, 2);
      rect(V.glow, 15, 18, 1, 1);
      if (n > 1) rect(GOLD, 12, 22, 8, 1);
    },
  },
};

// ---------- Kael: Oliv, Stahl, Orange, gedrungen ----------
const K = { bright: '#c8d38a', light: '#a3b262', mid: '#7a8947', dark: '#4b5629', steel: '#8f9ba8', iron: '#55606e', deep: '#2a313c', orange: '#ff9a2e', yellow: '#ffe45c', bag: '#b39a63', sand: '#d6bf86' };

/** Sandsäcke in einer Reihe. */
function bags({ oval, rect }, xs, y) {
  for (const x of xs) {
    oval(LINE, x, y + 0.5, 3.8, 2.8);
    oval(K.bag, x, y + 0.5, 3, 2);
    rect(K.sand, x - 2, y - 1, 3, 1);
  }
}

const kael = {
  turret: {
    base(g, n) {
      const { rect, oval, poly, outline, wings } = g;
      wings(K.steel, K.iron, [[11, 19], [14, 21], [8, 30], [5, 30]]);
      rect(K.iron, 14, 20, 4, 9);
      oval(K.dark, 16, 20, 8, 4.5);
      outline();
      oval(K.mid, 16, 19, 6, 3);
      rect(K.orange, 15, 23, 2, 1);
      bags(g, [8, 16, 24], 28);
      if (n) bags(g, [7, 25], 24);
      if (n > 1) rect(GOLD, 11, 22, 10, 1);
    },
    head({ rect, oval, poly, outline, mirror }, n) {
      // Zwillingsgeschütz mit Schild
      const barrels = [[14], [11, 18], [9, 14, 19]][n];
      for (const x of barrels) rect(K.iron, x, n === 2 && x === 14 ? 1 : 3, 3, 13);
      poly(K.mid, [[8, 13], [24, 13], [26, 17], [22, 20], [10, 20], [6, 17]]);
      rect(K.dark, 12, 20, 8, 4);
      outline();
      for (const x of barrels) {
        const top = n === 2 && x === 14 ? 1 : 3;
        rect(K.steel, x, top, 1, 10);
        rect(K.orange, x, top + 1, 3, 1);
        rect(K.deep, x + 1, top, 1, 1);
      }
      rect(K.light, 9, 13, 14, 1);
      rect(K.bright, 10, 14, 4, 1);
      rect(LINE, 13, 16, 6, 2);
      rect(K.orange, 14, 16, 4, 1);
      mirror(K.deep, 9, 17, 1, 1);
      rect(K.orange, 14, 22, 4, 1);
      if (n > 1) rect(GOLD, 11, 19, 10, 1);
    },
  },
};

export const BASE_TOWERS = { aurora, ferron, vanta, kael };

const grain = (x, y) => {
  let v = Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
};

/** Zellen eines Teils ('base' oder 'head'), Farbe oder null. */
export function towerCells(look, type, part, stage) {
  const g = pen();
  BASE_TOWERS[look][type][part](g, stage);
  return g.cells;
}

/** Wie fine.js: Kantenlicht von links oben, Schatten rechts unten, etwas Körnung. Leuchtendes bleibt. */
export function shade(cells, wide = Math.sqrt(cells.length)) {
  const [size, tall] = [wide, cells.length / wide];
  const at = (x, y) => (x >= 0 && y >= 0 && x < size && y < tall ? cells[y * size + x] : null);
  const edge = (x, y) => !at(x, y) || at(x, y) === LINE;
  return cells.map((color, i) => {
    if (!color || color === LINE) return color;
    const [x, y] = [i % size, Math.floor(i / size)];
    const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
    const [max, min] = [Math.max(...rgb), Math.min(...rgb)];
    if (max > 215 && (max - min > 70 || min === 255)) return color;
    let light = 1.05 - (y / tall) * 0.2 + (grain(x, y) - 0.5) * 0.1;
    if (edge(x, y - 1)) light += 0.3;
    else if (edge(x - 1, y)) light += 0.16;
    if (edge(x, y + 1)) light -= 0.24;
    else if (edge(x + 1, y)) light -= 0.18;
    return `#${rgb.map((v) => Math.min(255, Math.round(v * light)).toString(16).padStart(2, '0')).join('')}`;
  });
}
