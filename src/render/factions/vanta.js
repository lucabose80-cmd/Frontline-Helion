import { LINE, WHITE } from './sheet.js';

// ---------- Vanta: Schwarz, dunkles Violett, wenig Gold ----------
const V = { black: '#120d1f', dark: '#33265a', mid: '#4f427a', edge: '#8270bd', violet: '#8d5fd6', glow: '#b18cff', gold: '#ffd34d', dim: '#c79a2e' };

/** Schiefes Haus mit spitzem Dach; lean schiebt den First zur Seite. */
function crooked({ poly, rect }, x, bottom, w, h, lean, lit, trim) {
  const top = bottom - h;
  poly(V.dark, [[x, bottom], [x + lean * 0.4, top + 4], [x + w + lean * 0.4, top + 4], [x + w, bottom]]);
  poly(V.mid, [[x - 1 + lean * 0.4, top + 5], [x + w / 2 + lean, top], [x + w + 1 + lean * 0.4, top + 5]]);
  return () => {
    poly(trim, [[x - 1 + lean * 0.4, top + 5], [x + w / 2 + lean, top], [x + w / 2 + lean, top + 1.6], [x + lean * 0.4, top + 5]]);
    rect(V.black, x + 1, bottom - 3, 2, 3);
    rect(lit ? V.gold : V.violet, x + Math.round(w / 2 + lean * 0.4), top + 6, 2, 2);
  };
}

export const VANTA = {
  // Stufenpyramide mit goldenem Schlitz, die Spitze sitzt nicht in der Mitte.
  core({ rect, poly, outline }, n) {
    const steps = [[4, 24, 24, 7], [7, 18, 17, 7], [11, 12, 10, 7]];
    if (n) steps.splice(0, 3, [3, 25, 26, 6], [5, 19, 21, 7], [8, 13, 15, 7], [12, 8, 8, 6]);
    if (n > 1) for (const x of [3, 25]) poly(V.mid, [[x, 26], [x + (x < 9 ? 1 : 3), 9], [x + 4, 26]]);
    steps.forEach(([x, y, w, h]) => {
      poly(V.dark, [[x, y + h], [x + 2, y], [x + w - 1, y], [x + w, y + h]]);
      rect(V.edge, x + 2, y, w - 3, 1);
    });
    const tip = n ? 8 : 12;
    poly(V.mid, [[13, tip + 1], [19, tip - (n > 1 ? 8 : 6)], [21, tip + 1]]);
    outline();
    // Schlitz über die Stufen
    rect(LINE, 14, tip + 4, 4, 27 - tip);
    rect(V.gold, 15, tip + 5, 2, 25 - tip);
    if (n > 1) rect(WHITE, 15, tip + 9, 1, 12);
    for (const [x, y] of [[6, 28], [24, 28], [8, 21], [22, 22]].slice(0, n + 1)) rect(V.violet, x, y, 3, 1);
    if (n === 3) {
      for (const [, y, w] of steps) rect(V.gold, 16 - Math.floor(w / 2) + 1, y, 3, 1);
      for (const x of [4, 27]) rect(V.gold, x, 9, 1, 3);
      rect(V.gold, 18, 1, 1, 3);
    }
  },
  habitat(g, n) {
    const draws = [
      () => [crooked(g, 5, 15, 6, 8, 2, true, V.edge)],
      () => [crooked(g, 5, 15, 6, 12, 2, true, V.edge)],
      () => [crooked(g, 4, 15, 4, 9, -1, false, V.edge), crooked(g, 7, 15, 5, 14, 1, true, V.edge)],
      () => [crooked(g, 4, 15, 4, 10, -1, true, V.gold), crooked(g, 7, 15, 5, 15, 1, true, V.gold)],
    ][n]();
    g.outline();
    draws.forEach((details) => details());
    if (n === 3) g.rect(V.violet, 11, 9, 1, 5);
  },
  // Schwarzmarkt: Zeltdächer um einen Hof, goldene Lampen, Kisten.
  market({ rect, poly, outline }, n) {
    rect(V.black, 4, 12, 24, 18);
    const tents = [[3, 13, 12, 10], [17, 11, 12, 10], [3, 4, 13, 10], [16, 3, 13, 10], [18, 21, 11, 9]].slice(0, [2, 3, 4, 5][n]);
    for (const [x, y, w, h] of tents) {
      poly(V.mid, [[x, y + h], [x + w * 0.4, y], [x + w * 0.6, y], [x + w, y + h]]);
      poly(V.edge, [[x, y + h], [x + w * 0.4, y], [x + w * 0.5, y], [x + w * 0.35, y + h]]);
    }
    outline();
    for (const [x, y, w, h] of tents) {
      for (let i = 0; i < w; i += 4) rect(n === 3 ? V.gold : V.violet, x + i, y + h - 1, 2, 1);
      rect(LINE, x + Math.floor(w * 0.45), y + h - 4, 3, 4);
    }
    for (const [x, y] of [[8, 26], [13, 24], [4, 26]].slice(0, n + 1)) {
      rect(LINE, x - 1, y - 1, 5, 5);
      rect('#d9953f', x, y, 3, 3);
      rect('#ffd08a', x, y, 3, 1);
    }
    for (const [x, y] of [[16, 25], [9, 24], [21, 24], [15, 15], [27, 14]].slice(0, n + 2)) {
      rect(LINE, x - 1, y - 1, 4, 4);
      rect(V.gold, x, y, 2, 2);
      rect(WHITE, x, y);
    }
  },
  // Stollen: schräger Schacht mit Klappe, violetter Schein von unten.
  drill({ rect, poly, outline }, n) {
    const top = [8, 6, 4, 2][n];
    poly(V.dark, [[3, 15], [4, top + 4], [10, top], [13, 15]]);
    poly(V.mid, [[4, top + 4], [10, top], [12, top + 3], [6, top + 6]]);
    if (n > 1) poly(V.mid, [[11, 15], [13, top + 3], [13, 15]]);
    outline();
    poly(LINE, [[5, 15], [6, top + 7], [10, top + 5], [11, 15]]);
    poly('#8b5cd6', [[6, 15], [7, top + 9], [9, top + 8], [10, 15]]);
    rect('#ecd6ff', 7, 12, 2, n > 1 ? 4 : 3);
    if (n) rect('#c58bff', 3, 13, 2, 2);
    if (n > 1) rect('#c58bff', 11, 12, 2, 3);
    if (n === 3) for (const [x, y] of [[5, 5], [7, 4], [9, 3]]) rect(V.gold, x, y, 2, 1);
  },
  // Dunkelmeiler: schwarzer Kegel mit gelb leuchtendem Riss.
  reactor({ rect, poly, outline }, n) {
    const top = [12, 7, 3, 2][n];
    if (n > 1) for (const x of [3, 24]) poly(V.mid, [[x, 30], [x + (x < 9 ? 1 : 4), 14], [x + 5, 30]]);
    poly(V.dark, [[4, 30], [13, top], [20, top], [28, 30]]);
    poly(V.mid, [[4, 30], [13, top], [15, top], [11, 30]]);
    rect(V.edge, 13, top, 7, 1);
    outline();
    const crack = [[17, top + 1], [14, top + 8], [18, top + 11], [13, 29], [18, 29], [22, top + 10], [18, top + 7], [19, top + 1]];
    poly(LINE, crack.map(([x, y], i) => [x + (i < 4 ? -1 : 1), y]));
    poly('#c98a12', crack);
    poly('#ffe45c', crack.map(([x, y], i) => [x + (i < 4 ? 0.8 : -0.8), y]));
    if (n > 1) poly(WHITE, [[16, top + 10], [18, top + 11], [17, 28], [15, 28]]);
    for (const [x, y] of [[8, 27], [24, 27], [10, 20], [23, 20]].slice(0, n + 1)) rect(V.violet, x, y, 2, 1);
    if (n === 3) {
      rect(V.gold, 13, top, 7, 1);
      for (const x of [4, 27]) rect(V.gold, x, 14, 1, 3);
    }
  },
  // Schattenviertel: vier schiefe Häuser um einen dunklen Hof, dazwischen Stege.
  arcology(g, n) {
    const { rect, outline } = g;
    const h = [9, 12, 13, 14][n];
    rect(V.black, 7, 13, 18, 14);
    const trim = n === 3 ? V.gold : V.edge;
    const back = [crooked(g, 4, 15, 8, h, 1, n > 0, trim), crooked(g, 19, 14, 8, h, -2, false, trim)];
    outline();
    back.forEach((details) => details());
    for (const [x, y, w] of [[11, 10, 9], [10, 21, 11]].slice(0, n ? 2 : 1)) {
      rect(LINE, x, y, w, 4);
      rect(n > 1 ? V.violet : V.mid, x, y + 1, w, 2);
    }
    const front = [crooked(g, 3, 31, 9, h + 1, 2, false, trim), crooked(g, 20, 31, 8, h + 2, -1, true, trim)];
    outline();
    front.forEach((details) => details());
    rect(LINE, 13, 15, 6, 6);
    rect(n > 1 ? V.gold : V.violet, 14, 16, 4, n > 1 ? 4 : 2);
    if (n > 1) rect(WHITE, 15, 17, 2, 1);
  },
  // Bodendorn: fährt aus einer Klappe.
  turret({ rect, poly, outline }, n) {
    poly(V.mid, [[3, 13], [5, 10], [11, 10], [13, 13], [11, 15], [5, 15]]);
    const top = [5, 2, 0][n];
    poly(V.edge, [[6, 12], [7, top + 3], [11, top], [9.5, top + 5], [10, 12]]);
    if (n) poly(V.edge, [[4, 12], [3, 6], [6, 10]]);
    if (n > 1) poly(V.edge, [[12, 12], [13, 5], [10, 10]]);
    outline();
    rect(LINE, 5, 12, 6, 2);
    rect(n === 2 ? V.gold : V.violet, 6, 12, 4, 1);
    rect(V.glow, 9, top + 1, 2, n ? 3 : 2);
    if (n === 2) rect(V.gold, 7, 7, 2, 1);
  },
  // Dornturm: ein gebogener schwarzer Dorn mit violetter Spitze.
  plasma({ rect, poly, outline }, n) {
    const top = [4, 2, 1, 0][n];
    if (n > 0) poly(V.dark, [[3, 14], [2.5, 9], [4, 6], [5, 9], [6.5, 14]]);
    if (n > 2) poly(V.dark, [[10, 14], [12, 10], [12.5, 5], [13.8, 10], [13, 14]]);
    poly(V.dark, [[4.5, 14], [5, 9], [7, top + 4], [12, top], [10, top + 5], [9.5, 9], [11.5, 14]]);
    poly(V.mid, [[4.5, 14], [5, 9], [7, top + 4], [12, top], [8, top + 5.5], [6.8, 14]]);
    rect(V.black, 3, 14, 10, 1);
    outline();
    rect(V.glow, 10, top + 1, 2, 1);
    rect(V.violet, 9, top + 2, 2, 1);
    if (n > 0) rect(V.violet, 3, 7, 1, 2);
    if (n > 1) {
      rect(V.gold, 6, 10, 4, 1);
      rect(V.glow, 7, top + 4, 1, 2);
    }
    if (n > 2) {
      rect(V.gold, 5, 13, 6, 1);
      rect(V.violet, 12, 6, 1, 2);
      rect(WHITE, 11, top, 1, 1);
    }
  },
  // Statt einer Schmelze steht hier der Schwarzmarkt.
  smelter(g, n) {
    VANTA.market(g, n);
  },
  // Doppelter Markthof mit einem Feuer in der Mitte.
  megasmelter({ rect, poly, outline }, n) {
    rect(V.black, 4, 10, 56, 20);
    const tents = [[3, 12], [16, 12], [36, 12], [49, 12], [9, 3], [43, 3], [26, 2]].slice(0, [4, 5, 6, 7][n]);
    for (const [x, y] of tents) {
      poly(V.mid, [[x, y + 10], [x + 5, y], [x + 7, y], [x + 12, y + 10]]);
      poly(V.edge, [[x, y + 10], [x + 5, y], [x + 6, y], [x + 4, y + 10]]);
    }
    outline();
    for (const [x, y] of tents) {
      for (let i = 0; i < 12; i += 4) rect(n === 3 ? V.gold : V.violet, x + i, y + 9, 2, 1);
      rect(LINE, x + 5, y + 6, 3, 4);
    }
    rect(LINE, 28, 19, 9, 9);
    rect('#ff7a1a', 29, 20, 7, 7);
    rect('#ffe45c', 31, 22, 3, 5);
    for (const [x, y] of [[8, 25], [13, 26], [45, 25], [51, 26], [20, 25], [40, 26]].slice(0, n + 3)) {
      rect(LINE, x - 1, y - 1, 5, 5);
      rect('#d9953f', x, y, 3, 3);
      rect('#ffd08a', x, y, 3, 1);
    }
    for (const x of [6, 24, 39, 57].slice(0, n + 1)) rect(V.gold, x, 23, 1, 2);
  },
  // Pilzkeller: flaches Dach, grüne Pilze schauen durch Gitter.
  hydro({ rect, poly, outline }, n) {
    const top = [16, 13, 11, 9][n];
    poly(V.dark, [[3, 30], [5, top + 3], [26, top], [29, 30]]);
    poly(V.mid, [[3, top + 6], [6, top], [27, top - 3], [29, top + 4]]);
    if (n > 1) poly(V.mid, [[8, top], [12, top - 6], [17, top - 1]]);
    outline();
    for (const [x, y] of [[5, 21], [14, 20], [22, 19]].slice(0, n ? 3 : 2)) {
      rect(LINE, x, y, 7, 8);
      rect('#2b1a45', x + 1, y + 1, 5, 6);
      rect('#3fae55', x + 1, y + 3, 5, 2);
      rect(n > 1 ? '#c9f7b0' : '#7ddc6f', x + 2, y + 2, 3, 1);
      rect('#d8c9f0', x + 3, y + 5, 1, 2);
    }
    for (const x of [8, 16, 23].slice(0, n + 1)) rect(V.glow, x, top + 2, 3, 1);
    if (n === 3) {
      rect(V.gold, 6, top + 4, 22, 1);
      for (const [x, y] of [[11, 5], [20, 6]]) {
        rect(LINE, x - 2, y - 1, 6, 5);
        rect('#7ddc6f', x - 1, y, 4, 2);
        rect('#d8c9f0', x, y + 2, 2, 2);
      }
    }
  },
  // Zisterne: halb im Boden, Wasser hinter einem Gitter.
  recycler({ rect, poly, outline }, n) {
    const top = [9, 7, 5, 4][n];
    poly(V.dark, [[2, 15], [4, top], [12, top - 1], [14, 15]]);
    poly(V.mid, [[3, top + 2], [5, top - 1], [12, top - 2], [13, top + 1]]);
    outline();
    rect(LINE, 4, top + 3, 8, 12 - top);
    rect('#2a6fd0', 5, top + 4, 6, 10 - top);
    rect('#9fdcff', 5, top + 4, 6, 1);
    for (const x of [6, 9]) rect(LINE, x, top + 4, 1, 10 - top);
    if (n > 1) rect(V.glow, 4, top, 2, 1);
    if (n === 3) rect(V.gold, 5, top + 1, 7, 1);
  },
  // Schleuse: schwarzer Keil, aus dem Wasser quillt.
  pump({ rect, poly, outline }, n) {
    const top = [7, 5, 3, 1][n];
    poly(V.dark, [[3, 14], [6, top], [9, top], [13, 14]]);
    poly(V.mid, [[3, 14], [6, top], [7, top], [7, 14]]);
    outline();
    rect(LINE, 6, 9, 4, 6);
    rect('#2a6fd0', 7, 10, 2, 5);
    rect('#9fdcff', 7, 10, 2, 1);
    if (n) for (const x of [3, 12]) rect('#4aa8ff', x, 13, 1, 2);
    if (n > 1) rect(V.glow, 7, top + 2, 2, 1);
    if (n === 3) rect(V.gold, 6, top, 3, 1);
  },
  // Schwarzzelle: schwarzer Pfeiler, im Inneren steht die Ladung.
  coil({ rect, poly, outline }, n) {
    const top = [5, 3, 1, 0][n];
    poly(V.dark, [[2, 31], [4, top + 3], [8, top], [12, top + 3], [14, 31]]);
    poly(V.mid, [[2, 31], [4, top + 3], [8, top], [6, top + 4], [5, 31]]);
    outline();
    rect(LINE, 5, 5, 6, 21);
    rect('#150b28', 6, 6, 4, 19);
    for (const [x, y] of [[7, 9], [8, 13], [7, 17], [8, 21]].slice(0, n + 1)) rect(V.glow, x, y, 1, 3);
    for (const y of [28, 26].slice(0, n ? 2 : 1)) rect(n === 3 ? V.gold : V.violet, 4, y, 8, 1);
    if (n > 1) for (const x of [3, 12]) rect(V.glow, x, 15, 1, 4);
    if (n === 3) for (const x of [4, 11]) rect(V.gold, x, 8, 1, 3);
  },
  // Geheimlager: unscheinbare Halle mit falscher Front, das Tor sitzt an der Seite.
  depot({ rect, poly, outline }, n) {
    const top = [16, 11, 7, 5][n];
    poly(V.dark, [[3, 46], [3, top + 6], [15, top], [28, top + 4], [29, 46]]);
    poly(V.mid, [[3, top + 7], [15, top], [16, 32], [3, 36]]);
    poly(V.edge, [[3, top + 7], [15, top], [15, top + 1.6], [3, top + 8.6]]);
    if (n > 1) poly(V.mid, [[18, top + 2], [23, top - 5], [27, top + 4]]);
    outline();
    // Falsche Fenster, dunkel
    for (const [x, y] of [[6, 38], [11, 38], [6, 42]]) rect(V.black, x, y, 3, 2);
    rect(LINE, 19, 28, 9, 18);
    for (let y = 30; y < 45; y += 3) rect(V.mid, 20, y, 7, 1);
    if (n) {
      rect('#d9953f', 20, 40, 3, 4);
      rect('#c58bff', 24, 41, 3, 3);
    }
    if (n > 1) {
      rect('#7ddc6f', 20, 36, 3, 3);
      rect('#ffe45c', 24, 37, 3, 3);
    }
    for (const [x, y] of [[6, 24], [10, 22], [6, 29]].slice(0, n + 1)) rect(n === 3 ? V.gold : V.violet, x, y, 3, 1);
    if (n === 3) rect(V.gold, 19, 27, 9, 1);
  },
  // Stille Werkstatt: geschlossene Halle, nur Funken in einem Spalt.
  fabricator({ rect, poly, outline }, n) {
    const top = [12, 9, 6, 4][n];
    poly(V.dark, [[3, 46], [4, top + 6], [10, top], [15, top + 7], [21, top], [27, top + 6], [29, 46]]);
    poly(V.mid, [[4, top + 6], [10, top], [12, 34], [3, 38]]);
    poly(V.mid, [[15, top + 7], [21, top], [23, 32], [15, 34]]);
    if (n > 1) for (const x of [6, 24]) rect(V.mid, x, 1, 3, top + 8);
    outline();
    rect(LINE, 7, 37, 18, 6);
    rect('#2b1a45', 8, 38, 16, 4);
    for (const x of [[12], [10, 18], [9, 14, 20], [9, 13, 17, 21]][n]) {
      rect('#ffe45c', x, 39, 2, 2);
      rect(WHITE, x, 39);
    }
    for (const [x, y] of [[8, 22], [19, 22], [8, 28], [19, 28]].slice(0, n + 1)) rect(V.violet, x, y, 4, 2);
    if (n > 1) for (const x of [6, 24]) rect(V.glow, x, 1, 3, 1);
    if (n === 3) {
      rect(V.gold, 7, 36, 18, 1);
      rect(V.gold, 9, top + 1, 2, 1);
      rect(V.gold, 20, top + 1, 2, 1);
    }
  },
  // Dunkelkraftwerk: Kegel und Pfeiler, dazwischen Blitze.
  plasmaplant(g, n) {
    const { rect, poly, outline } = g;
    const top = [11, 6, 3, 2][n];
    poly(V.dark, [[3, 30], [11, top], [18, top], [28, 30]]);
    poly(V.mid, [[3, 30], [11, top], [13, top], [9, 30]]);
    poly(V.dark, [[32, 30], [34, 4], [39, 0], [44, 4], [46, 30]]);
    poly(V.mid, [[32, 30], [34, 4], [39, 0], [36, 6], [35, 30]]);
    outline();
    const crack = [[15, top + 1], [12, top + 8], [16, top + 11], [11, 29], [16, 29], [20, top + 10], [16, top + 7], [17, top + 1]];
    poly('#c98a12', crack);
    poly('#ffe45c', crack.map(([x, y], i) => [x + (i < 4 ? 0.8 : -0.8), y]));
    if (n > 1) poly(WHITE, [[14, top + 10], [16, top + 11], [15, 28], [13, 28]]);
    // Hier steht die Ladung.
    rect(LINE, 36, 5, 6, 21);
    rect('#150b28', 37, 6, 4, 19);
    for (const y of [28, 26].slice(0, n ? 2 : 1)) rect(n === 3 ? V.gold : V.violet, 35, y, 8, 1);
    for (const [x, y] of [[24, 12], [28, 9], [26, 17], [30, 15]].slice(0, n + 1)) {
      rect(V.glow, x, y, 3, 1);
      rect(n === 3 ? WHITE : V.violet, x + 2, y - 1, 1, 2);
    }
    if (n === 3) rect(V.gold, 11, top, 7, 1);
  },
  // Deckadresse: sieht aus wie ein harmloser Schuppen, nur das Dach klappt mit der Stufe auf.
  command({ rect, poly, outline }, n) {
    poly(V.dark, [[5, 30], [5, 15], [26, 14], [27, 30]]);
    poly(V.mid, [[2, 17], [9, 8], [24, 6], [30, 16]]);
    if (n) poly(V.edge, [[13, 9], [17, 0], [19, 8]]);
    outline();
    for (const y of [11, 14]) rect(V.edge, 9 - (y - 11), y, 14 + (y - 11) * 2, 1);
    rect(V.black, 9, 21, 6, 9);
    rect(V.gold, 13, 25);
    rect(LINE, 18, 20, 6, 5);
    rect(n ? V.gold : V.violet, 19, 21, 4, 3);
    rect(LINE, 21, 21, 1, 3);
    if (n) rect(V.glow, 16, 3, 2, 2);
    if (n === 2) {
      for (const x of [4, 27]) rect(V.gold, x, 8, 1, 8);
      rect(V.gold, 6, 29, 20, 1);
    }
  },
  // Wachkeller: Bodentreppe unter einem Dach.
  guard({ rect, poly, outline }, n) {
    poly(V.dark, [[3, 30], [6, 14], [26, 14], [29, 30]]);
    const top = [9, 6, 4, 3][n];
    poly(V.mid, [[3, 17], [12, top], [23, top + 2], [29, 17]]);
    outline();
    poly(LINE, [[8, 30], [10, 18], [22, 18], [24, 30]]);
    for (let i = 0; i < 4; i++) rect(i < n + 1 ? V.violet : V.dark, 11 - Math.floor(i / 2), 19 + i * 3, 10 + (i >> 1) * 2, 1);
    rect(V.edge, 12, top, 10, 1);
    for (const x of n ? [5, 26] : [26]) {
      rect(LINE, x - 1, 19, 3, 5);
      rect(V.gold, x, 20, 1, 3);
    }
    if (n > 2) {
      rect(V.gold, 14, 27, 4, 2);
      for (const x of [9, 22]) rect(V.glow, x, 19, 1, 9);
    }
    if (n > 1) {
      for (const x of [4, 27]) poly(V.edge, [[x - 1, 16], [x + 1, 6], [x + 2, 16]]);
      rect(V.gold, 12, top + 1, 10, 1);
    }
  },
};
