import { decay } from './decay.js';
import { FACTION_SITES } from './factions/sites.js';
import { PROBE_ART } from './probeArt.js';

// Ziele auf der Karte als im Code gezeichnete Pixelbilder, im Stil der Gebäude: Licht von oben
// links, dunkle Kontur. Zwei Größen: groß (32 × 32, 16 Grafik-Pixel je Kachel wie die Gebäude)
// für nahe Zoomstufen, klein (16 × 16, eigens gezeichnet) für weit herausgezoomt und den Ring.

export const SITE_ART_SIZE = 32;
export const SITE_ICON_SIZE = 16;
/** Fundstellen und Stationen sind 3 × 3 Kacheln groß. */
const LARGE = { titan: 48, helium: 48, titanmine: 48, collector: 48 };
/** Ohne Fraktion und Stufe: titanmine-kael@1 ist eine titanmine. */
const baseKind = (kind) => kind.replace(/(-\w+)?(@\d)?$/, '');
export const artSize = (kind) => LARGE[baseKind(kind)] ?? SITE_ART_SIZE;

const LINE = '#0a0e17';
const SHADOW = '#05070d';

/** Pixelraster zum Zeichnen: Zellen sind Farbe oder null. */
export function grid(size) {
  const cells = Array(size * size).fill(null);
  const set = (color, x, y) => {
    if (x >= 0 && y >= 0 && x < size && y < size) cells[y * size + x] = color;
  };
  const rect = (color, x, y, w, h) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(color, x + i, y + j);
  };
  const oval = (color, cx, cy, rx, ry) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) set(color, x, y);
      }
    }
  };
  /** Gefülltes Vieleck, Punkte in Pixelkanten. */
  const poly = (color, points) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[j];
          if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
        }
        if (inside) set(color, x, y);
      }
    }
  };
  /** Dunkle Kontur um alles bisher Gezeichnete. */
  const outline = () => {
    const filled = (x, y) => x >= 0 && y >= 0 && x < size && y < size && cells[y * size + x] && cells[y * size + x] !== SHADOW;
    const edge = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) set(LINE, x, y);
  };
  return { cells, set, rect, oval, poly, outline };
}

const GOLD = '#ffd34d';

function bigMine({ set, rect, oval, poly, outline }, last) {
  oval(SHADOW, 24, 38, 23, 9);
  poly('#55637d', [[2, 30], [46, 30], [46, 42], [2, 42]]);
  rect('#8595ad', 2, 27, 44, 8);
  rect(last ? GOLD : '#c3cfdf', 2, 27, 44, 1);
  for (const x of [3, 19]) {
    poly(last ? '#e8b23a' : '#d9953f', [[x, 28], [x + 6, 4], [x + 10, 4], [x + 16, 28], [x + 12, 28], [x + 8, 10], [x + 4, 28]]);
    rect('#ffd08a', x + 5, 3, 6, 3);
    rect('#8a5a20', x + 4, 20, 8, 2);
    rect(last ? '#4fe3ff' : '#c3cfdf', x + 7, 9, 3, 23);
    if (last) rect('#ffffff', x + 8, 9, 1, 23);
    poly('#8595ad', [[x + 6, 31], [x + 11, 31], [x + 8.5, 37]]);
  }
  rect('#3f4d68', 34, 13, 11, 18);
  rect('#6f86a3', 34, 9, 11, 6);
  if (last) rect(GOLD, 34, 9, 11, 1);
  poly('#7f93b3', [[30, 42], [37, 32], [45, 42]]);
  outline();
  for (const y of [17, 22, 27]) for (const x of [36, 41]) rect('#ffe9a0', x, y, 2, 3);
  for (const x of [11, 27]) rect('#ff5a5a', x, 1, 2, 2);
  for (const x of [5, 10, 15, 20]) rect('#ffe45c', x, 38, 2, 2);
  for (const [x, y] of [[35, 38], [38, 35], [40, 39]]) rect(last ? '#ffffff' : '#cfe0f5', x, y, 3, 2);
  set('#4fe3ff', 39, 11);
}

function bigCollector({ set, rect, oval, poly, outline }, last) {
  oval(SHADOW, 24, 38, 23, 9);
  rect('#55637d', 2, 32, 44, 11);
  rect('#8595ad', 2, 29, 44, 7);
  rect(last ? GOLD : '#c3cfdf', 2, 29, 44, 1);
  rect('#6f86a3', 20, 9, 8, 23);
  poly('#8ba3bd', [[14, 10], [34, 10], [30, 3], [18, 3]]);
  for (const [x, y, r] of [[10, 15, 7], [38, 15, 7], [10, 28, 8], [38, 28, 8]]) {
    oval(last ? GOLD : '#6f86a3', x, y, r, r);
    oval('#8ba3bd', x, y, r - 1, r - 1);
    oval('#c3d4e8', x - 2, y - 2, r / 2, r / 2);
  }
  outline();
  oval('#ff7ad9', 24, 6, last ? 7 : 5, 2.5);
  rect('#ffffff', 22, 5, 4, 1);
  for (const x of [7, 35]) for (const y of [17, 31]) rect(last ? '#ffb3ec' : '#ff7ad9', x, y, 6, 2);
  for (const y of [12, 16, 20, 24]) rect(last ? '#ffffff' : '#ffb3ec', 22, y, 4, 2);
  for (const x of [5, 11, 17, 30, 36, 42]) set('#ffe45c', x, 40);
}

function bigPillar({ set, rect, oval, poly, outline }, last) {
  const w = last ? 4 : 2;
  oval(SHADOW, 16, 28, 9 + w, 3);
  if (last) {
    for (const x of [5, 27]) {
      poly('#eef6ff', [[x - 3, 28], [x - 2, 19], [x + 2, 19], [x + 3, 28]]);
      poly('#4fe3ff', [[x, 9], [x + 3, 13], [x, 17], [x - 3, 13]]);
    }
  }
  poly('#9fb4cc', [[8 - w, 26], [24 + w, 26], [22 + w, 30], [10 - w, 30]]);
  poly('#eef6ff', [[9 - w, 25], [23 + w, 25], [22 + w, 28], [10 - w, 28]]);
  poly('#eef6ff', [[12 - w / 2, 25], [14 - w / 4, 11], [18 + w / 4, 11], [20 + w / 2, 25]]);
  poly('#9fb4cc', [[17, 25], [16.5, 11], [18 + w / 4, 11], [20 + w / 2, 25]]);
  poly('#4fe3ff', [[16, 0], [20 + w / 2, 5], [16, 10], [12 - w / 2, 5]]);
  outline();
  poly('#c8f7ff', [[16, 1], [16, 9], [13 - w / 2, 5]]);
  rect('#4fe3ff', 14, 14, w > 2 ? 4 : 3, 10);
  rect('#e8fbff', 15, 14, 1, 10);
  rect(last ? GOLD : '#4fe3ff', 11, 17, 10, 1);
  rect(last ? GOLD : '#4fe3ff', 10, 22, 12, 1);
  if (last) {
    rect(GOLD, 6, 25, 20, 1);
    rect('#ffffff', 15, 4, 2, 2);
  }
  for (const x of [11, 20]) set('#4fe3ff', x, 27);
}

const ART = {
  ...PROBE_ART,
  // Titan: helle, kantige Metalladern, die aus dunklem Geröll ragen.
  titan({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 24, 34, 21, 11);
    oval('#4a4553', 23, 32, 19, 10);
    oval('#5d5766', 20, 29, 12, 6);
    const spike = (x, y, w, h) => {
      poly('#7f93b3', [[x, y], [x + w / 2, y - h], [x + w, y], [x + w / 2, y + 3]]);
      poly('#cfe0f5', [[x, y], [x + w / 2, y - h], [x + w / 2, y + 3]]);
    };
    spike(8, 29, 10, 17);
    spike(26, 27, 12, 21);
    spike(17, 36, 11, 15);
    spike(33, 37, 8, 10);
    outline();
    for (const [x, y] of [[12, 16], [31, 10], [22, 24], [36, 29]]) {
      rect('#ffffff', x, y, 2, 2);
      set('#ffffff', x + 2, y - 1);
    }
    for (const [x, y] of [[6, 36], [13, 40], [29, 40], [42, 31]]) rect('#8d869a', x, y, 3, 2);
  },

  // Helium-3: aufgerissener Boden mit leuchtenden Gasschloten und Blasen.
  helium({ set, rect, oval, outline }) {
    oval(SHADOW, 24, 34, 21, 11);
    oval('#4b3f5e', 24, 32, 20, 11);
    const vent = (x, y, r) => {
      oval('#6d5a86', x, y, r, r * 0.6);
      oval('#2a1f3d', x, y, r * 0.65, r * 0.38);
      oval('#ff7ad9', x, y, r * 0.4, r * 0.22);
    };
    vent(15, 30, 9);
    vent(32, 27, 8);
    vent(27, 37, 7);
    outline();
    for (const [x, y, r] of [[15, 21, 3.2], [18, 12, 2.2], [32, 18, 3], [29, 9, 1.8], [27, 29, 2], [37, 11, 1.4]]) {
      oval('#c65ab0', x, y, r, r);
      oval('#ffb3ec', x - 0.5, y - 0.5, r * 0.65, r * 0.65);
      set('#ffffff', Math.round(x - 1), Math.round(y - 1));
    }
    for (const [x, y] of [[8, 36], [40, 34], [20, 41]]) rect('#ff7ad9', x, y, 3, 1);
  },

  // Titanmine: Plattform, Bohrturm, Förderband und Erzhaufen.
  titanmine({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 24, 37, 22, 10);
    poly('#55637d', [[3, 30], [45, 30], [45, 41], [3, 41]]);
    rect('#8595ad', 3, 27, 42, 8);
    rect('#c3cfdf', 3, 27, 42, 1);
    poly('#d9953f', [[9, 28], [15, 4], [20, 4], [26, 28], [22, 28], [17.5, 10], [13, 28]]);
    rect('#ffd08a', 14, 3, 7, 3);
    rect('#8a5a20', 13, 20, 9, 2);
    rect('#c3cfdf', 16, 10, 3, 22);
    poly('#8595ad', [[15, 31], [20, 31], [17.5, 37]]);
    rect('#3f4d68', 29, 17, 13, 14);
    rect('#6f86a3', 29, 14, 13, 5);
    rect('#2f3b54', 23, 24, 8, 4);
    poly('#7f93b3', [[31, 40], [37, 33], [44, 40]]);
    outline();
    for (const x of [31, 35, 39]) rect('#ffe9a0', x, 22, 2, 3);
    rect('#ff5a5a', 17, 1, 2, 2);
    for (const x of [5, 9, 13]) rect('#ffe45c', x, 37, 2, 2);
    for (const [x, y] of [[35, 37], [38, 39], [34, 39]]) rect('#cfe0f5', x, y, 2, 2);
  },
  // Ausbau: zweiter Bohrturm und größere Halle, am Ende mit Goldkanten und glühendem Bohrer.
  'titanmine@1': (g) => bigMine(g, false),
  'titanmine@2': (g) => bigMine(g, true),

  // Heliumsammler: zwei Kugeltanks und ein Ansaugturm mit leuchtendem Kopf.
  collector({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 24, 37, 22, 10);
    rect('#55637d', 3, 32, 42, 10);
    rect('#8595ad', 3, 29, 42, 7);
    rect('#c3cfdf', 3, 29, 42, 1);
    rect('#6f86a3', 21, 12, 6, 20);
    poly('#8ba3bd', [[17, 12], [31, 12], [28, 6], [20, 6]]);
    for (const x of [11, 37]) {
      oval('#8ba3bd', x, 24, 9, 9);
      oval('#c3d4e8', x - 2, 21, 5, 5);
      rect('#55637d', x - 6, 31, 2, 5);
      rect('#55637d', x + 4, 31, 2, 5);
    }
    rect('#55637d', 16, 26, 16, 3);
    outline();
    oval('#ff7ad9', 24, 8, 4, 2.5);
    rect('#ffffff', 23, 7, 2, 1);
    for (const x of [8, 34]) rect('#ff7ad9', x, 26, 6, 2);
    for (const y of [15, 19, 23]) rect('#ffb3ec', 23, y, 2, 2);
    for (const x of [6, 12, 34, 40]) set('#ffe45c', x, 39);
  },
  // Ausbau: höherer Ansaugturm und vier Tanks, am Ende mit Goldkanten und leuchtendem Gas.
  'collector@1': (g) => bigCollector(g, false),
  'collector@2': (g) => bigCollector(g, true),

  // Sonde: flacher Flugkörper mit leuchtendem Auge und zwei Positionslichtern.
  probe({ set, rect, oval, poly, outline }) {
    poly('#6f86a3', [[2, 14], [10, 12], [10, 21], [4, 22]]);
    poly('#6f86a3', [[30, 14], [22, 12], [22, 21], [28, 22]]);
    oval('#8ba3bd', 16, 16, 10, 8);
    oval('#c3d4e8', 15, 14, 8, 5);
    rect('#55637d', 9, 19, 14, 2);
    rect('#55637d', 15, 4, 2, 5);
    outline();
    oval(LINE, 16, 16, 5, 4);
    oval('#4fe3ff', 16, 16, 3.5, 2.8);
    rect('#e8fbff', 14, 14, 2, 2);
    for (const x of [3, 27]) rect('#ffe45c', x, 15, 2, 2);
    set('#ff5a5a', 15, 3);
    set('#ff5a5a', 16, 3);
  },

  // Lichtpfeiler: schlanker weißer Obelisk, oben ein schwebender Kristall.
  'tower-aurora'({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 28, 9, 3);
    poly('#9fb4cc', [[8, 26], [24, 26], [22, 30], [10, 30]]);
    poly('#eef6ff', [[9, 25], [23, 25], [22, 28], [10, 28]]);
    poly('#eef6ff', [[12, 25], [14, 11], [18, 11], [20, 25]]);
    poly('#9fb4cc', [[17, 25], [16.5, 11], [18, 11], [20, 25]]);
    poly('#4fe3ff', [[16, 0], [20, 5], [16, 10], [12, 5]]);
    outline();
    poly('#c8f7ff', [[16, 1], [16, 9], [13, 5]]);
    rect('#4fe3ff', 15, 14, 2, 10);
    rect('#e8fbff', 15, 14, 1, 10);
    for (const x of [11, 20]) set('#4fe3ff', x, 27);
  },
  // Ausbau: breiterer Pfeiler mit Lichtringen, am Ende mit zwei Nebenkristallen.
  'tower-aurora@1': (g) => bigPillar(g, false),
  'tower-aurora@2': (g) => bigPillar(g, true),
  // Drohnennest: dunkler Korb mit roten Waben, Drohnen schwirren darum.
  'tower-ferron'({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 28, 11, 3);
    rect('#55637d', 9, 24, 3, 6);
    rect('#55637d', 20, 24, 3, 6);
    oval('#6f604c', 16, 18, 10, 9);
    oval('#b9a58a', 14.5, 16, 7.5, 6.5);
    for (const [x, y] of [[4, 4], [23, 2], [27, 12], [1, 14]]) rect('#b9a58a', x, y, 4, 3);
    outline();
    for (const [x, y] of [[11, 13], [16, 12], [13, 17], [18, 17], [11, 21], [16, 22]]) {
      rect('#1b1012', x, y, 4, 3);
      rect('#ff4040', x + 1, y + 1, 2, 1);
    }
    for (const [x, y] of [[4, 4], [23, 2], [27, 12], [1, 14]]) rect('#ff4040', x + 1, y + 1, 2, 1);
  },
  // Lauerposten: nur eine halb offene Klappe im Boden, darin ein goldenes Auge.
  'tower-vanta'({ set, rect, oval, poly, outline }) {
    poly('#1d1530', [[4, 22], [10, 16], [22, 16], [28, 22], [24, 28], [8, 28]]);
    poly('#2c2148', [[7, 22], [11, 18], [21, 18], [25, 22], [22, 26], [10, 26]]);
    poly('#3d3357', [[9, 15], [23, 15], [21, 11], [11, 11]]);
    outline();
    rect('#05030a', 11, 20, 10, 4);
    rect('#ffd34d', 14, 21, 4, 2);
    rect('#05030a', 16, 21, 1, 2);
    for (const [x, y] of [[8, 22], [23, 22], [12, 12], [19, 12]]) set('#8d5fd6', x, y);
    rect('#8d5fd6', 12, 27, 8, 1);
  },
  // Wachbunker: niedrig, breit, gepanzert, ein dickes Rohr und Sandsäcke.
  'tower-kael'({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 28, 16, 3);
    poly('#4b5629', [[1, 28], [5, 13], [27, 13], [31, 28], [29, 31], [3, 31]]);
    poly('#7a8947', [[3, 25], [7, 13], [25, 13], [29, 25]]);
    rect('#a3b262', 7, 13, 18, 1);
    rect('#4b5629', 9, 6, 14, 8);
    rect('#7a8947', 9, 6, 14, 5);
    rect('#55606e', 13, 0, 6, 10);
    rect('#a3adbb', 13, 0, 2, 10);
    rect('#ff9a2e', 13, 0, 6, 2);
    for (const x of [2, 8, 20, 26]) oval('#b39a63', x + 2, 28, 3.4, 2.2);
    outline();
    rect('#0a0e17', 8, 18, 16, 3);
    rect('#ff9a2e', 10, 19, 3, 1);
    rect('#ff9a2e', 19, 19, 3, 1);
    for (let x = 6; x < 26; x += 4) rect('#ff9a2e', x, 23, 2, 2);
  },

  // Krater in einer Straße: aufgeworfene Platten um ein dunkles Loch mit Glut.
  crater({ set, rect, oval, poly, outline }) {
    oval('#3a3440', 16, 17, 14, 11);
    oval('#5a5260', 15, 15, 12, 8);
    oval('#1b1720', 16, 17, 9, 6.5);
    oval('#0c0a10', 17, 18, 6.5, 4.5);
    poly('#b7c2d4', [[2, 12], [8, 7], [10, 12], [5, 16]]);
    poly('#7f8aa0', [[23, 7], [30, 11], [27, 16], [22, 12]]);
    poly('#b7c2d4', [[6, 25], [13, 24], [11, 29], [7, 29]]);
    poly('#7f8aa0', [[21, 25], [27, 21], [29, 26], [24, 29]]);
    outline();
    for (const [x, y] of [[13, 16], [19, 19], [16, 21], [21, 15]]) rect('#ff7a1a', x, y, 2, 1);
    for (const [x, y] of [[14, 16], [19, 20]]) set('#ffe45c', x, y);
  },

  // Zeichen für beschädigt und wird repariert, für weit weg und den Ring.
  flame({ rect, poly, outline }) {
    poly('#ff5a2a', [[16, 1], [21, 9], [25, 7], [28, 18], [24, 28], [8, 28], [4, 18], [8, 9], [12, 13]]);
    poly('#ffb02e', [[16, 11], [21, 18], [22, 24], [19, 28], [12, 28], [10, 22], [13, 18]]);
    rect('#fff0a0', 14, 22, 4, 6);
    outline();
  },
  wrench({ rect, poly, outline }) {
    poly('#c3cfdf', [[4, 5], [9, 2], [9, 8], [13, 12], [19, 12], [30, 24], [25, 30], [13, 18], [8, 16], [3, 11]]);
    poly('#ffffff', [[13, 12], [16, 12], [28, 24], [26, 25]]);
    rect('#55637d', 24, 24, 3, 3);
    outline();
  },

  // Trümmer einer abgeschossenen Sonde mit Glut und Rauch.
  debris({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 24, 13, 6);
    poly('#6f86a3', [[4, 22], [12, 18], [13, 25], [7, 26]]);
    poly('#8ba3bd', [[15, 17], [24, 20], [21, 27], [14, 24]]);
    poly('#c3d4e8', [[15, 17], [24, 20], [20, 21]]);
    rect('#55637d', 24, 25, 5, 3);
    rect('#55637d', 9, 14, 3, 3);
    outline();
    poly('#ff7a1a', [[13, 22], [15, 16], [17, 20], [19, 18], [19, 24]]);
    rect('#ffe45c', 15, 20, 2, 3);
    for (const [x, y, r] of [[17, 12, 2], [19, 8, 2.5], [22, 4, 2]]) oval('#7b8499', x, y, r, r);
    set('#4fe3ff', 7, 23);
  },

  // Schwarmnest: Chitinhügel mit glühendem Schlund, Stacheln und Eiern.
  nest({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 17, 25, 14, 6);
    // Stacheln hinter dem Hügel
    for (const [a, b, c] of [
      [[5, 18], [2, 6], [10, 14]],
      [[11, 12], [13, 1], [17, 11]],
      [[20, 11], [27, 3], [25, 15]],
      [[25, 18], [31, 12], [27, 23]],
    ]) {
      poly('#7a2f55', [a, b, c]);
      set('#ffc2d0', b[0], b[1]);
    }
    oval('#6d2449', 16, 19, 13, 10);
    oval('#a53a63', 15, 17, 11, 8);
    oval('#d35a7c', 12, 14, 6, 4);
    // Rippen
    for (const [x, y] of [[6, 20], [7, 23], [24, 20], [23, 23], [21, 14], [9, 17]]) rect('#4a1736', x, y, 3, 1);
    outline();
    // Schlund
    oval(LINE, 16, 19, 6, 5);
    oval('#ff4d6d', 16, 20, 4, 3);
    oval('#ffd27a', 16, 21, 2, 1.5);
    for (const x of [12, 15, 18]) rect('#f4e3d0', x, 15, 1, 3);
    for (const x of [13, 17]) rect('#f4e3d0', x, 22, 1, 2);
    // Eier
    for (const [x, y, r] of [[5, 26, 3], [10, 28, 2.5], [26, 26, 3]]) {
      oval(LINE, x, y, r + 1, r + 1.5);
      oval('#c9e86a', x, y, r, r + 0.5);
      set('#f6ffd0', Math.floor(x) - 1, Math.floor(y) - 1);
    }
  },

  // Abgestürzter Frachter: schräger, zerbrochener Rumpf im Krater, Feuer und Kisten.
  wreck({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 23, 15, 8);
    oval('#2a2f3d', 15, 24, 13, 5);
    // Heck mit Flosse
    poly('#6f7f99', [[2, 14], [12, 11], [15, 22], [5, 25]]);
    poly('#c3cfdf', [[2, 14], [12, 11], [12.5, 14], [3, 17]]);
    poly('#8595ad', [[3, 15], [4, 4], [10, 11]]);
    poly('#ff7a59', [[4, 4], [6, 6.5], [4, 9]]);
    // Bug, abgeknickt und eingegraben
    poly('#8595ad', [[16, 12], [25, 15], [31, 24], [24, 27], [15, 21]]);
    poly('#dbe4f0', [[16, 12], [25, 15], [28, 19], [17, 15]]);
    poly('#55637d', [[15, 19], [24, 24], [24, 27], [15, 22]]);
    outline();
    // Cockpit, Fenster, Triebwerk
    poly('#1d6fae', [[23, 17], [27, 20], [27, 22], [23, 20]]);
    set('#8fd0ff', 24, 18);
    for (const x of [6, 9]) rect('#ffe9a0', x, 18 - (x === 9 ? 1 : 0), 2, 2);
    rect(LINE, 2, 19, 3, 5);
    rect('#55637d', 3, 20, 2, 3);
    // Bruchstelle mit Feuer und Rauch
    poly(LINE, [[12, 12], [16, 13], [14, 16], [17, 19], [14, 22], [13, 18]]);
    poly('#ff7a1a', [[12, 19], [13, 12], [15, 16], [16, 13], [17, 19], [15, 21]]);
    poly('#ffe45c', [[13.5, 19.5], [15, 16], [16, 20]]);
    for (const [x, y, r] of [[15, 9, 2], [18, 6, 2.5], [20, 2.5, 2]]) oval('#7b8499', x, y, r, r);
    // Ladung
    for (const [x, y] of [[17, 27], [22, 29], [8, 27]]) {
      rect(LINE, x - 1, y - 1, 5, 4);
      rect('#d9953f', x, y, 3, 2);
      rect('#ffd08a', x, y, 3, 1);
    }
  },

  // Ruinenstadt: zerbrochene Häuserblocks aus Sandstein.
  ruins({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 17, 27, 15, 5);
    // Hinterer Turm mit ausgebrochener Krone
    poly('#a89267', [[11, 26], [11, 6], [13, 8], [15, 3], [17, 7], [19, 5], [21, 9], [21, 26]]);
    rect('#d9c38c', 11, 8, 3, 18);
    // Linkes Haus
    poly('#b9a374', [[2, 29], [2, 15], [5, 13], [7, 17], [10, 16], [12, 19], [12, 29]]);
    rect('#e8d6a3', 2, 15, 2, 14);
    // Rechte Mauer mit Bogen
    poly('#9a855e', [[20, 29], [20, 17], [23, 14], [27, 16], [30, 13], [30, 29]]);
    rect('#c9b27e', 20, 17, 2, 12);
    outline();
    for (const [x, y] of [[13, 10], [17, 10], [13, 15], [17, 15], [17, 20], [4, 19], [8, 19], [4, 24]]) {
      rect('#2b2419', x, y, 2, 3);
      set('#6f6040', x, y + 3);
      set('#6f6040', x + 1, y + 3);
    }
    oval('#2b2419', 25, 23, 3, 3);
    rect('#2b2419', 22, 23, 6, 6);
    set('#ffe9a0', 17, 20);
    // Trümmer
    for (const [x, y, w] of [[9, 27, 5], [15, 29, 4], [27, 29, 4], [13, 25, 3]]) {
      rect(LINE, x - 1, y - 1, w + 2, 4);
      rect('#c9b27e', x, y, w, 2);
      rect('#e8d6a3', x, y, w - 1, 1);
    }
  },

  // Stellung: Sandsackring mit Bunker und Fahne.
  position({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 17, 24, 15, 7);
    oval('#3f5a3c', 16, 21, 14, 9);
    oval('#22301f', 16, 20, 10, 6);
    outline();
    // Sandsäcke rundum, hinten zuerst
    for (const [x, y] of [[9, 13], [15, 12], [21, 13], [4, 17], [26, 17], [3, 22], [27, 22], [6, 26], [24, 26], [12, 28], [18, 28]]) {
      rect(LINE, x - 1, y - 1, 7, 5);
      rect('#8f9a68', x, y, 5, 3);
      rect('#c5cf94', x, y, 4, 1);
    }
    // Bunker
    rect(LINE, 9, 15, 13, 11);
    rect('#5f7a58', 10, 16, 11, 6);
    rect('#8fb37d', 10, 16, 11, 1);
    rect('#40543c', 10, 22, 11, 3);
    rect(LINE, 12, 19, 7, 2);
    set('#ffe9a0', 13, 19);
    // Fahne
    rect(LINE, 19, 2, 3, 15);
    rect('#c3cfdf', 20, 3, 1, 13);
    poly(LINE, [[21, 2], [31, 5.5], [21, 11]]);
    poly('#7ddc6f', [[22, 3.5], [29, 5.5], [22, 9]]);
    set('#d6ffd0', 22, 4);
    set('#d6ffd0', 23, 5);
  },

  boss: (g) => bossPose(g),
  'boss-walkA': (g) => bossPose(g, { left: -3, right: 1 }),
  'boss-walkB': (g) => bossPose(g, { left: 1, right: -3 }),
  'boss-sleep': (g) => bossPose(g, { sleep: true }),

  // Bau des Bosses: Mulde zwischen Felsen, davor abgenagte Knochen.
  lair({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 25, 15, 6);
    poly('#4a4553', [[1, 25], [4, 10], [10, 5], [13, 12], [12, 25]]);
    poly('#5d5768', [[4, 14], [8, 6], [11, 9], [8, 20]]);
    poly('#4a4553', [[31, 25], [29, 9], [22, 4], [19, 12], [20, 25]]);
    poly('#5d5768', [[21, 8], [25, 6], [27, 13], [23, 18]]);
    poly('#3a3644', [[8, 12], [16, 6], [25, 12], [25, 24], [7, 24]]);
    outline();
    oval(LINE, 16, 19, 8, 7);
    oval('#2a0f18', 16, 20, 6, 5);
    // Kratzspuren
    for (const x of [4, 6, 27]) rect('#2c2935', x, 15, 1, 5);
    // Knochen
    for (const [x, y] of [[4, 27], [21, 28]]) {
      rect('#f4e3d0', x, y, 6, 1);
      for (const dx of [0, 5]) rect('#f4e3d0', x + dx, y - 1, 1, 3);
    }
    oval('#e8ddc8', 14, 28, 2.5, 2);
    set(LINE, 13, 27);
    set(LINE, 15, 27);
  },
};

/** Der Boss: gepanzertes Wesen mit Hörnern, Augen und Klauen. left, right: so weit ist die Pranke gehoben. */
function bossPose({ set, rect, oval, poly, outline }, { left = 0, right = 0, sleep = false } = {}) {
  const low = sleep ? 3 : 0;
  oval(SHADOW, 16, 27, 15, 5);
  // Hörner
  poly('#e8ddc8', [[8, 11 + low], [2, 1 + low], [5, 1 + low], [13, 8 + low]]);
  poly('#e8ddc8', [[24, 11 + low], [30, 1 + low], [27, 1 + low], [19, 8 + low]]);
  // Klauenarme
  poly('#6d1f2c', [[8, 14], [1, 19 + left], [2, 28 + left], [7, 25 + left], [7, 21 + left], [11, 19]]);
  poly('#6d1f2c', [[24, 14], [31, 19 + right], [30, 28 + right], [25, 25 + right], [25, 21 + right], [21, 19]]);
  oval('#8e2433', 16, 19 + low / 3, 11, 10 - low / 3);
  oval('#c22f3f', 15, 15 + low, 9, 7);
  oval('#ff5a5a', 12, 11 + low, 4, 2.5);
  outline();
  // Panzerplatten
  for (const y of [23, 26]) rect('#4d101c', 10, y, 12, 1);
  // Augen und Maul
  for (const x of [10, 18]) {
    if (sleep) {
      rect(LINE, x - 1, 18, 6, 1);
      continue;
    }
    poly(LINE, [[x - 1, 13], [x + 5, 13], [x + 4, 18], [x, 18]]);
    rect('#ffe45c', x, 14, 4, 2);
    rect('#ff7a1a', x + 1, 16, 2, 1);
  }
  rect(LINE, 11, 20 + low, 10, sleep ? 2 : 4);
  for (const x of [12, 15, 18]) rect('#f4e3d0', x, 20 + low, 2, sleep ? 1 : 2);
  // Klauenspitzen
  for (const x of [1, 4]) rect('#f4e3d0', x, 27 + left, 2, 3);
  for (const x of [26, 29]) rect('#f4e3d0', x, 27 + right, 2, 3);
}

// Kleine Fassung, Zeichen für Zeichen. "." ist frei, "k" die Kontur.
const ICONS = {
  titan: {
    colors: { l: '#cfe0f5', m: '#7f93b3', d: '#4a4553' },
    rows: [
      '................',
      '..........k.....',
      '.........klk....',
      '.....k...klmk...',
      '....klk.klmmk...',
      '....klmkklmmk...',
      '...klmmkklmmk...',
      '...klmmkklmmkk..',
      '..kklmmkklmmklk.',
      '.kdklmmkklmmklmk',
      '.kddklkkklkklmmk',
      'kddddkklmkddklkk',
      'kdddddklmmkdddk.',
      '.kkddddkkddddk..',
      '...kkkkkkkkkk...',
      '................',
    ],
  },
  helium: {
    colors: { p: '#ff7ad9', l: '#ffb3ec', d: '#4b3f5e', m: '#6d5a86' },
    rows: [
      '................',
      '....kk..........',
      '...klpk....kk...',
      '...kppk...klpk..',
      '....kk....kppk..',
      '..........kkk...',
      '.....kk.........',
      '....klpk........',
      '....kkkk..kkk...',
      '..kkmmmkkkmmmkk.',
      '.kmpppmdmmpppmmk',
      'kdmmmmddddmmmmdk',
      'kddddmpppmdddddk',
      '.kkddddmmddddkk.',
      '...kkkkkkkkkk...',
      '................',
    ],
  },
  titanmine: {
    colors: { o: '#d9953f', y: '#ffd08a', s: '#8595ad', d: '#3f4d68', w: '#ffe9a0', l: '#cfe0f5' },
    rows: [
      '.....kkk........',
      '....kyyyk.......',
      '....kokok.......',
      '....kokok.......',
      '...koksokkkkkk..',
      '...koksokkssssk.',
      '...kooooookdwdk.',
      '..koksksokkdddk.',
      '..kokksskokdwdk.',
      '.kokkkskkkokdddk',
      'kssssssssssssssk',
      'kssssssssssklksk',
      'kddddddddddklldk',
      'kddddddddddddddk',
      '.kkkkkkkkkkkkkk.',
      '................',
    ],
  },
  collector: {
    colors: { s: '#8ba3bd', l: '#c3d4e8', d: '#55637d', p: '#ff7ad9', g: '#8595ad' },
    rows: [
      '................',
      '......kkkk......',
      '.....kppppk.....',
      '......kssk......',
      '..kkk.kpsk.kkk..',
      '.klssk.ss.klssk.',
      'klssssksskllsssk',
      'kssssskpskssssdk',
      'ksppssksskspppsk',
      '.ksssk.ss.kssdk.',
      '.gkkkgkkkkgkkkg.',
      'kggggggggggggggk',
      'kddddddddddddddk',
      '.kkkkkkkkkkkkkk.',
      '................',
      '................',
    ],
  },
  probe: {
    colors: { l: '#c3d4e8', m: '#8ba3bd', d: '#6f86a3', c: '#4fe3ff', y: '#ffe45c', r: '#ff5a5a' },
    rows: [
      '................',
      '.......rr.......',
      '.......kk.......',
      '.....kkkkkk.....',
      '....kllllllk....',
      '.kkkllllllllkkk.',
      'kdddllkkkklldddk',
      'kyddmkccccmkddyk',
      'kdddmkccccmkdddk',
      'kdddmmkkkkmmdddk',
      '.kkkmmmmmmmmkkk.',
      '....kddddddk....',
      '.....kkkkkk.....',
      '................',
      '................',
      '................',
    ],
  },
  debris: {
    colors: { l: '#c3d4e8', m: '#8ba3bd', d: '#55637d', o: '#ff7a1a', y: '#ffe45c', s: '#7b8499' },
    rows: [
      '...........ss...',
      '..........ssss..',
      '.........ss.....',
      '.....kk.ss......',
      '....kddk........',
      '.....kko.kkk....',
      '....kkoookllk...',
      '...kmmoyokmlk...',
      '..kmmkyyokmmmk..',
      '.kmmkkkkkkkmmk..',
      'kddk.......kkkkk',
      '.kk.........kddk',
      '.............kk.',
      '................',
      '................',
      '................',
    ],
  },
  'tower-aurora': {
    colors: { w: '#eef6ff', b: '#9fb4cc', c: '#4fe3ff' },
    rows: [
      '.......kk.......',
      '......kcck......',
      '.....kcwcck.....',
      '.....kccwck.....',
      '......kcck......',
      '......kkkk......',
      '......kwbk......',
      '......kcbk......',
      '......kcbk......',
      '......kcbk......',
      '.....kwcbbk.....',
      '.....kwcbbk.....',
      '....kkkkkkkk....',
      '....kwwwwbbk....',
      '....kkkkkkkk....',
      '................',
    ],
  },
  'tower-ferron': {
    colors: { a: '#b9a58a', b: '#6f604c', r: '#ff4040' },
    rows: [
      '.kkk.......kkk..',
      '.krk.......krk..',
      '.kkk..kkk..kkk..',
      '....kkaaakk.....',
      '...kaaaaabbk....',
      '..kakkakkabbk...',
      '..kakrakrabbkkk.',
      '..kaaaaaaabbkrk.',
      '..kaakkakkabkkk.',
      '..kaakrakrabk...',
      '...kaaaaabbk....',
      '....kkkkkkk.....',
      '....kbk.kbk.....',
      '....kbk.kbk.....',
      '....kkk.kkk.....',
      '................',
    ],
  },
  'tower-vanta': {
    colors: { a: '#3d3357', b: '#2c2148', v: '#8d5fd6', g: '#ffd34d' },
    rows: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '....kkkkkkkk....',
      '....kaaaaaak....',
      '...kkkkkkkkkk...',
      '..kbvbbbbbbvbk..',
      '..kbbkkkkkkbbk..',
      '..kbbkgggkkbbk..',
      '..kbbkkkkkkbbk..',
      '...kbbvvvvbbk...',
      '....kkkkkkkk....',
      '................',
      '................',
    ],
  },
  'tower-kael': {
    colors: { a: '#7a8947', b: '#4b5629', o: '#ff9a2e', g: '#a3adbb', s: '#b39a63' },
    rows: [
      '................',
      '......kkkk......',
      '......kook......',
      '......kggk......',
      '......kggk......',
      '....kkkggkkk....',
      '....kaaaaabk....',
      '..kkkkkkkkkkkk..',
      '..kaaaaaaaaabk..',
      '.kakkkkkkkkkabk.',
      '.kakokkkkkokabk.',
      '.kaaaaaaaaaaabk.',
      'kaoaaoaaoaaoabbk',
      'kssksskssksskssk',
      '.kkkkkkkkkkkkkk.',
      '................',
    ],
  },
  crater: {
    colors: { l: '#b7c2d4', m: '#7f8aa0', s: '#5a5260', d: '#1b1720', o: '#ff7a1a', y: '#ffe45c' },
    rows: [
      '................',
      '..kkk......kkk..',
      '.kllkkkkkkkkmmk.',
      '.klkssssssssksk.',
      '..ksssssssssssk.',
      '.ksssddddddsssk.',
      '.kssdddoddddssk.',
      '.kssddddddddssk.',
      '.kssdddddyodssk.',
      '.kssdoddddddssk.',
      '.ksssddddddsssk.',
      '..kssssssssssk..',
      '.klkksssssskkmk.',
      '.kllkkkkkkkkmmk.',
      '..kkk......kkk..',
      '................',
    ],
  },
  flame: {
    colors: { r: '#ff5a2a', o: '#ffb02e', y: '#fff0a0' },
    rows: [
      '.......kk.......',
      '......krrk......',
      '......krrk......',
      '.....krrrrk.k...',
      '..kk.krrrrkkrk..',
      '..krkrrrrrrrrk..',
      '..krrrrorrrrrk..',
      '.krrrroorrrrrrk.',
      '.krrrrooorrrrrk.',
      '.krrroooooorrrk.',
      '.krrrooyyoorrrk.',
      '.krrrooyyooorrk.',
      '..krroyyyyorrk..',
      '..kkroyyyyorkk..',
      '....kkkkkkkk....',
      '................',
    ],
  },
  bolt: {
    colors: { y: '#ffe45c', w: '#ffffff' },
    rows: [
      '................',
      '........kkkk....',
      '.......kwyyk....',
      '......kwyyk.....',
      '.....kwyyk......',
      '....kwyyk.......',
      '...kwyyykkkk....',
      '...kyyyyyyyk....',
      '...kkkkyyyk.....',
      '......kyyk......',
      '.....kyyk.......',
      '....kyyk........',
      '....kyk.........',
      '....kk..........',
      '................',
      '................',
    ],
  },
  wrench: {
    colors: { l: '#ffffff', m: '#c3cfdf', d: '#55637d' },
    rows: [
      '................',
      '...kkk..........',
      '..kmmk..........',
      '.kkkmmk.........',
      '.kmkmmk.........',
      '.kmmmmmk........',
      '.kkmmmllk.......',
      '...kkmmllk......',
      '.....kmmllk.....',
      '......kmmllk....',
      '.......kmmllk...',
      '........kmmmmk..',
      '.........kmddmk.',
      '..........kmmmk.',
      '...........kkk..',
      '................',
    ],
  },
  nest: {
    colors: { s: '#a53a63', h: '#e0668a', d: '#6d2449', g: '#ffd27a', r: '#ff4d6d', e: '#c9e86a', w: '#ffc2d0' },
    rows: [
      '................',
      '.......kk.......',
      '..kk...kwk...kk.',
      '..kwk.kssk..kwk.',
      '...kskksskkksk..',
      '...khhsssssssk..',
      '..khhsskkkksssk.',
      '.khhsskrrrrkssk.',
      '.khsskrrggrrksdk',
      'kssskrggggggrsdk',
      'ksssskrrggrrkddk',
      '.kkksskkkkkkddk.',
      'keeekdddddddkeek',
      'keeekkkkkkkkkeek',
      '.kkk.........kk.',
      '................',
    ],
  },
  wreck: {
    colors: { w: '#dbe4f0', m: '#8595ad', d: '#55637d', o: '#ff7a1a', y: '#ffe45c', b: '#55a8ff', s: '#7b8499', r: '#ff7a59' },
    rows: [
      '................',
      '...........ss...',
      '..kk......sss...',
      '.krrk....ss.....',
      '.krmk..kkokk....',
      '.kmmkkkwkookkk..',
      'kwwwwwkkoyokwwk.',
      'kmmmmmkooyokmbbk',
      'kdmmmmmkookmmbbk',
      '.kdddddkkkmmmmmk',
      '..kkkkkk..kddmmk',
      '.....kyyk..kkddk',
      '.....kyyk....kk.',
      '......kk........',
      '................',
      '................',
    ],
  },
  ruins: {
    colors: { l: '#e8d6a3', m: '#c9b27e', d: '#9a855e', x: '#2b2419' },
    rows: [
      '................',
      '.......k........',
      '......klk..k....',
      '......klmkkmk...',
      '......klmmmmk...',
      '..k...klxmxmk...',
      '.klk..klxmxmk.k.',
      '.klmkkklmmmmkkdk',
      '.klmmmklxmxmkddk',
      '.klxmxklxmxmkddk',
      '.klxmxklmmmmkxxk',
      '.klmmmklmxxmkxxk',
      '.klxmxkklxxkkxxk',
      'kmmkkkmmkkkmmkkk',
      '.kk...kk...kk...',
      '................',
    ],
  },
  position: {
    colors: { g: '#7ddc6f', l: '#d6ffd0', p: '#c3cfdf', s: '#c5cf94', m: '#8f9a68', b: '#5f7a58', t: '#8fb37d' },
    rows: [
      '........kkk.....',
      '........kpklk...',
      '........kpkggkk.',
      '........kpkggggk',
      '........kpkgkkk.',
      '........kpkk....',
      '....kkkkkpkkk...',
      '...kttttttttk...',
      '...kbbkkkkbbk...',
      '.kkkbbbbbbbbkkk.',
      'kssskbbbbbbksssk',
      'kmmmkkkkkkkkmmmk',
      '.kkksssksssskkk.',
      '...kmmmkmmmmk...',
      '....kkk.kkkk....',
      '................',
    ],
  },
  boss: {
    colors: { h: '#e8ddc8', r: '#c22f3f', l: '#ff5a5a', d: '#8e2433', y: '#ffe45c', w: '#f4e3d0' },
    rows: [
      '.kk..........kk.',
      'khhk........khhk',
      '.khhk.kkkk.khhk.',
      '..khhkllrrkhhk..',
      '...khllrrrrhk...',
      '...kllrrrrrrk...',
      '..kkrkkrrkkrkk..',
      '.kdkrkyrrykrkdk.',
      'kddkrrkrrkrrkddk',
      'kdkkrrrrrrrrkkdk',
      'kdk.krwkkwrk.kdk',
      'kwk.kdkkkkdk.kwk',
      '.k..kdwddwdk..k.',
      '.....kddddk.....',
      '......kkkk......',
      '................',
    ],
  },
};

/** Ausgebaute kleine Fassung: andere Farben und einzelne neue Zeilen. */
const grown = (kind, colors, rows = {}) => ({
  colors: { ...ICONS[kind].colors, ...colors },
  rows: ICONS[kind].rows.map((row, y) => rows[y] ?? row),
});
const TWIN = {
  0: '.....kkk.kkk....',
  1: '....kyyykyyyk...',
  2: '....kokokokok...',
  3: '....kokokokok...',
  4: '...koksokoksokk.',
  5: '...koksokoksoksk',
};
ICONS['titanmine@1'] = grown('titanmine', {}, TWIN);
ICONS['titanmine@2'] = grown('titanmine', { o: '#ffd34d', y: '#ffffff', s: '#4fe3ff' }, TWIN);
const TANKS = {
  1: '....kkkkkkkk....',
  2: '.kkkkppppppkkkk.',
  3: 'klsskkksskkklssk',
  4: 'kssskkkpskkksssk',
};
ICONS['collector@1'] = grown('collector', {}, TANKS);
ICONS['collector@2'] = grown('collector', { g: '#ffd34d', p: '#ffb3ec' }, TANKS);
ICONS['tower-aurora@1'] = grown('tower-aurora', {}, {
  6: '.....kwwbbk.....',
  7: '.....kcccck.....',
  8: '.....kwcbbk.....',
  9: '.....kwcbbk.....',
  10: '....kwwcbbbk....',
  11: '....kcccccck....',
});
ICONS['tower-aurora@2'] = grown('tower-aurora', { g: '#ffd34d' }, {
  4: '..k...kcck...k..',
  5: '.kck..kkkk..kck.',
  6: 'kcwckkwwbbkkcwck',
  7: '.kck.kggggk.kck.',
  8: '..k..kwcbbk..k..',
  9: '.kwk.kwcbbk.kwk.',
  10: '.kwkkwwcbbbkkwk.',
  11: '.kwkkggggggkkwk.',
  12: 'kkkkkkkkkkkkkkkk',
  13: 'kwwwwwwwwbbbbbbk',
  14: 'kkkkkkkkkkkkkkkk',
});

for (const pose of ['walkA', 'walkB', 'sleep']) ICONS[`boss-${pose}`] = ICONS.boss;

Object.assign(ART, FACTION_SITES);

/** Name des Bildes für eine Ausbaustufe (stage ab 0). Ohne eigenes Bild bleibt es beim ersten. */
export const stagedKind = (kind, stage) => (stage && ART[`${kind}@${stage}`] ? `${kind}@${stage}` : kind);

/** Zellen eines großen Bildes (Farbe oder null), null ohne Bild. */
export function sitePixels(kind) {
  if (!ART[kind]) return null;
  const g = grid(artSize(kind));
  ART[kind](g);
  return g.cells;
}

/** Verkleinert ein großes Bild auf die kleine Fassung: je Block die häufigste Farbe, Kontur zählt weniger. */
function shrink(cells, size) {
  const step = size / SITE_ICON_SIZE;
  return Array.from({ length: SITE_ICON_SIZE * SITE_ICON_SIZE }, (_, i) => {
    const [x, y] = [(i % SITE_ICON_SIZE) * step, Math.floor(i / SITE_ICON_SIZE) * step];
    const votes = new Map();
    for (let j = 0; j < step * step; j++) {
      const color = cells[(y + Math.floor(j / step)) * size + x + (j % step)];
      votes.set(color, (votes.get(color) ?? 0) + (color === LINE || color === SHADOW || color === null ? 1 : 1.6));
    }
    const [best] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a));
    return best === SHADOW ? null : best;
  });
}

/** Zellen der kleinen Fassung. Ohne eigene Zeichnung aus der großen verkleinert. */
export function siteIconPixels(kind) {
  const icon = ICONS[kind];
  if (!icon) return ART[kind] ? shrink(sitePixels(kind), artSize(kind)) : null;
  return icon.rows.flatMap((row) => [...row].map((c) => (c === '.' ? null : c === 'k' ? LINE : icon.colors[c])));
}

const cache = new Map();

function sprite(key, size, cells) {
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    cells().forEach((color, i) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(i % size, Math.floor(i / size), 1, 1);
    });
    cache.set(key, canvas);
  }
  return cache.get(key);
}

/** Unter dieser Breite (CSS-Pixel) wird die kleine Fassung genommen. */
const BIG_FROM = 32;
/** Kleinste Breite der kleinen Fassung. */
const ICON_MIN = 24;

/**
 * Bild eines Ziels mit Mitte (x, y). width: Wunschbreite in CSS-Pixeln. Ein Grafik-Pixel ist immer
 * eine ganze Zahl Gerätepixel, damit nichts verwaschen oder ungleich breit wird. look: { stage, dim,
 * seed } für Schaden und Unterversorgung (decay.js).
 */
export function drawSite(ctx, kind, x, y, width, min = ICON_MIN, look = undefined) {
  const ratio = ctx.getTransform().a || 1;
  const big = width >= BIG_FROM;
  const size = big ? artSize(kind) : SITE_ICON_SIZE;
  const step = Math.max(1, Math.round((Math.max(width, min) * ratio) / size)) / ratio;
  const image = decay(sprite(`${kind}/${size}`, size, () => (big ? sitePixels(kind) : siteIconPixels(kind))), look);
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, snap(x - (size * step) / 2), snap(y - (size * step) / 2), size * step, size * step);
}
