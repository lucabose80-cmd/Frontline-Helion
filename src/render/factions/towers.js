// Straßentürme von Aurora, Ferron und Kael (32 × 32), je drei Ausbaustufen n, ruhig und im Kampf (open).
// Vantas Lauerposten steht in sites.js. Licht von oben links, nach outline() kommt nur noch Leuchtendes.

const LINE = '#0a0e17';
const SHADOW = '#05070d';
const WHITE = '#ffffff';
const GOLD = '#ffd34d';

/** Zeichnet links und gespiegelt rechts, rechts im Schatten. */
const mirror = ({ poly }) => (light, dark, points) => {
  poly(light, points);
  poly(dark, points.map(([x, y]) => [32 - x, y]));
};

const pair = ({ rect }) => (color, x, y, w, h) => {
  rect(color, x, y, w, h);
  rect(color, 32 - x - w, y, w, h);
};

/** Lichtpfeiler: ein geschlossener Obelisk. Im Kampf teilt er sich, und der Kristall steigt in einen Lichtring auf. */
function pillar(g, n, open) {
  const { rect, oval, poly, outline } = g;
  const [both, twice] = [mirror(g), pair(g)];
  oval(SHADOW, 16, 29, 14, 2.8);
  // Sockel in zwei Stufen
  poly('#6f86a3', [[5, 27], [27, 27], [25, 31], [7, 31]]);
  poly('#c3d4e8', [[7, 25], [25, 25], [27, 28], [5, 28]]);
  // Schwertflügel an den Seiten
  if (n) both('#dce9f7', '#8ba3bd', open ? [[4, 27], [0, 12], [3, 14], [8, 27]] : [[4, 27], [4, 14], [6, 10], [8, 27]]);
  if (open) {
    both('#eef6ff', '#9fb4cc', [[8, 26], [5, 11], [7, 4], [10, 13], [13, 26]]);
    poly('#4fe3ff', [[16, 0], [21, 8], [16, 17], [11, 8]]);
    rect('#2a9fc4', 14, 19, 4, 7);
  } else {
    both('#eef6ff', '#9fb4cc', [[10, 26], [11, 9], [16, 0], [16, 26]]);
    both('#ffffff', '#b7c9de', [[12, 12], [16, 3], [16, 8], [13, 14]]);
  }
  outline();
  if (open) {
    poly('#a5f1ff', [[16, 1], [16, 16], [12, 8]]);
    poly(WHITE, [[16, 3], [18, 8], [16, 13], [14, 8]]);
    rect('#4fe3ff', 14, 18, 4, 8);
    rect(WHITE, 15, 17, 2, 9);
    twice('#4fe3ff', 9, 14, 1, 10);
    // Lichtring um den Kristall, hinten verdeckt
    for (const [x, y, w] of [[7, 10, 3], [9, 12, 3], [12, 13, 8], [20, 12, 3], [22, 10, 3]]) rect('#c8f7ff', x, y, w, 1);
  } else {
    rect('#2a9fc4', 15, 10, 2, 15);
    rect('#4fe3ff', 15, 10, 1, 15);
    poly('#4fe3ff', [[16, 9], [18, 13], [16, 17], [14, 13]]);
    rect(WHITE, 15, 11, 1, 3);
    twice('#8ba3bd', 11, 19, 3, 1);
  }
  rect('#4fe3ff', 9, 29, 14, 1);
  if (n) twice(n === 2 ? GOLD : '#4fe3ff', open ? 1 : 5, open ? 13 : 12, 1, 4);
  if (n === 2) {
    // Schwebende Nebenkristalle und Goldkante
    for (const x of [2, 28]) {
      rect(LINE, x - 1, 3, 4, 6);
      rect(GOLD, x, 4, 2, 4);
      rect('#fff0a0', x, 4, 1, 2);
    }
    rect(GOLD, 7, 25, 18, 1);
  }
}

function hiveDrone({ rect }, x, y) {
  rect(LINE, x - 1, y - 1, 7, 5);
  rect('#d8c6ab', x, y, 5, 1);
  rect('#b9a58a', x, y + 1, 5, 2);
  rect('#ff4040', x + 2, y + 1, 2, 1);
}

/** Drohnennest: eine Metallwabe auf Beinen. Im Kampf hebt sich die Kuppel, die Klappen fallen, innen glüht der Kern. */
function hive(g, n, open) {
  const { rect, oval, poly, outline } = g;
  const [both, twice] = [mirror(g), pair(g)];
  oval(SHADOW, 16, 29, 14, 2.8);
  both('#8595ad', '#55637d', [[8, 22], [11, 22], [6, 31], [3, 31]]);
  rect('#55637d', 14, 24, 4, 6);
  // Seitenkörbe
  if (n) {
    both('#8595ad', '#55637d', [[4, 17], [9, 17], [9, 19], [4, 19]]);
    oval('#a08c70', 3.5, 19, 3.5, 4.5);
    oval('#6f604c', 28.5, 19, 3.5, 4.5);
  }
  oval('#6f604c', 16, 19, 10, 7);
  oval('#a08c70', 14, 19, 7.5, 5.5);
  if (open) {
    // Klappen stehen ab, die Kuppel schwebt darüber
    both('#cdb998', '#8c7a60', [[7, 17], [1, 11], [2, 8], [9, 13]]);
    rect('#7a1f1c', 8, 9, 16, 9);
    oval('#6f604c', 16, 6, 8, 4.5);
    oval('#cdb998', 14.5, 5, 5.5, 2.8);
  } else {
    oval('#6f604c', 16, 12, 9.5, 8.5);
    oval('#a08c70', 14.5, 11, 7.5, 6.5);
    oval('#cdb998', 13, 8.5, 4.5, 3.2);
  }
  rect('#8595ad', 15, 0, 2, 3);
  outline();
  if (open) {
    rect(LINE, 8, 9, 16, 9);
    for (const [x, y] of [[9, 10], [13, 10], [17, 10], [21, 10], [11, 14], [15, 14], [19, 14]]) {
      rect('#ff4040', x, y, 3, 3);
      rect('#ffd0a0', x, y, 2, 1);
    }
    rect('#ff8a5a', 10, 8, 12, 1);
  } else {
    // Geschlossene Waben: Plattenfugen mit schmalen roten Schlitzen
    rect('#4a3f31', 7, 15, 18, 1);
    for (const x of [12, 19]) rect('#4a3f31', x, 7, 1, 8);
    for (const [x, y] of [[8, 11], [14, 11], [21, 11]]) {
      rect(LINE, x, y, 3, 2);
      rect('#ff4040', x + 1, y, 1, 1);
    }
  }
  for (const [x, y] of [[9, 19], [14, 20], [20, 19]]) {
    rect(LINE, x, y, 4, 3);
    rect(open ? '#ffb08a' : '#ff4040', x + 1, y + 1, 2, 1);
  }
  if (n) twice(open ? '#ffb08a' : '#ff4040', 3, 18, 1, 3);
  rect(open ? '#ff4040' : '#dbe4f0', 15, 0, 2, 1);
  const out = open ? [[1, 1], [26, 2], [26, 24]] : [[0, 5], [26, 8], [25, 0]];
  for (const [x, y] of out.slice(0, n + 1)) hiveDrone(g, x, y);
  if (n === 2) {
    rect(GOLD, 8, 17, 16, 1);
    rect(GOLD, 15, 1, 2, 2);
  }
}

/** Wachbunker: Panzerkuppel über schweren Rohren. Im Kampf fahren die Rohre aus und die Schießscharten glühen. */
function bunker(g, n, open) {
  const { rect, oval, poly, outline } = g;
  const [both, twice] = [mirror(g), pair(g)];
  oval(SHADOW, 16, 29, 16, 2.8);
  // Rohre: eins, zwei, drei. Eingefahren schauen nur die Mündungen heraus.
  const barrels = [[13], [9, 18], [6, 13, 21]][n];
  const wide = [6, 5, 5][n];
  for (const [i, x] of barrels.entries()) {
    const top = open ? (n === 2 && i === 1 ? 0 : [0, 0, 2][n]) : 6;
    rect('#55606e', x, top, wide, 14);
    rect('#a3adbb', x, top, 2, 14);
    rect('#7b8798', x - 1, top, wide + 2, 3);
    if (open) rect('#3a4250', x, top + 6, wide, 1);
  }
  // Drehkranz und Kuppel
  poly('#4b5629', [[4, 17], [7, 10], [25, 10], [28, 17]]);
  poly('#7a8947', [[5, 16], [8, 10], [19, 10], [17, 16]]);
  rect('#a3b262', 8, 10, 13, 1);
  // Sockel aus Panzerplatten
  poly('#4b5629', [[0, 28], [3, 16], [29, 16], [32, 28], [30, 31], [2, 31]]);
  poly('#7a8947', [[2, 27], [5, 16], [20, 16], [20, 27]]);
  poly('#667339', [[20, 27], [20, 16], [27, 16], [30, 27]]);
  rect('#a3b262', 5, 16, 18, 1);
  if (n) both('#8f9ba8', '#5d6875', [[0, 29], [1, 17], [5, 15], [6, 29]]);
  outline();
  // Schießscharte
  rect(LINE, 8, 18, 16, 4);
  for (const x of [9, 14, 19]) {
    rect(open ? '#ff9a2e' : '#8a4a14', x, 19, 4, 2);
    if (open) rect('#ffe45c', x, 19, 3, 1);
  }
  // Mündungen
  for (const x of barrels) {
    const top = open ? (n === 2 && x === 13 ? 0 : [0, 0, 2][n]) : 6;
    rect(open ? '#ff9a2e' : '#2a313c', x + 1, top, wide - 2, 2);
    if (open) rect('#ffe45c', x + 1, top, wide - 3, 1);
  }
  // Warnstreifen und Nieten
  for (let i = 0; i < 20; i++) rect((i >> 1) % 2 ? '#26220f' : '#ff9a2e', 6 + i, 24, 1, 2);
  for (const x of [8, 13, 18, 23]) rect('#26220f', x, 13, 1, 1);
  if (n) {
    twice('#dbe4f0', 2, 19, 1, 1);
    twice('#dbe4f0', 2, 25, 1, 1);
  }
  for (const x of n ? [8, 14, 20] : [3, 9, 19, 25]) {
    oval(LINE, x + 2, 29, 4, 2.6);
    oval('#b39a63', x + 2, 28.8, 3.2, 1.8);
    rect('#d6bf86', x + 1, 28, 2, 1);
  }
  if (n === 2) {
    rect(GOLD, 8, 15, 16, 1);
    twice(GOLD, 2, 21, 2, 2);
  }
}

/** Bild je Fraktion: zeichne(raster, Stufe ab 0, offen). */
export const TOWER_ART = { aurora: pillar, ferron: hive, kael: bunker };
