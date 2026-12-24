import { LINE, WHITE } from './sheet.js';

// ---------- Kael: Oliv, Stahl, orange Warnstreifen ----------
const K = { light: '#a3b262', mid: '#7a8947', dark: '#4b5629', steel: '#77808f', bright: '#a3adbb', deep: '#474f5c', orange: '#ff9a2e', black: '#26220f' };

/** Container mit Rippen und Türschild. */
function container({ rect }, x, y, w, h, tint = K.mid, edge = K.light) {
  rect(LINE, x - 1, y - 1, w + 2, h + 2);
  rect(tint, x, y, w, h);
  rect(edge, x, y, w, 1);
  for (let i = x + 2; i < x + w - 1; i += 3) rect(K.dark, i, y + 2, 1, h - 3);
}
/** Warnstreifen. */
function hazard({ rect }, x, y, w, h = 2) {
  for (let i = 0; i < w; i++) rect((i >> 1) % 2 ? K.black : K.orange, x + i, y, 1, h);
}
function sandbags({ rect }, xs, y) {
  for (const x of xs) {
    rect(LINE, x - 1, y - 1, 6, 4);
    rect('#b39a63', x, y, 4, 2);
    rect('#d6bf86', x, y, 3, 1);
  }
}

export const KAEL = {
  // Gelandetes Kommandomodul auf Stützen, mit Antenne und Flagge.
  core(g, n) {
    const { rect, poly, outline } = g;
    const [x, y, w] = [[7, 14, 18], [5, 10, 22], [5, 8, 22], [5, 7, 22]][n];
    for (const leg of [x, x + w - 3]) rect(K.deep, leg, 24, 3, 7);
    poly(K.dark, [[x - 2, 26], [x + 2, y], [x + w - 2, y], [x + w + 2, 26]]);
    poly(K.mid, [[x - 1, 23], [x + 2, y], [x + w - 2, y], [x + w + 1, 23]]);
    rect(K.light, x + 2, y, w - 4, 1);
    rect(K.steel, x + 4, 0 + (n ? 1 : 6), 1, y);
    outline();
    // Sichtschlitz und Panzerfugen
    rect(LINE, x + 2, y + 4, w - 4, 4);
    for (let i = x + 3; i < x + w - 4; i += 4) rect('#ffe9a0', i, y + 5, 3, 2);
    rect(K.dark, x + 1, y + 10, w - 2, 1);
    hazard(g, x, 23, w);
    const flag = n ? 1 : 6;
    rect(LINE, x + 5, flag - 1, 8, 6);
    rect(K.orange, x + 5, flag, 7, 4);
    if (n > 1) {
      // Seitliche Geschütze
      for (const gx of [3, 24]) {
        container(g, gx, 15, 5, 8, K.steel, K.bright);
        rect(LINE, gx + 1, 9, 3, 7);
        rect(K.bright, gx + 2, 10, 1, 6);
      }
    }
    if (n === 3) {
      container(g, 18, 2, 8, 5, K.steel, K.orange);
      for (const gx of [3, 24]) rect(K.orange, gx + 2, 9, 1, 2);
      hazard(g, 9, 19, 14, 1);
    }
    rect(LINE, 13, 25, 6, 6);
    rect(K.bright, 14, 25, 4, 6);
    for (let i = 26; i < 31; i += 2) rect(K.deep, 14, i, 4, 1);
  },
  // Gestapelte Container auf Stützen, Leiter an der Seite.
  habitat(g, n) {
    const { rect } = g;
    const rows = [1, 2, 3, 3][n];
    for (const x of [4, 11]) rect(K.deep, x, 13, 1, 3);
    for (let i = 0; i < rows; i++) {
      const y = 10 - i * 4 + (rows === 1 ? 0 : 1);
      container(g, i === 1 && n > 1 ? 4 : 3, y, 9, 3, i % 2 ? K.steel : K.mid, i % 2 ? K.bright : K.light);
      rect('#ffe9a0', 5 + (i % 2) * 3, y + 1, 2, 1);
    }
    for (let y = 14 - rows * 4; y < 15; y += 2) rect(K.bright, 12, Math.max(1, y), 2, 1);
    if (n === 3) {
      for (let x = 3; x < 12; x += 4) rect(K.orange, x, 3, 2, 1);
      rect(LINE, 6, 0, 4, 2);
      rect(K.orange, 7, 0, 2, 1);
    }
  },
  // Schlagbohrer: kurzer Turm mit schwerem Hammer.
  drill(g, n) {
    const { rect, outline } = g;
    const top = [6, 3, 2, 2][n];
    rect(K.deep, 3, 13, 10, 2);
    for (const x of [4, 11]) rect(K.mid, x, top, 1, 13 - top);
    rect(K.mid, 4, top, 8, 2);
    rect(K.steel, 6, top + 3, 4, 4);
    if (n > 1) for (const x of [3, 12]) rect(K.dark, x, 8, 1, 6);
    outline();
    rect(K.bright, 6, top + 3, 4, 1);
    rect(K.bright, 7, top + 7, 2, 13 - top - 7);
    rect(K.light, 4, top, 8, 1);
    hazard(g, 3, 14, 10, 1);
    rect('#c58bff', 9, 12, 2, 2);
    if (n) rect('#c58bff', 4, 12, 2, 2);
    if (n > 1) rect('#ecd6ff', 6, 12, 4, 2);
    if (n === 3) {
      hazard(g, 4, top + 1, 8, 1);
      rect(K.orange, 6, top + 5, 4, 2);
    }
  },
  // Feldschmiede: gepanzerter Ofen, Klappe vorn, ein dickes Rohr nach oben.
  smelter(g, n) {
    const { rect, poly, outline } = g;
    const y = [15, 12, 11, 11][n];
    const pipes = [[20], [20], [5, 20], [5, 20]][n];
    for (const x of pipes) rect(K.steel, x, n ? 2 : 6, 7, 14);
    poly(K.dark, [[3, 30], [4, y], [28, y], [29, 30]]);
    poly(K.mid, [[4, 26], [5, y], [27, y], [28, 26]]);
    rect(K.light, 5, y, 22, 1);
    outline();
    for (const x of pipes) {
      const top = n ? 2 : 6;
      rect(K.bright, x, top, 2, y - top);
      rect(K.deep, x, top + 4, 7, 1);
      rect('#ff9a2e', x + 1, top, 5, n > 1 ? 3 : 2);
      rect('#ffe45c', x + 2, top, 3, 1);
    }
    for (const x of n > 1 ? [4, 17] : [6]) {
      const w = n > 1 ? 11 : 13;
      rect(LINE, x, y + 4, w, 26 - y);
      rect('#b8321f', x + 1, y + 5, w - 2, 25 - y);
      rect('#ff7a1a', x + 1, y + 9, w - 2, 21 - y);
      rect('#ffe45c', x + 3, 26, w - 6, 4);
      if (n === 3) rect(WHITE, x + 4, 27, w - 8, 3);
      rect(K.steel, x + 1, y + 5, w - 2, 3);
      rect(K.bright, x + 1, y + 5, w - 2, 1);
    }
    if (n < 2) for (const by of [22, 26].slice(0, n + 1)) {
      rect(LINE, 21, by - 1, 7, 4);
      rect('#c3cfdf', 22, by, 5, 2);
    }
    hazard(g, 5, y + 1, 22, n === 3 ? 2 : 1);
  },
  // Feldreaktor: liegender Zylinder im Stahlrahmen.
  reactor(g, n) {
    const { rect, outline } = g;
    for (const [y, h] of [[[15, 10]], [[10, 14]], [[7, 9], [19, 9]], [[7, 9], [19, 9]]][n]) {
      for (const x of [3, 27]) rect(K.deep, x, y - 2, 2, 31 - y);
      rect(K.steel, 5, y, 22, h);
      outline();
      rect(K.bright, 5, y, 22, 2);
      rect(K.deep, 5, y + h - 2, 22, 2);
      for (const x of [9, 16, 23].slice(0, n ? 3 : 2)) {
        rect(LINE, x - 2, y + 2, 5, h - 4);
        rect('#ffe45c', x - 1, y + 3, 3, h - 6);
        if (n) rect(WHITE, x, y + 4, 1, h - 8);
      }
      for (const x of [5, 12, 19, 26]) rect(K.mid, x, y, 1, h);
    }
    hazard(g, 3, 29, 26);
    if (n) {
      const y = n > 1 ? 1 : 4;
      rect(LINE, 12, y, 8, 6);
      rect(K.mid, 13, y + 1, 6, 5);
      rect(K.orange, 14, y, 4, 1);
    }
    if (n === 3) for (const y of [4, 16]) hazard(g, 5, y + 1, 22, 1);
  },
  // Containerburg: Container als Ring gestapelt, oben ein Wachstand.
  arcology(g, n) {
    const { rect } = g;
    rect(LINE, 6, 8, 20, 20);
    rect('#33391f', 7, 9, 18, 18);
    const tall = n > 1 ? 2 : 1;
    for (let i = 0; i < tall; i++) {
      const lift = i * 5;
      container(g, 3, 11 - lift, 12, 6, i ? K.steel : K.mid, i ? K.bright : K.light);
      container(g, 17, 11 - lift, 12, 6, i ? K.mid : K.steel, i ? K.light : K.bright);
    }
    container(g, 3, 18, 6, 6, K.steel, K.bright);
    container(g, 23, 18, 6, 6, K.mid, K.light);
    if (n) for (const x of [3, 19]) container(g, x, 19, 10, 5, K.steel, K.bright);
    container(g, 3, 25, 10, 6, K.mid, K.light);
    container(g, 19, 25, 10, 6, K.mid, K.light);
    for (const [x, y] of [[5, 28], [10, 28], [21, 28], [26, 28], [6, 14], [21, 14], [26, 14]]) rect('#ffe9a0', x, y, 2, 2);
    hazard(g, 14, 29, 4);
    if (n) {
      // Wachstand über dem Hof
      const y = n > 1 ? 1 : 5;
      for (const x of [13, 18]) rect(K.deep, x, y + 6, 1, 13);
      container(g, 12, y, 8, 6, K.steel, n === 3 ? K.orange : K.bright);
      rect(K.orange, 13, y + 2, 6, 2);
    }
    if (n === 3) {
      hazard(g, 3, 25, 10, 1);
      hazard(g, 19, 25, 10, 1);
      hazard(g, 3, 6, 8, 1);
      hazard(g, 21, 6, 8, 1);
    }
  },
  // Lagergeschütz: Rohr auf Dreibein zwischen Sandsäcken.
  turret(g, n) {
    const { rect, outline } = g;
    for (const x of n ? [4, 9] : [6]) rect(K.steel, x, n === 2 ? 0 : 2, n ? 3 : 4, 9);
    rect(K.mid, 4, 7, 8, 5);
    outline();
    for (const x of n ? [4, 9] : [6]) {
      rect(K.bright, x, n === 2 ? 0 : 2, 1, 7);
      rect(K.orange, x, n === 2 ? 0 : 2, n ? 3 : 4, n === 2 ? 2 : 1);
    }
    rect(K.light, 4, 7, 8, 1);
    rect(LINE, 6, 9, 4, 1);
    rect(K.orange, 7, 9, 2, 1);
    sandbags(g, n === 2 ? [3, 9] : [3, 9], 13);
    if (n) sandbags(g, [6], 12);
  },
  // Geschützstand: niedrige Panzerkuppel mit einem dicken Rohr zwischen Sandsäcken.
  plasma(g, n) {
    const { rect, oval, outline } = g;
    const wide = n > 1;
    rect(K.steel, wide ? 5 : 6, [3, 1, 1, 0][n], wide ? 6 : 4, 8);
    oval(K.mid, 8, 10, [4.6, 5, 5.6, 6][n], [3.6, 4, 4, 4.4][n]);
    outline();
    rect(K.bright, wide ? 5 : 6, [3, 1, 1, 0][n], 1, 6);
    rect(LINE, 7, [3, 1, 1, 0][n], 2, 1);
    rect(K.orange, wide ? 5 : 6, [4, 2, 2, 1][n], wide ? 6 : 4, n === 3 ? 2 : 1);
    if (n === 3) rect(K.deep, 7, 4, 2, 2);
    rect(K.light, 6, 7, 4, 1);
    rect(LINE, 5, 10, 6, 1);
    rect(K.orange, 7, 10, 2, 1);
    if (n) hazard(g, 5, 12, 6, 1);
    sandbags(g, [3, 9], 13);
    if (wide) sandbags(g, [6], 13);
  },
  // Nachschublager: Kisten unter einem Tarnnetz, grüne Zeichen.
  hydro(g, n) {
    const { rect, poly, outline } = g;
    const net = [16, 12, 9, 7][n];
    for (const x of [4, 26]) rect(K.deep, x, net, 2, 30 - net);
    const crates = [[5, 24], [13, 24], [21, 24], [9, 18], [17, 18], [13, 12]].slice(0, [3, 5, 6, 6][n]);
    for (const [x, y] of crates) {
      rect(LINE, x - 1, y - 1, 8, 7);
      rect('#8a6a3a', x, y, 6, 5);
      rect('#b98f52', x, y, 6, 1);
      rect('#7ddc6f', x + 2, y + 2, 2, 2);
    }
    poly(K.dark, [[2, net + 4], [8, net - 4], [24, net - 4], [30, net + 4], [24, net + 1], [16, net + 5], [8, net + 1]]);
    outline();
    for (const [x, y] of [[7, 0], [13, -2], [19, 0], [23, -2], [11, 1]]) rect(K.light, x, net + y, 3, 1);
    if (n > 1) for (const [x, y] of [[9, -1], [17, 1]]) rect('#7ddc6f', x, net + y, 2, 1);
    if (n === 3) {
      for (const x of [3, 27]) {
        rect(LINE, x - 1, 0, 4, 5);
        rect(K.orange, x, 1, 2, 3);
      }
      hazard(g, 4, 30, 24, 1);
    }
  },
  // Feldfilter: stehende Tanks mit blauem Schlauch.
  recycler({ rect, outline }, n) {
    const tanks = [[[5, 7]], [[3, 6], [9, 6]], [[3, 3], [9, 3]], [[3, 2], [9, 2]]][n];
    for (const [x, y] of tanks) rect(K.steel, x, y, 4, 13 - y);
    rect(K.deep, 3, 13, 10, 2);
    outline();
    for (const [x, y] of tanks) {
      rect(K.bright, x, y, 1, 12 - y);
      rect('#2a6fd0', x + 1, y + 3, 2, 9 - y);
      rect('#9fdcff', x + 1, y + 3, 2, 1);
      if (n === 3) rect(K.orange, x, y, 4, 1);
    }
    rect('#4aa8ff', n ? 7 : 9, 11, 2, 1);
    if (!n) rect('#4aa8ff', 11, 11, 1, 3);
    if (n > 1) rect('#4aa8ff', 7, 5, 2, 1);
  },
  // Pumpwerk: Ponton mit Kolbenpumpe.
  pump(g, n) {
    const { rect, outline } = g;
    rect(K.deep, 3, 12, 10, 3);
    const top = [6, 4, 2, 1][n];
    for (const x of [[6], [6], [4, 9], [4, 9]][n]) rect(K.steel, x, top, 3, 12 - top);
    if (n) rect(K.mid, 3, 8, 10, 3);
    outline();
    for (const x of [[6], [6], [4, 9], [4, 9]][n]) {
      rect(K.bright, x, top, 1, 6);
      rect('#4aa8ff', x + 1, top + 3, 1, 4);
      if (n === 3) rect(K.orange, x, top, 3, 1);
    }
    hazard(g, 3, 13, 10, 1);
    if (n) rect('#9fdcff', 7, 9, 2, 1);
  },
  // Zündspule im Schutzkäfig, in der Mitte steht die Ladung.
  coil(g, n) {
    const { rect, outline } = g;
    for (const x of [2, 12]) rect(K.deep, x, 3, 2, 28);
    rect(K.mid, 2, 2, 12, 3);
    rect(K.dark, 2, 27, 12, 4);
    outline();
    rect(LINE, 5, 5, 6, 21);
    rect('#241405', 6, 6, 4, 19);
    for (const y of [[20], [12, 20], [8, 14, 20], [7, 11, 15, 19, 23]][n]) {
      for (const x of [4, 11]) {
        rect(LINE, x - 1, y - 1, 3, 4);
        rect('#d9762e', x - (x === 4 ? 1 : 0), y, 2, 2);
        rect('#ffb070', x - (x === 4 ? 1 : 0), y, 2, 1);
      }
    }
    hazard(g, 2, 28, 12);
    rect(K.light, 2, 2, 12, 1);
    if (n > 1) for (const x of [4, 10]) {
      rect(LINE, x - 1, 0, 4, 2);
      rect(K.orange, x, 0, 2, 2);
    }
    if (n === 3) rect(WHITE, 7, 3, 2, 1);
  },
  // Containerhof: gestapelte Container mit orangem Kran.
  depot(g, n) {
    const { rect } = g;
    rect(LINE, 3, 14, 26, 33);
    rect('#33391f', 4, 15, 24, 31);
    const tints = [[K.mid, K.light], [K.steel, K.bright], ['#8f5a2a', '#d9953f'], ['#5b4a86', '#c58bff']];
    const spots = [[4, 39], [17, 39], [4, 31], [17, 31], [4, 23], [17, 23], [4, 15], [17, 15]].slice(0, [3, 5, 7, 8][n]);
    spots.forEach(([x, y], i) => container(g, x, y, 11, 6, ...tints[(i * 3 + (i >> 1)) % 4]));
    // Kran
    const y = [20, 14, 8, 5][n];
    rect(LINE, 14, y - 1, 4, 48 - y);
    rect(K.orange, 15, y, 2, 47 - y);
    for (let i = y + 2; i < 46; i += 4) rect(K.black, 15, i, 2, 1);
    rect(LINE, 3, y - 1, 26, 4);
    rect(K.orange, 4, y, 24, 2);
    for (let x = 6; x < 28; x += 4) rect(K.black, x, y + 1, 2, 1);
    rect(K.bright, 24, y + 3, 1, 5);
    rect(LINE, 22, y + 7, 5, 4);
    rect(K.steel, 23, y + 8, 3, 2);
    if (n === 3) {
      container(g, 4, 0, 9, 3, K.steel, K.orange);
      hazard(g, 4, 46, 24, 1);
    }
  },
  // Baudock: Kran über einem halb fertigen Modul.
  fabricator(g, n) {
    const { rect, poly } = g;
    rect(LINE, 3, 16, 26, 31);
    rect(K.deep, 4, 17, 24, 29);
    hazard(g, 4, 44, 24);
    hazard(g, 4, 17, 24, 1);
    // Das Modul wächst mit der Stufe.
    const w = [10, 14, 18, 20][n];
    const h = [8, 12, 16, 18][n];
    rect(LINE, 15 - w / 2, 41 - h, w + 2, h + 2);
    poly(K.mid, [[16 - w / 2, 42], [18 - w / 2, 42 - h], [14 + w / 2, 42 - h], [16 + w / 2, 42]]);
    rect(K.light, 18 - w / 2, 42 - h, w - 4, 1);
    rect('#ffe9a0', 13, 45 - h, 6, 2);
    rect(K.black, 16 - w / 2, 39, w, 1);
    // Portalkran
    for (const x of [3, 26]) {
      rect(LINE, x - 1, 4, 5, 40);
      rect(K.orange, x, 5, 3, 38);
      for (let y = 8; y < 42; y += 5) rect(K.black, x, y, 3, 2);
    }
    rect(LINE, 2, 3, 28, 6);
    rect(K.orange, 3, 4, 26, 4);
    rect('#ffc27a', 3, 4, 26, 1);
    for (const x of [[15], [15], [10, 20], [10, 20]][n]) {
      rect(LINE, x - 1, 8, 4, 10 - n);
      rect(K.bright, x, 8, 2, 9 - n);
      if (n) rect('#ffe45c', x, 17 - n, 2, 2);
    }
    if (n === 3) for (const x of [4, 26]) rect(WHITE, x, 1, 2, 2);
  },
  // Lagerkommando: gelandeter Container mit Funkgerät.
  command(g, n) {
    const { rect, oval } = g;
    for (const x of [5, 24]) rect(K.deep, x, 24, 3, 7);
    if (n) container(g, 7, 7, 12, 8, K.steel, K.bright);
    container(g, 4, 15, 24, 11);
    rect(LINE, 7, 18, 8, 4);
    for (const x of [8, 11]) rect('#ffe9a0', x, 19, 2, 2);
    rect(LINE, 19, 18, 6, 8);
    rect(K.bright, 20, 19, 4, 7);
    hazard(g, 4, 25, 15, 1);
    rect(LINE, 22, 2, 3, 13);
    rect(K.bright, 23, 2, 1, 13);
    rect(K.orange, 23, 1, 1, 2);
    if (n) {
      oval(LINE, 23.5, 6, 5, 4);
      oval(K.bright, 23.5, 6, 3.5, 2.6);
      rect(K.orange, 23, 5, 2, 2);
      rect('#ffe9a0', 9, 10, 3, 2);
    }
    if (n === 2) {
      rect(LINE, 7, 0, 3, 7);
      rect(K.bright, 8, 0, 1, 7);
      rect(K.orange, 9, 1, 5, 3);
      hazard(g, 7, 7, 12, 1);
      sandbags(g, [3, 25], 28);
    }
  },
  // Wachzelt: Zelt mit Panzerrahmen und Sandsäcken.
  guard(g, n) {
    const { rect, poly, outline } = g;
    const top = [8, 6, 4, 4][n];
    poly(K.dark, [[3, 27], [12, top], [20, top], [29, 27]]);
    poly(K.mid, [[3, 27], [12, top], [15, top], [12, 27]]);
    if (n) for (const x of [4, 26]) rect(K.steel, x, 10, 2, 17);
    outline();
    rect(K.light, 12, top, 8, 1);
    poly(LINE, [[12, 27], [15, top + 8], [18, top + 8], [21, 27]]);
    poly('#ffe9a0', [[14, 27], [16, top + 11], [17, top + 11], [19, 27]]);
    if (n) for (const x of [4, 26]) rect(K.orange, x, 9, 2, 2);
    sandbags(g, n > 1 ? [3, 8, 20, 25] : [3, 25], 27);
    if (n > 2) {
      hazard(g, 10, 24, 12);
      for (const x of [7, 22]) rect(K.bright, x, 15, 3, 9);
      for (const x of [7, 22]) rect(K.orange, x, 15, 3, 1);
    }
    if (n > 1) {
      rect(LINE, 15, 0, 3, 5);
      rect(K.bright, 16, 0, 1, 5);
      rect(K.orange, 17, 0, 5, 3);
    }
  },
  // Kriegsschmiede: zwei Panzeröfen, dazwischen ein Förderband.
  megasmelter(g, n) {
    const { rect, poly, outline } = g;
    const y = [14, 12, 11, 10][n];
    const pipes = [[6, 52], [6, 52], [6, 16, 42, 52], [6, 16, 42, 52]][n];
    for (const x of pipes) rect(K.steel, x, n ? 2 : 6, 6, 14);
    for (const x of [3, 38]) {
      poly(K.dark, [[x, 30], [x + 1, y], [x + 22, y], [x + 23, 30]]);
      poly(K.mid, [[x + 1, 26], [x + 2, y], [x + 21, y], [x + 22, 26]]);
      rect(K.light, x + 2, y, 19, 1);
    }
    rect(K.deep, 26, 22, 12, 7);
    outline();
    for (const x of pipes) {
      rect(K.bright, x, n ? 2 : 6, 2, 8);
      rect('#ff9a2e', x + 1, n ? 2 : 6, 4, 2);
    }
    for (const x of [8, 43]) {
      rect(LINE, x, y + 4, 14, 26 - y);
      rect('#b8321f', x + 1, y + 5, 12, 25 - y);
      rect('#ff7a1a', x + 1, y + 8, 12, 22 - y);
      rect('#ffe45c', x + 3, 25, 8, 5);
      if (n === 3) rect(WHITE, x + 5, 27, 4, 3);
      rect(K.steel, x + 1, y + 5, 12, 2);
      hazard(g, x - 3, y + 1, 19, n > 1 ? 2 : 1);
    }
    for (let x = 26; x < 38; x += 3) rect(K.bright, x, 23, 1, 5);
    for (const x of [27, 33].slice(0, n ? 2 : 1)) {
      rect(LINE, x - 1, 20, 5, 4);
      rect('#ff9a2e', x, 21, 3, 2);
    }
  },
  // Sturmkraftwerk: Zylinder und Spulen in einem Rahmen.
  plasmaplant(g, n) {
    const { rect, outline } = g;
    for (const x of [3, 27, 43]) rect(K.deep, x, 3, 2, 27);
    const rows = [[[13, 12]], [[9, 16]], [[6, 10], [19, 10]], [[6, 10], [19, 10]]][n];
    for (const [y, h] of rows) rect(K.steel, 5, y, 22, h);
    rect(K.mid, 29, 3, 14, 2);
    rect(K.dark, 29, 26, 14, 4);
    outline();
    for (const [y, h] of rows) {
      rect(K.bright, 5, y, 22, 2);
      rect(K.deep, 5, y + h - 2, 22, 2);
      for (const x of [9, 16, 23]) {
        rect(LINE, x - 2, y + 2, 5, h - 4);
        rect('#ffe45c', x - 1, y + 3, 3, h - 6);
        if (n) rect(WHITE, x, y + 3, 1, h - 6);
      }
    }
    // Hier steht die Ladung.
    rect(LINE, 36, 5, 6, 21);
    rect('#241405', 37, 6, 4, 19);
    for (const y of [[20], [12, 20], [8, 14, 20], [7, 11, 15, 19, 23]][n]) {
      for (const x of [33, 42]) {
        rect(LINE, x - 1, y - 1, 4, 4);
        rect('#d9762e', x, y, 2, 2);
        rect('#ffb070', x, y, 2, 1);
      }
    }
    hazard(g, 3, 29, 42);
    if (n > 1) hazard(g, 5, 17, 22, 1);
    if (n === 3) {
      hazard(g, 5, 4, 22, 1);
      for (const x of [32, 40]) {
        rect(LINE, x - 1, 0, 4, 3);
        rect(K.orange, x, 0, 2, 2);
      }
    }
  },
};
