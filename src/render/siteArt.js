import { decay } from './decay.js';
import { fine } from './fine.js';
import { FACTION_SITES } from './factions/sites.js';
import { BOSS_ART, BOSS_SIZE, LAIR_SIZE } from './bossArt.js';
import { NEST_ART, NEST_SIZE } from './nestArt.js';
import { PROBE_ART } from './probeArt.js';
import { KAEL_PIVOT, KAEL_REACH, kaelBaseCells, kaelHeadCells, ROAD_H, ROAD_W, roadCells } from './roadTowers.js';

// Ziele auf der Karte als im Code gezeichnete Pixelbilder, im Stil der Gebäude: Licht von oben
// links, dunkle Kontur. Zwei Größen: groß (32 × 32, 16 Grafik-Pixel je Kachel wie die Gebäude)
// für nahe Zoomstufen, klein (16 × 16, eigens gezeichnet) für weit herausgezoomt und den Ring.

export const SITE_ART_SIZE = 32;
export const SITE_ICON_SIZE = 16;
/** Fundstellen, Stationen und Nester sind 3 × 3 Kacheln groß. */
const LARGE = { nest: NEST_SIZE, boss: BOSS_SIZE, lair: LAIR_SIZE, titan: 48, helium: 48, titanmine: 48, collector: 48 };
/** Ohne Fraktion und Stufe: titanmine-kael@1 ist eine titanmine. */
const baseKind = (kind) => kind.replace(/(-\w+)?(@\d)?$/, '');
export const artSize = (kind) => (kind.startsWith('tower-') ? ROAD_H : LARGE[baseKind(kind)] ?? SITE_ART_SIZE);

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
};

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
for (const pose of ['walkA', 'walkB', 'sleep', 'l', 'lA', 'lB', 'r', 'rA', 'rB', 'up', 'upA', 'upB']) ICONS[`boss-${pose}`] = ICONS.boss;

/** Straßentürme: tower-kael-open@2. Jeder hat ein zweites Bild für den Kampf (-open). */
const TOWER_SITES = {};
for (const look of ['aurora', 'ferron', 'vanta', 'kael']) {
  for (const open of [false, true]) {
    for (const n of [0, 1, 2]) {
      TOWER_SITES[`tower-${look}${open ? '-open' : ''}${n ? `@${n}` : ''}`] = (g) => {
        roadCells(look, n, open).forEach((color, i) => {
          if (color) g.cells[Math.floor(i / ROAD_W) * ROAD_H + (i % ROAD_W) + (ROAD_H - ROAD_W) / 2] = color;
        });
      };
    }
  }
}

Object.assign(ART, FACTION_SITES, TOWER_SITES, NEST_ART, BOSS_ART);

/** Schon fein gezeichnet (32 Pixel je Kachel), ohne Veredelung. */
const isNative = (kind) => kind in TOWER_SITES || kind in NEST_ART || kind in BOSS_ART;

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
  // Fein Gezeichnetes erst, wenn es nicht viel größer als gewünscht käme (der Boss hat 112 Pixel).
  const big = width >= BIG_FROM && (!isNative(kind) || width * ratio >= artSize(kind) * 0.75);
  const small = big ? artSize(kind) : SITE_ICON_SIZE;
  const damaged = decay(sprite(`${kind}/${small}`, small, () => (big ? sitePixels(kind) : siteIconPixels(kind))), look);
  if (big && isNative(kind)) damaged.fineArt = true;
  const image = big ? fine(damaged) : damaged;
  const size = image.width;
  const step = Math.max(1, Math.round((Math.max(width, min) * ratio) / size)) / ratio;
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, snap(x - (size * step) / 2), snap(y - (size * step) / 2), size * step, size * step);
}

const TURNS = 16;

/**
 * Kaels Straßenturm im Kampf: Der Sockel steht, der Kopf schwenkt zum Ziel. Lage und Raster wie drawSite mit
 * dem ganzen Turm. open: feuert, angle: Richtung (0 = oben, im Uhrzeigersinn), kick: Rückstoß des Kopfs in
 * CSS-Pixeln. Liefert die Mündung, null wenn so weit herausgezoomt ist, dass nur das kleine Bild passt.
 */
export function drawTurning(ctx, n, open, x, y, width, angle, look, kick = 0) {
  const ratio = ctx.getTransform().a || 1;
  if (width < BIG_FROM || width * ratio < ROAD_H * 0.75) return null;
  const turn = ((Math.round((angle / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;
  const real = (turn / TURNS) * 2 * Math.PI;
  const part = (key, cells) => {
    const image = decay(sprite(key, ROAD_H, cells), look);
    image.fineArt = true;
    return image;
  };
  const base = part(`kael-road/base/${n}`, () => {
    const out = Array(ROAD_H * ROAD_H).fill(null);
    kaelBaseCells(n).forEach((color, i) => (out[Math.floor(i / ROAD_W) * ROAD_H + (i % ROAD_W) + (ROAD_H - ROAD_W) / 2] = color));
    return out;
  });
  const head = part(`kael-road/head/${n}/${open}/${turn}`, () => kaelHeadCells(n, open, real));
  const step = Math.max(1, Math.round((width * ratio) / ROAD_H)) / ratio;
  const snap = (v) => Math.round(v * ratio) / ratio;
  const [left, top] = [snap(x - (ROAD_H * step) / 2), snap(y - (ROAD_H * step) / 2)];
  const size = ROAD_H * step;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, left, top, size, size);
  const [px, py] = [left + (KAEL_PIVOT[0] + (ROAD_H - ROAD_W) / 2) * step, top + KAEL_PIVOT[1] * step];
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  ctx.drawImage(head, px - sin * kick - size / 2, py + cos * kick - size / 2, size, size);
  return { x: px + sin * (KAEL_REACH * step - kick), y: py - cos * (KAEL_REACH * step - kick) };
}
