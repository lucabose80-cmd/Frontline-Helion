// Gebäudebilder für Ferron, Vanta und Kael, je Ausbaustufe (n ab 0). Jede Fraktion hat einen eigenen
// Umriss: Ferron Sechsecke und Körbe auf Beinen, Vanta niedrig und schräg, Kael eckig und gestapelt.
// Die Farbe der Aufgabe bleibt überall gleich (orange Glut für Legierung, gelb für Energie, violett für Kristall).

const LINE = '#0a0e17';
const WHITE = '#f2f8ff';

/** Zeichenfläche w × h Grafik-Pixel. outline() zieht die Kontur um alles bisher Gezeichnete. */
function sheet(w, h) {
  const cells = Array(w * h).fill(null);
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x] : null);
  const set = (color, x, y) => {
    // Links und rechts bleiben 2 Pixel frei: Gasse für die Figuren.
    if (x >= 2 && y >= 0 && x < w - 2 && y < h) cells[y * w + x] = color;
  };
  const fill = (color, inside) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x + 0.5, y + 0.5)) set(color, x, y);
  };
  const rect = (color, x, y, rw = 1, rh = 1) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(color, x + i, y + j);
  };
  const oval = (color, cx, cy, rx, ry = rx) => fill(color, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
  const poly = (color, points) =>
    fill(color, (px, py) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[j];
        if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    });
  const hex = (color, cx, cy, r) =>
    poly(color, [[cx - r, cy], [cx - r / 2, cy - r * 0.9], [cx + r / 2, cy - r * 0.9], [cx + r, cy], [cx + r / 2, cy + r * 0.9], [cx - r / 2, cy + r * 0.9]]);
  const outline = () => {
    const solid = (x, y) => get(x, y) && get(x, y) !== LINE;
    const edge = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!get(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) set(LINE, x, y);
  };
  return { cells, rect, oval, poly, hex, outline };
}

// ---------- Ferron: Chrom, dunkles Metall, rote Lichter ----------
const F = { light: '#dbe4f0', mid: '#8595ad', dark: '#3a4152', shell: '#b9a58a', shade: '#6f604c', red: '#ff4040', hole: '#1b1012' };

/** Kleine Drohne, die um das Gebäude schwebt. */
function drone({ rect }, x, y) {
  rect(LINE, x - 1, y - 1, 6, 5);
  rect(F.shell, x, y, 4, 3);
  rect(F.red, x + 1, y + 1, 2, 1);
}

/** Wabenzelle mit Rand und Füllung. */
function cell({ hex }, cx, cy, r, fillColor, heart) {
  hex(LINE, cx, cy, r + 1);
  hex(F.mid, cx, cy, r);
  hex(fillColor, cx, cy, r - 1.2);
  if (heart) hex(heart, cx, cy, r - 2.8);
}

const FERRON = {
  core(g, n) {
    const { rect, oval, outline } = g;
    const r = [8.5, 10.5, 12, 13][n];
    for (const x of [16 - r * 0.75, 16 - r * 0.3, 16 + r * 0.2, 16 + r * 0.65]) rect(F.dark, Math.round(x), 20, 2, 11);
    oval(F.shade, 16, 16, r, r * 0.9);
    oval(F.shell, 15, 14.5, r * 0.8, r * 0.68);
    for (const x of [[15], [12, 19], [9, 15, 21], [7, 12, 19, 24]][n]) rect(F.mid, x, 0, 1, 9);
    outline();
    for (const x of [[15], [12, 19], [9, 15, 21], [7, 12, 19, 24]][n]) rect(F.red, x, 0, 1, 2);
    // Waben über den ganzen Korb
    for (let row = 0, y = 4; y < 27; y += 4, row++) {
      for (let x = 4 + (row % 2) * 3; x < 27; x += 6) {
        if (((x + 1.5 - 16) / (r - 2)) ** 2 + ((y + 1 - 16) / (r * 0.9 - 2)) ** 2 > 1) continue;
        rect(F.hole, x, y, 4, 2);
        if (n > 1 || (x + y) % 5 < 2) rect(F.red, x + 1, y, 2, 1);
      }
    }
    const eye = [3, 3.5, 4.5, 5.5][n];
    oval(LINE, 16, 16, eye + 1.5);
    oval(F.red, 16, 16, eye);
    oval(n > 1 ? '#ffd0a0' : '#ff8a70', 16, 16, eye * 0.5);
    if (n === 3) for (const [x, y] of [[4, 2], [24, 4], [3, 25], [25, 26]]) drone(g, x, y);
  },
  // Drohnenstock: Bienenkorb aus Ringen mit Fluglöchern.
  hive(g, n) {
    const { rect, outline } = g;
    const widths = [[12, 18, 20, 20], [10, 16, 20, 22, 22], [10, 16, 20, 24, 24, 22], [12, 18, 22, 24, 24, 24, 22]][n];
    const top = 30 - widths.length * 4;
    widths.forEach((w, i) => {
      rect(F.shade, 16 - w / 2, top + i * 4, w, 4);
      rect(F.shell, 16 - w / 2, top + i * 4, w - 3, 2);
    });
    if (n) rect(F.mid, 15, Math.max(0, top - 4), 2, 4);
    outline();
    widths.forEach((w, i) => {
      if (i === 0) return;
      for (let x = 16 - w / 2 + 2 + (i % 2) * 2; x < 16 + w / 2 - 3; x += 6) {
        rect(F.hole, x, top + i * 4 + 1, 3, 2);
        if (n > 1 || (x + i) % 3 === 0) rect(F.red, x + 1, top + i * 4 + 1);
      }
    });
    if (n > 1) for (const [x, y] of [[3, 3], [25, 5], [3, 12], [25, 14]].slice(0, n === 3 ? 4 : 2)) drone(g, x, y);
  },
  // Fräsdrohne: Drohne auf drei Beinen, darunter der Fräskopf.
  drill({ rect, hex, poly, outline }, n) {
    const y = [7, 6, 5, 5][n];
    rect('#6b748a', 3, 14, 10, 1);
    for (const x of [3, 12]) rect(F.dark, x, y + 1, 1, 14 - y);
    hex(F.mid, 8, y, [3.6, 4.6, 5, 5.4][n]);
    poly(F.light, [[6, y + 3], [10, y + 3], [8, 14]]);
    if (n > 1) for (const x of [3, 11]) rect(F.shell, x, y - 4, 2, 4);
    outline();
    hex(F.light, 7.5, y - 1, [1.8, 2.4, 2.8, 3][n]);
    rect(F.red, 7, y - 1, 2, n > 1 ? 2 : 1);
    if (n > 1) for (const x of [3, 12]) rect(F.red, x, y - 4);
    for (let i = y + 4; i < 13; i += 2) rect(F.dark, 7, i, 2, 1);
    if (n === 3) rect('#ffd0a0', 7, 12, 2, 2);
    rect('#c58bff', 4, 13, 2, 2);
    if (n) rect('#c58bff', 10, 13, 2, 2);
    rect('#ecd6ff', 4, 13);
  },
  // Schmelzwabe: bis zu sieben Zellen voller Glut.
  smelter(g, n) {
    const cells = [[16, 20], [8.5, 15.5], [23.5, 15.5], [16, 11], [8.5, 24.5], [23.5, 24.5], [16, 28.5]];
    const used = cells.slice(0, [3, 4, 6, 6][n]).map(([x, y]) => [x, y + (n > 1 ? -1 : 2)]);
    if (n > 1) used.push([16, 27.5]);
    for (const [x, y] of used) if (y < 30) cell(g, x, Math.min(y, 26.5), 4.6, '#b8321f', '#ff7a1a');
    for (const [x, y] of used.slice(0, [1, 2, 4, 7][n])) g.hex('#ffe45c', x, Math.min(y, 26.5), n === 3 ? 2.2 : 1.6);
    if (n === 3) for (const [x, y] of used) g.rect(WHITE, Math.floor(x) - 1, Math.floor(Math.min(y, 26.5)) - 1, 2, 2);
    if (n > 1) for (const x of [7, 24]) {
      g.rect(LINE, x - 1, 1, 3, 9);
      g.rect(F.mid, x, 1, 1, 9);
      g.rect('#ff9a2e', x, 0, 1, 2);
    }
  },
  // Reaktorzelle: Sechseck mit gelbem Kern und Kabeln.
  reactor({ rect, hex, outline }, n) {
    const r = [9, 11, 12.5, 13][n];
    for (const [x, y, w, h] of [[3, 16, 26, 2], [10, 3, 2, 27], [20, 3, 2, 27]].slice(0, n ? 3 : 1)) rect(F.dark, x, y, w, h);
    hex(F.mid, 16, 16.5, r);
    outline();
    hex(F.light, 15.5, 15.5, r - 1.5);
    hex(F.dark, 16, 16.5, r - 2.5);
    hex('#c98a12', 16, 16.5, r - 4.5);
    hex('#ffe45c', 16, 16.5, r - 6);
    if (n) hex(WHITE, 16, 16.5, [0, 2, 3, 5][n]);
    if (n > 1) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [-0.5, -0.9], [0.5, -0.9], [-0.5, 0.9], [0.5, 0.9]]) {
        const [x, y] = [Math.round(16 + dx * (r - 1.5)), Math.round(16.5 + dy * (r - 1.5))];
        rect(LINE, x - 2, y - 2, 4, 4);
        rect(n === 3 ? '#ffd0a0' : F.red, x - 1, y - 1, 2, 2);
      }
    }
  },
  // Gewitterzelle: Reaktorwabe, daneben die Funkenspinne auf vier Beinen.
  plasmaplant(g, n) {
    const { rect, oval, poly, hex, outline } = g;
    const r = [9, 11, 12, 12.5][n];
    rect(F.dark, 14, 18, 22, 3);
    hex(F.mid, 16, 17, r);
    for (const [a, b] of [[27, 30], [44, 41]]) poly(F.dark, [[a, 30], [a + 2, 30], [b + 6 * Math.sign(36 - a), 14], [b + 4 * Math.sign(36 - a), 14]]);
    for (const x of [30, 40]) rect(F.dark, x, 14, 2, 16);
    oval(F.shade, 36, 11, 7, 6);
    oval(F.shell, 35, 10, 5, 4);
    outline();
    hex(F.dark, 16, 17, r - 2);
    hex('#c98a12', 16, 17, r - 4);
    hex('#ffe45c', 16, 17, r - 5.5);
    if (n) hex(WHITE, 16, 17, [0, 2, 3, 4.5][n]);
    // Die Spule zwischen den Beinen, dort steht die Ladung.
    rect(LINE, 34, 10, 6, 18);
    rect('#1a1230', 35, 11, 4, 16);
    for (const y of [[20], [15, 21], [13, 18, 23], [13, 18, 23]][n]) {
      rect(LINE, 32, y - 1, 10, 4);
      rect(n === 3 ? '#ffd0a0' : F.red, 33, y, 8, 2);
    }
    rect(F.red, 32, 8, 2, 2);
    rect(F.red, 38, 8, 2, 2);
    if (n > 1) for (const [x, y] of [[31, 3], [41, 3], [28, 7], [44, 8], [33, 1], [39, 1]]) rect(n === 3 ? WHITE : F.red, x, y, 1, 2);
    if (n === 3) for (const [x, y] of [[4, 2], [22, 27]]) drone(g, x, y);
  },
  // Stachelkugel: je Stufe mehr Stacheln.
  turret({ rect, oval, poly, outline }, n) {
    for (const x of [4, 11]) rect(F.dark, x, 11, 1, 4);
    const spikes = [[[8, 0], [6.5, 6], [9.5, 6]], [[3, 3], [4, 9], [8, 5]], [[13, 3], [12, 9], [8, 5]], [[2.5, 10], [6, 7], [6, 11]], [[13.5, 10], [10, 7], [10, 11]]];
    for (const points of spikes.slice(0, [1, 3, 5][n])) poly(F.light, points);
    oval(F.mid, 8, 9, [3.4, 4, 4.4][n]);
    outline();
    oval(F.light, 7.2, 8.2, 2);
    rect(LINE, 6, 9, 5, 3);
    rect(F.red, 7, 10, 3, 1);
    if (n === 2) for (const [x, y] of [[7, 0], [3, 4], [12, 4]]) rect(F.red, x, y, 1, 2);
  },
};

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

const VANTA = {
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
};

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

const KAEL = {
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
};

const FACTION_ART = { ferron: FERRON, vanta: VANTA, kael: KAEL };

/** Zellen (Farbe oder null) eines Gebäudebilds, null ohne eigenes Bild. w, h in Grafik-Pixeln. */
export function factionPixels(look, type, stage, w, h) {
  const draw = FACTION_ART[look]?.[type];
  if (!draw) return null;
  const g = sheet(w, h);
  draw(g, stage);
  return g.cells;
}
