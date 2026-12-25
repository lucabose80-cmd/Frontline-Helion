import { LINE, WHITE, sheet } from './factions/sheet.js';

// Türme der Basis (Plasmaturm) und der Außenposten (Geschützturm) in der Feinheit der Figuren:
// 32 Grafik-Pixel je Kachel, je Fraktion eigener Sockel und drehbarer Kopf. Der Kopf zeigt im Bild
// nach oben, sein Drehpunkt liegt in PIVOT. Links und rechts bleiben 4 Pixel Gasse.
// Entwurf: noch nicht im Spiel eingebaut.

export const TOWER_SIZE = 32;
export const PIVOT = { plasma: [16, 14], turret: [16, 17] };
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
  plasma: {
    base({ rect, poly, outline, mirror, wings }, n) {
      // Zweistufiger Sockel, darauf eine schlanke Säule mit Cyan-Ader
      poly(A.deep, [[5, 25], [27, 25], [27, 28], [23, 31], [9, 31], [5, 28]]);
      poly(A.dark, [[6, 23], [26, 23], [27, 26], [5, 26]]);
      poly(A.mid, [[9, 21], [23, 21], [26, 24], [6, 24]]);
      wings(A.light, A.mid, [[11, 23], [13, 14], [16, 14], [16, 23]]);
      if (n) wings(A.light, A.dark, [[5, 27], [4, 17], [6, 14], [8, 25]]);
      outline();
      rect(A.light, 9, 21, 9, 1);
      rect(A.blue, 15, 16, 2, 7);
      rect(A.cyan, 15, 16, 1, 7);
      mirror(A.cyan, 8, 29, 3, 1);
      rect(A.cyan, 13, 29, 6, 1);
      mirror(A.deep, 10, 26, 1, 2);
      if (n > 1) mirror(A.cyan, 5, 19, 1, 5);
      if (n > 2) {
        rect(GOLD, 9, 24, 14, 1);
        mirror(GOLD, 5, 17, 1, 2);
      }
    },
    head({ rect, oval, poly, outline, mirror, wings }, n) {
      // Ring als Fassung, darin ein langer Prismenkristall, der nach vorn zeigt
      oval(A.mid, 16, 16, 7, 6);
      oval(A.light, 15, 15, 5.6, 4.6);
      if (n > 1) wings(A.light, A.mid, [[9, 17], [6, 9], [9, 8], [12, 14]]);
      const tip = [5, 3, 2, 1][n];
      poly(A.cyan, [[16, tip], [20, 11], [18, 19], [14, 19], [12, 11]]);
      outline();
      oval(A.deep, 16, 16, 4, 3.4);
      poly(A.blue, [[16, tip], [20, 11], [18, 18], [16, 18]]);
      poly(A.cyan, [[16, tip], [16, 18], [14, 18], [12, 11]]);
      poly(A.pale, [[16, tip + 1], [16, 12], [13, 11]]);
      rect(WHITE, 15, tip + 3, 1, 6);
      mirror(A.cyan, 10, 16, 1, 2);
      if (n > 1) mirror(A.cyan, 8, 9, 1, 3);
      if (n > 2) {
        rect(GOLD, 12, 20, 8, 1);
        mirror(GOLD, 7, 8, 2, 1);
      }
    },
  },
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
  plasma: {
    base({ rect, oval, poly, outline, mirror, wings }, n) {
      // Drei Stelzen, dazwischen eine Wabe als Antrieb
      wings(F.mid, F.dark, [[10, 20], [13, 22], [8, 31], [4, 31]]);
      rect(F.deep, 14, 23, 4, 8);
      oval(F.shade, 16, 22, 8, 5.5);
      oval(F.tan, 15, 21, 6.4, 4.2);
      if (n) mirror(F.shell, 5, 19, 3, 5, F.shade);
      outline();
      rect(F.deep, 10, 22, 12, 1);
      for (const x of [11, 15, 19]) {
        rect(F.hole, x, 24, 3, 2);
        rect(F.red, x + 1, 24, 1, 1);
      }
      mirror(F.light, 4, 30, 4, 1, F.mid);
      mirror(F.light, 9, 24, 1, 2, F.mid);
      if (n > 1) mirror(F.red, 6, 20, 1, 3);
      if (n > 2) rect(GOLD, 11, 19, 10, 1);
    },
    head({ rect, oval, poly, outline, mirror, wings }, n) {
      // Stachelkugel: rundum Chromdornen, vorn der lange Stachel und das rote Auge
      const count = [5, 7, 9, 9][n];
      for (let i = 1; i < count; i++) {
        const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        const reach = n > 2 ? 12 : 10.5;
        poly(x < 0 ? F.light : F.mid, [[16 + x * reach, 15 + y * reach], [16 - y * 2 + x * 4, 15 + x * 2 + y * 4], [16 + y * 2 + x * 4, 15 - x * 2 + y * 4]]);
      }
      poly(F.light, [[16, n ? 0 : 2], [19, 11], [13, 11]]);
      oval(F.tan, 16, 15, 7, 7);
      outline();
      oval(F.shell, 15, 14, 5.4, 5.2);
      rect(F.shade, 10, 18, 12, 1);
      oval(F.hole, 16, 12.5, 3.6, 2.8);
      oval(F.red, 16, 12.5, 2.4, 1.8);
      rect(F.hot, 15, 12, 2, 1);
      rect(WHITE, 16, n ? 1 : 3, 1, 5);
      mirror(F.shade, 11, 16, 1, 2);
      if (n > 1) rect(F.red, 14, 19, 4, 1);
      if (n > 2) rect(GOLD, 13, 20, 6, 1);
    },
  },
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
  plasma: {
    base({ rect, poly, outline }, n) {
      // Schiefer Felssockel mit Krallen
      poly(V.black, [[4, 31], [7, 24], [12, 21], [22, 20], [26, 25], [28, 31]]);
      poly(V.dark, [[5, 30], [8, 24], [13, 21], [18, 22], [14, 30]]);
      poly(V.mid, [[12, 26], [13, 17], [19, 16], [21, 26]]);
      if (n) poly(V.mid, [[7, 26], [4, 18], [6, 13], [8, 19], [11, 25]]);
      if (n > 1) poly(V.dark, [[21, 25], [25, 17], [27, 11], [28, 19], [25, 27]]);
      outline();
      rect(V.edge, 13, 18, 1, 7);
      rect(V.violet, 9, 27, 3, 1);
      rect(V.violet, 17, 28, 5, 1);
      rect(V.glow, 15, 22, 1, 3);
      if (n) rect(V.violet, 6, 17, 1, 4);
      if (n > 1) rect(V.violet, 26, 15, 1, 4);
      if (n > 2) {
        rect(GOLD, 12, 25, 9, 1);
        rect(GOLD, 6, 21, 3, 1);
      }
    },
    head({ rect, oval, poly, outline }, n) {
      // Sichelschnabel: ein krummer Dorn mit violetter Linse
      const tip = [5, 3, 1, 0][n];
      poly(V.mid, [[9, 19], [10, 11], [14, 6], [20, tip], [17, 8], [19, 13], [22, 17], [19, 21], [12, 22]]);
      if (n > 1) poly(V.dark, [[9, 18], [5, 12], [7, 5], [9, 11], [12, 14]]);
      if (n > 2) poly(V.dark, [[22, 18], [26, 12], [26, 6], [23, 11], [20, 13]]);
      outline();
      poly(V.edge, [[10, 12], [14, 7], [20, tip], [15, 9], [12, 17], [10, 18]]);
      poly(V.dark, [[17, 9], [19, 13], [22, 17], [19, 20], [17, 16]]);
      oval(V.black, 15.5, 16, 3.8, 3.8);
      oval(V.violet, 15.5, 16, 2.4, 2.4);
      rect(V.glow, 14, 15, 2, 1);
      rect(V.glow, 18, tip + 2, 1, 2);
      if (n > 1) rect(V.violet, 7, 8, 1, 4);
      if (n > 2) {
        rect(GOLD, 12, 20, 7, 1);
        rect(V.violet, 24, 9, 1, 3);
      }
    },
  },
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
  plasma: {
    base(g, n) {
      const { rect, poly, outline, mirror, wings } = g;
      poly(K.dark, [[4, 29], [6, 20], [26, 20], [28, 29], [26, 31], [6, 31]]);
      poly(K.mid, [[6, 27], [8, 20], [20, 20], [20, 27]]);
      rect(K.light, 8, 19, 16, 2);
      if (n) wings(K.steel, K.iron, [[4, 30], [4, 20], [8, 18], [9, 30]]);
      outline();
      for (let i = 0; i < 16; i++) rect((i >> 1) % 2 ? '#26220f' : K.orange, 8 + i, 23, 1, 2);
      mirror('#26220f', 10, 21, 1, 1);
      bags(g, n > 1 ? [8, 14, 20, 25] : [9, 23], 28);
      if (n > 1) mirror(K.steel, 5, 22, 1, 1);
      if (n > 2) rect(GOLD, 9, 19, 14, 1);
    },
    head({ rect, oval, poly, outline, mirror }, n) {
      // Panzerkuppel mit einem dicken Rohr
      const wide = n > 1 ? 6 : 4;
      const x = 16 - wide / 2;
      const top = [4, 2, 1, 0][n];
      rect(K.iron, x, top, wide, 14);
      rect(K.steel, x - 1, top, wide + 2, 4);
      oval(K.mid, 16, 17, 8, 7);
      if (n) mirror(K.dark, 7, 15, 3, 7);
      outline();
      oval(K.light, 14.8, 15.6, 5.8, 4.8);
      oval(K.mid, 16, 17, 4.6, 3.8);
      rect(K.steel, x, top + 4, 1, Math.max(1, 6 - top));
      rect(K.orange, x - 1, top + 1, wide + 2, 1);
      rect(K.deep, x + 1, top, wide - 2, 1);
      if (top < 3) rect(K.deep, x, top + 7, wide, 1);
      rect(K.bright, 11, 14, 3, 1);
      rect(LINE, 13, 18, 6, 2);
      rect(K.orange, 14, 18, 4, 1);
      mirror(K.deep, 11, 20, 1, 1);
      if (n > 1) mirror(K.orange, 8, 16, 1, 3);
      if (n > 2) rect(GOLD, 12, 22, 8, 1);
    },
  },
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

/** Kopf um angle (0 = oben, im Uhrzeigersinn) um den Drehpunkt gedreht, in harten Pixeln. */
export function turned(cells, type, angle) {
  const [px, py] = PIVOT[type];
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return cells.map((_, n) => {
    const [dx, dy] = [(n % TOWER_SIZE) + 0.5 - px, Math.floor(n / TOWER_SIZE) + 0.5 - py];
    const [i, j] = [Math.floor(px + dx * cos + dy * sin), Math.floor(py - dx * sin + dy * cos)];
    return i >= 0 && j >= 0 && i < TOWER_SIZE && j < TOWER_SIZE ? cells[j * TOWER_SIZE + i] : null;
  });
}

/** Wie fine.js: Kantenlicht von links oben, Schatten rechts unten, etwas Körnung. Leuchtendes bleibt. */
export function shade(cells) {
  const size = TOWER_SIZE;
  const at = (x, y) => (x >= 0 && y >= 0 && x < size && y < size ? cells[y * size + x] : null);
  const edge = (x, y) => !at(x, y) || at(x, y) === LINE;
  return cells.map((color, i) => {
    if (!color || color === LINE) return color;
    const [x, y] = [i % size, Math.floor(i / size)];
    const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
    const [max, min] = [Math.max(...rgb), Math.min(...rgb)];
    if (max > 215 && (max - min > 70 || min === 255)) return color;
    let light = 1.05 - (y / size) * 0.2 + (grain(x, y) - 0.5) * 0.1;
    if (edge(x, y - 1)) light += 0.3;
    else if (edge(x - 1, y)) light += 0.16;
    if (edge(x, y + 1)) light -= 0.24;
    else if (edge(x + 1, y)) light -= 0.18;
    return `#${rgb.map((v) => Math.min(255, Math.round(v * light)).toString(16).padStart(2, '0')).join('')}`;
  });
}
