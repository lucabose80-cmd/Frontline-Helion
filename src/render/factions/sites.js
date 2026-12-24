// Stationen (48 × 48) und höhere Stufen der Straßentürme (32 × 32) für Ferron, Vanta und Kael.
// Jede Funktion bekommt das Raster aus siteArt.js und die Nummer des Bildes n ab 0.

const LINE = '#0a0e17';
const SHADOW = '#05070d';
const WHITE = '#f2f8ff';
const GOLD = '#ffd34d';
const TITAN = '#cfe0f5';
const PINK = '#ff7ad9';

function drone({ rect }, x, y) {
  rect(LINE, x - 1, y - 1, 7, 5);
  rect('#b9a58a', x, y, 5, 3);
  rect('#ff4040', x + 2, y + 1, 2, 1);
}

function hazard({ rect }, x, y, w, h = 2) {
  for (let i = 0; i < w; i++) rect((i >> 1) % 2 ? '#26220f' : '#ff9a2e', x + i, y, 1, h);
}

/** Titanbrocken. */
function ore({ rect }, spots) {
  for (const [x, y] of spots) {
    rect(LINE, x - 1, y - 1, 6, 5);
    rect('#8fa3bd', x, y, 4, 3);
    rect(TITAN, x, y, 3, 1);
  }
}

const STATIONS = {
  // Titanfresser: große Fräse auf Beinen, um die Drohnen kreisen.
  'titanmine-ferron'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 24, 40, 20, 6);
    for (const [x, w] of [[7, 3], [14, 3], [31, 3], [38, 3]]) rect('#3a4152', x, 20, w, 22);
    const r = [11, 13, 15][n];
    oval('#6f604c', 24, 17, r + 2, r);
    oval('#b9a58a', 22, 15, r - 1, r - 3);
    poly('#8595ad', [[15, 24], [33, 24], [24, 44]]);
    poly('#dbe4f0', [[15, 24], [22, 24], [24, 44]]);
    if (n) for (const x of [12, 35]) rect('#8595ad', x, 1, 1, 9);
    outline();
    for (let i = 0; i < 4; i++) rect('#3a4152', 17 + i * 2, 27 + i * 4, 14 - i * 4, 1);
    for (const [x, y] of [[14, 12], [29, 11], [13, 19], [31, 19], [21, 7], [26, 23]]) {
      rect('#1b1012', x, y, 4, 2);
      if (n) rect('#ff4040', x + 1, y, 2, 1);
    }
    oval(LINE, 24, 16, 5, 5);
    oval('#ff4040', 24, 16, 3.5, 3.5);
    if (n) oval(n === 2 ? GOLD : '#ffd0a0', 24, 16, 2, 2);
    if (n) for (const x of [12, 35]) rect('#ff4040', x, 0, 1, 2);
    ore(g, [[4, 41], [38, 42], [30, 43]].slice(0, n + 1));
    for (const [x, y] of [[2, 6], [40, 10], [41, 28], [1, 28]].slice(0, n + 2)) drone(g, x, y);
  },
  // Titanstollen: Tor im Fels mit Schienen.
  'titanmine-vanta'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 24, 40, 22, 6);
    poly('#241b40', [[2, 40], [8, 18], [18, 12 - n * 3], [30, 9 - n * 3], [40, 20], [46, 40]]);
    poly('#4f427a', [[2, 40], [8, 18], [18, 12 - n * 3], [22, 22], [14, 40]]);
    if (n) poly('#4f427a', [[34, 16], [39, 2], [43, 24]]);
    outline();
    poly(LINE, [[14, 41], [16, 24], [31, 22], [34, 41]]);
    poly('#120d1f', [[16, 41], [18, 26], [29, 24], [32, 41]]);
    for (const [x, y] of [[21, 46], [21, 42], [22, 38], [22, 34]]) rect('#8270bd', x - 3, y, 10, 1);
    rect('#8595ad', 20, 32, 1, 16);
    rect('#8595ad', 27, 32, 1, 16);
    rect(LINE, 19, 35, 10, 7);
    rect('#33265a', 20, 36, 8, 5);
    rect(TITAN, 21, 35, 6, 2);
    rect(WHITE, 22, 35, 2, 1);
    for (const x of n ? [12, 34] : [34]) {
      rect(LINE, x - 1, 25, 4, 6);
      rect(GOLD, x, 26, 2, 4);
    }
    for (const [x, y] of [[9, 28], [7, 34], [38, 30]].slice(0, n + 1)) rect('#8d5fd6', x, y, 3, 1);
    ore(g, [[6, 42], [38, 42], [11, 44]].slice(0, n + 1));
    if (n === 2) {
      rect(GOLD, 17, 23, 14, 1);
      rect(GOLD, 38, 3, 2, 3);
    }
  },
  // Titanwerk: schwerer Bohrturm mit Förderband.
  'titanmine-kael'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 24, 41, 22, 5);
    rect('#474f5c', 3, 32, 42, 9);
    rect('#77808f', 3, 32, 42, 2);
    for (const x of n ? [5, 20] : [9]) {
      const top = [8, 5, 2][n];
      poly('#7a8947', [[x, 33], [x + 3, top], [x + 6, top], [x + 5, 33]]);
      poly('#4b5629', [[x + 11, 33], [x + 10, top], [x + 13, top], [x + 16, 33]]);
      rect('#a3b262', x + 2, top, 12, 3);
      rect('#a3adbb', x + 7, top + 3, 3, 34 - top);
    }
    poly('#77808f', [[34, 34], [44, 16], [47, 18], [39, 36]]);
    outline();
    for (const x of n ? [5, 20] : [9]) {
      rect('#474f5c', x + 6, 16, 5, 6);
      rect('#ff9a2e', x + 6, 16, 5, 1);
      for (const y of [24, 28]) rect('#26220f', x + 7, y, 3, 1);
      if (n === 2) hazard(g, x + 2, 4, 12, 1);
    }
    for (const [x, y] of [[36, 30], [39, 25], [42, 20]]) rect(TITAN, x, y, 3, 2);
    hazard(g, 3, 38, 42);
    ore(g, [[37, 42], [30, 43], [22, 43]].slice(0, n + 1));
  },
  // Heliumsauger: Trichter mit vielen Schläuchen.
  'collector-ferron'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 24, 40, 20, 6);
    for (const [x, y] of [[6, 38], [14, 42], [31, 42], [39, 38]].slice(0, n ? 4 : 2)) {
      poly('#3a4152', [[24, 24], [27, 26], [x + 4, y], [x, y]]);
      oval('#6f604c', x + 2, y, 4, 3);
    }
    poly('#8595ad', [[6, 6], [42, 6], [30, 26], [18, 26]]);
    poly('#dbe4f0', [[6, 6], [18, 6], [22, 26], [18, 26]]);
    oval('#6f604c', 24, 29, 9 + n, 8);
    oval('#b9a58a', 22, 27, 6 + n, 5);
    outline();
    oval(LINE, 24, 7, 17, 5);
    oval('#9a3f86', 24, 7, 15, 3.6);
    oval(PINK, 24, 7, 10 + n * 2, 2.6);
    if (n) oval('#ffd6f5', 24, 7, 5 + n * 2, 1.4);
    for (const x of [18, 26]) rect('#1b1012', x, 29, 4, 2);
    rect('#ff4040', 22, 26, 4, 2);
    for (const [x, y] of [[6, 38], [14, 42], [31, 42], [39, 38]].slice(0, n ? 4 : 2)) oval(PINK, x + 2, y, 2, 1.4);
    for (const [x, y] of [[1, 20], [41, 22], [2, 29]].slice(0, n + 1)) drone(g, x, y);
    if (n === 2) for (const x of [8, 38]) rect(GOLD, x, 1, 2, 4);
  },
  // Heliumfalle: flache Netze über den Spalten.
  'collector-vanta'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 24, 30, 23, 15);
    poly('#1b1230', [[3, 30], [16, 12], [36, 10], [45, 28], [34, 44], [12, 43]]);
    outline();
    poly('#6a2a5c', [[14, 32], [20, 20], [27, 25], [35, 18], [32, 30], [24, 37]]);
    poly(PINK, [[17, 31], [21, 23], [27, 28], [33, 21], [30, 30], [24, 34]]);
    if (n) poly('#ffd6f5', [[21, 30], [23, 27], [28, 30], [25, 32]]);
    // Das Netz
    for (let i = -20; i < 48; i += [9, 7, 6][n]) {
      for (let y = 12; y < 43; y++) {
        for (const x of [i + y - 12, 48 - i - y + 12]) if (x > 6 + Math.abs(y - 28) * 0.5 && x < 42 - Math.abs(y - 28) * 0.4) rect('#8270bd', x, y, 1, 1);
      }
    }
    for (const [x, y] of [[4, 24], [15, 6], [34, 4], [42, 22], [31, 38], [11, 37]]) {
      poly(LINE, [[x - 1, y + 9], [x + 1, y - 2], [x + 3, y - 2], [x + 5, y + 9]]);
      poly('#4f427a', [[x, y + 8], [x + 1.5, y - 1], [x + 2.5, y - 1], [x + 4, y + 8]]);
      rect(n === 2 ? GOLD : '#b18cff', x + 1, y, 2, n ? 2 : 1);
    }
  },
  // Heliumtank: liegende Tanks mit Verdichter.
  'collector-kael'(g, n) {
    const { rect, oval, outline } = g;
    oval(SHADOW, 24, 41, 22, 5);
    const tanks = [[24], [12, 26], [5, 17, 29]][n];
    for (const y of tanks) {
      rect('#77808f', 6, y, 30, 11);
      oval('#77808f', 7, y + 5.5, 4, 5.5);
      oval('#77808f', 36, y + 5.5, 4, 5.5);
    }
    rect('#7a8947', 36, 22, 10, 18);
    rect('#474f5c', 5, 37, 34, 4);
    outline();
    for (const y of tanks) {
      rect('#a3adbb', 6, y + 1, 30, 2);
      rect('#474f5c', 6, y + 9, 30, 1);
      rect(LINE, 11, y + 4, 20, 4);
      rect(PINK, 12, y + 5, 18, 2);
      rect('#ffd6f5', 12, y + 5, 7 + n * 5, 1);
      for (const x of [9, 32]) rect('#7a8947', x, y, 2, 11);
    }
    rect('#a3b262', 36, 22, 10, 1);
    for (const y of [26, 29, 32]) rect('#26220f', 38, y, 6, 1);
    rect('#ff9a2e', 38, 23, 3, 2);
    hazard(g, 5, 39, 34);
    if (n === 2) hazard(g, 36, 37, 10);
  },
};

/**
 * Vantas Lauerposten: eine schwarze Knospe aus zwei Krallen über einem Riss im Boden, dazwischen ein Auge.
 * Zum Schlag klappt sie auf. Mit jeder Stufe wachsen mehr Dornen, am Ende mit goldenen Spitzen.
 */
function lurker({ rect, oval, poly, outline }, n, open) {
  const both = (color, dark, points) => {
    poly(color, points);
    poly(dark, points.map(([x, y]) => [32 - x, y]));
  };
  oval(SHADOW, 16, 28, 15, 3.5);
  oval('#1d1530', 16, 27, 11, 3);
  // Dornen rundherum
  if (n) both('#4f427a', '#33265a', [[1, 28], [2, 17 - n], [6, 28]]);
  if (n === 2) both('#5f4f94', '#3d3357', [[5, 28], [5, 12], [10, 28]]);
  if (open) {
    both('#6b5aa8', '#4f427a', [[9, 28], [4, 21], [0, 11], [3, 3], [5, 12], [10, 19], [14, 28]]);
    oval('#4b2d7d', 16, 14, 7, 8);
    oval('#8d5fd6', 16, 14, 5.5, 6.5);
  } else {
    both('#6b5aa8', '#4f427a', [[8, 28], [6, 17], [9, 8], [16, 0], [16, 28]]);
    both('#8270bd', '#5f4f94', [[8, 17], [10, 9], [14, 4], [11, 16]]);
  }
  outline();
  if (open) {
    oval(GOLD, 16, 14, 4, 5);
    oval('#fff0a0', 15, 12.5, 1.5, 2);
    rect('#05030a', 15, 10, 2, 9);
    both('#b18cff', '#8270bd', [[1, 11], [3, 4], [4, 12]]);
  } else {
    // Nur ein Spalt, dahinter das Auge
    rect('#05030a', 14, 10, 4, 13);
    rect(GOLD, 15, 13, 2, 6);
    rect('#fff0a0', 15, 14, 1, 2);
    rect('#b18cff', 9, 11, 1, 4);
  }
  for (const [x, w] of [[5, 3], [11, 4], [18, 3], [24, 3]]) rect('#8d5fd6', x, 28, w, 1);
  if (n === 2) for (const x of [4, 26]) rect(GOLD, x, 13, 2, 3);
}

const TOWERS = {
  // Mehr Körbe und Drohnen.
  'tower-ferron'(g, n) {
    const { rect, oval, outline } = g;
    oval(SHADOW, 16, 28, 13, 3);
    for (const x of [7, 14, 22]) rect('#55637d', x, 23, 3, 7);
    oval('#6f604c', 16, 18, 12, 9);
    oval('#b9a58a', 14.5, 16, 9, 6.5);
    oval('#6f604c', 16, 8, 7, 5);
    oval('#b9a58a', 15, 7, 5, 3.5);
    rect('#8595ad', 15, 0, 1, 4);
    const drones = [[1, 2], [25, 1], [26, 10], [0, 11], [1, 23], [26, 22]].slice(0, n + 3);
    outline();
    for (const [x, y] of [[8, 13], [14, 12], [20, 13], [8, 18], [14, 18], [20, 18], [12, 23], [18, 23], [13, 6], [18, 6]]) {
      rect('#1b1012', x, y, 4, 3);
      rect(n === 2 ? '#ffd0a0' : '#ff4040', x + 1, y + 1, 2, 1);
    }
    for (const [x, y] of drones) drone(g, x, y);
    if (n === 2) rect(GOLD, 15, 0, 1, 2);
  },
  'tower-vanta': (g, n) => lurker(g, n, false),
  'tower-vanta-open': (g, n) => lurker(g, n, true),
  // Zwei Rohre, mehr Panzerung, am Ende ein Radar.
  'tower-kael'(g, n) {
    const { rect, oval, poly, outline } = g;
    oval(SHADOW, 16, 28, 16, 3);
    poly('#4b5629', [[1, 28], [4, 12], [28, 12], [31, 28], [29, 31], [3, 31]]);
    poly('#7a8947', [[3, 25], [6, 12], [26, 12], [29, 25]]);
    rect('#a3b262', 6, 12, 20, 1);
    rect('#4b5629', 6, 6, 20, 8);
    rect('#7a8947', 6, 6, 20, 5);
    for (const x of [8, 19]) {
      rect('#55606e', x, 0, 5, 10);
      rect('#a3adbb', x, 0, 2, 10);
      rect('#ff9a2e', x, 0, 5, n === 2 ? 3 : 2);
    }
    if (n === 2) for (const x of [1, 27]) rect('#77808f', x, 13, 4, 13);
    for (const x of [2, 8, 14, 20, 26]) oval('#b39a63', x + 2, 28, 3.4, 2.2);
    outline();
    rect(LINE, 7, 17, 18, 3);
    for (const x of [9, 15, 21]) rect(n === 2 ? '#ffe9a0' : '#ff9a2e', x, 18, 3, 1);
    hazard(g, 6, 22, 20);
    if (n === 2) {
      rect(LINE, 14, 1, 4, 6);
      rect('#a3adbb', 15, 2, 2, 5);
      rect(GOLD, 15, 1, 2, 2);
    }
  },
};

const staged = (arts, from) =>
  Object.entries(arts).flatMap(([kind, draw]) => [0, 1, 2].slice(from).map((n) => [n ? `${kind}@${n}` : kind, (g) => draw(g, n)]));

/** Bilder nach Namen wie in siteArt.js. Die erste Stufe der Türme steht dort, außer bei Vanta. */
export const FACTION_SITES = Object.fromEntries([
  ...staged(STATIONS, 0),
  ...staged(TOWERS, 1),
  ['tower-vanta', (g) => lurker(g, 0, false)],
  ['tower-vanta-open', (g) => lurker(g, 0, true)],
]);
