// Pixelbilder der Sonden je Art (PROBES in factions.js), 32 × 32, und ihrer Absturzstellen. siteArt.js zeichnet sie.

const LINE = '#0a0e17';
const SHADOW = '#05070d';

/** Bilder je Art: im Flug, im Stand, abgestürzt, und die Farbe für weit weg. */
export const PROBE_LOOKS = {
  scout: { fly: 'probe', stand: 'probe', wreck: 'debris', color: '#e8fbff' },
  light: { fly: 'probe-light', stand: 'probe-light', wreck: 'wreck-light', color: '#ffffff' },
  pair: { fly: 'probe-pair', stand: 'probe-pair', wreck: 'wreck-pair', color: '#ff5a5a' },
  shadow: { fly: 'probe-shadow', stand: 'probe-shadow', wreck: 'wreck-shadow', color: '#b18cff' },
  drop: { fly: 'probe-drop', stand: 'probe-bunker', wreck: 'wreck-drop', color: '#ff9a3d' },
};

export const PROBE_ART = {
  // Weiße Kugel mit Ring.
  'probe-light'({ set, rect, oval, poly, outline }) {
    poly('#ffd34d', [[1, 19], [31, 10], [31, 13], [1, 22]]);
    oval('#9fb4cc', 16, 16, 9, 9);
    oval('#eef6ff', 15, 15, 8, 8);
    outline();
    poly('#ffd34d', [[2, 20], [30, 11], [30, 13], [2, 22]]);
    rect('#fff2b8', 13, 16, 6, 1);
    oval(LINE, 16, 12, 4, 3);
    oval('#4fe3ff', 16, 12, 3, 2);
    rect('#ffffff', 11, 9, 3, 2);
    set('#ffffff', 15, 11);
  },
  // Eine der beiden Drohnen: Sechseck mit rotem Auge und Flügelstummeln.
  'probe-pair'({ set, rect, oval, poly, outline }) {
    for (const x of [3, 24]) {
      rect('#6f604c', x, 13, 5, 3);
      rect('#b9a58a', x - 1, 11, 7, 2);
    }
    poly('#6f604c', [[16, 5], [25, 11], [25, 21], [16, 27], [7, 21], [7, 11]]);
    poly('#b9a58a', [[16, 7], [23, 12], [23, 18], [16, 22], [9, 18], [9, 12]]);
    outline();
    oval(LINE, 16, 15, 5, 4);
    oval('#ff5a5a', 16, 15, 3.5, 2.8);
    rect('#ffd0c8', 14, 13, 2, 2);
    for (const x of [11, 20]) rect('#ffb454', x, 22, 2, 1);
    set('#ffb454', 16, 25);
  },
  // Flacher schwarzer Keil mit goldenem Auge.
  'probe-shadow'({ set, rect, oval, poly, outline }) {
    poly('#3a2a5c', [[16, 6], [31, 23], [22, 21], [16, 25], [10, 21], [1, 23]]);
    poly('#1b1530', [[16, 9], [26, 20], [21, 19], [16, 22], [11, 19], [6, 20]]);
    outline();
    for (const [x, y] of [[4, 21], [7, 18], [10, 14], [13, 10]]) {
      set('#b18cff', x, y);
      set('#b18cff', 31 - x, y);
    }
    oval(LINE, 16, 17, 4, 2.5);
    oval('#ffd34d', 16, 17, 3, 1.6);
    rect(LINE, 15, 16, 2, 2);
  },
  // Kapsel am Bremsschirm.
  'probe-drop'({ rect, oval, poly, outline }) {
    oval('#7d8a4e', 16, 9, 13, 8);
    for (const x of [7, 14, 21]) rect('#ff9a3d', x, 3, 4, 7);
    oval('#a3b06a', 12, 5, 4, 2);
    rect(SHADOW, 0, 11, 32, 6);
    outline();
    rect(SHADOW, 0, 11, 32, 6);
    for (const [a, b] of [[4, 12], [12, 14], [20, 18], [28, 20]]) poly('#c3cfdf', [[a - 0.6, 10], [a + 0.6, 10], [b + 0.6, 18], [b - 0.6, 18]]);
    rect(LINE, 10, 17, 12, 14);
    rect('#5c6838', 11, 18, 10, 12);
    rect('#7d8a4e', 11, 18, 4, 12);
    rect('#ff9a3d', 11, 22, 10, 2);
    rect('#4fe3ff', 14, 26, 4, 2);
  },
  // Nach dem Aufschlag: halb eingegrabener Bunker mit Antenne.
  'probe-bunker'({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 25, 15, 5);
    oval('#6b5a44', 16, 25, 14, 4);
    rect('#c3cfdf', 21, 3, 1, 12);
    rect('#c3cfdf', 18, 5, 7, 1);
    poly('#5c6838', [[3, 25], [7, 14], [25, 14], [29, 25]]);
    poly('#7d8a4e', [[5, 23], [8, 14], [20, 14], [21, 23]]);
    rect('#a3b06a', 8, 13, 16, 2);
    outline();
    rect(LINE, 8, 17, 16, 4);
    rect('#ffb454', 10, 18, 4, 2);
    rect('#ffb454', 18, 18, 4, 2);
    rect('#ff9a3d', 5, 24, 22, 1);
    set('#ff5a5a', 21, 2);
  },
  // Lichtsplitter.
  'wreck-light'({ set, poly, oval, outline }) {
    oval(SHADOW, 16, 22, 12, 5);
    for (const [x, y, s] of [[7, 21, 4], [15, 16, 5], [23, 22, 4], [18, 25, 3], [11, 26, 2]]) poly('#eef6ff', [[x, y - s], [x + s / 1.6, y], [x, y + s], [x - s / 1.6, y]]);
    outline();
    for (const [x, y] of [[7, 20], [15, 14], [15, 17], [23, 21], [18, 24]]) set('#4fe3ff', x, y);
    for (const [x, y] of [[4, 12], [27, 13], [12, 8], [21, 9]]) set('#ffd34d', x, y);
  },
  // Zerbeulte Drohne mit Funken.
  'wreck-pair'({ set, rect, oval, poly, outline }) {
    oval(SHADOW, 16, 24, 11, 5);
    poly('#6f604c', [[9, 19], [17, 14], [23, 18], [22, 26], [13, 27]]);
    poly('#b9a58a', [[10, 19], [17, 15], [20, 18], [14, 23]]);
    rect('#6f604c', 3, 24, 5, 3);
    outline();
    oval(LINE, 17, 20, 3, 2.5);
    set('#8e2433', 17, 20);
    for (const [x, y] of [[24, 12], [21, 9], [26, 17], [11, 11], [8, 15]]) set('#ffe45c', x, y);
    for (const [x, y] of [[23, 13], [12, 12]]) set('#ff7a1a', x, y);
  },
  // Zusammengeklappt im Rauch.
  'wreck-shadow'({ oval, poly, outline }) {
    oval(SHADOW, 16, 24, 11, 4);
    poly('#3a2a5c', [[14, 14], [19, 14], [21, 26], [12, 26]]);
    poly('#1b1530', [[15, 16], [17, 16], [18, 25], [14, 25]]);
    outline();
    for (const [x, y, r] of [[9, 20, 3], [23, 19, 3.5], [19, 11, 3], [12, 9, 2.5], [17, 5, 2]]) oval('#6d5a94', x, y, r, r);
  },
  // Ausgebrannt in einem kleinen Krater.
  'wreck-drop'({ rect, oval, poly, outline }) {
    oval('#6b5a44', 16, 22, 14, 7);
    oval('#2b2219', 16, 22, 10, 5);
    poly('#4a4438', [[10, 23], [12, 14], [18, 13], [21, 23]]);
    outline();
    rect('#ff9a3d', 12, 18, 7, 1);
    poly('#ff7a1a', [[12, 14], [14, 8], [16, 11], [18, 7], [19, 14]]);
    rect('#ffe45c', 15, 11, 2, 3);
  },
};
