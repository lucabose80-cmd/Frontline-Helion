import { LINE, WHITE } from './sheet.js';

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

export const FERRON = {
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
  // Stachelturm: eine Kugel auf einem dünnen Bein, rundum gespickt.
  plasma({ rect, oval, poly, outline }, n) {
    const cy = [8, 7, 7, 7][n];
    rect(F.dark, 7, 9, 2, 6);
    rect(F.dark, n > 1 ? 4 : 5, 14, n > 1 ? 8 : 6, 1);
    const r = [3, 3.4, 3.6, 4][n];
    const count = [5, 7, 8, 10][n];
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      const reach = i % 2 && n < 3 ? 5.4 : 6.6;
      poly(F.light, [[8 + x * reach, cy + y * reach], [8 - y * 1.4 + x * 2, cy + x * 1.4 + y * 2], [8 + y * 1.4 + x * 2, cy - x * 1.4 + y * 2]]);
    }
    oval(F.shell, 8, cy, r);
    outline();
    oval(F.shade, 8.6, cy + 0.8, r - 0.8);
    oval(F.shell, 7.6, cy - 0.4, r - 1);
    rect(LINE, 6, cy - 1, 4, 3);
    rect(F.red, n ? 6 : 7, cy, n ? 4 : 2, 1);
    if (n > 1) rect('#ffd0a0', 7, cy, 2, 1);
    if (n === 3) for (const [x, y] of [[7, 0], [2, 7], [13, 7]]) rect(F.red, x, y, 1, 2);
  },
  // Kleiner Stock auf einer Kachel.
  habitat({ rect, outline }, n) {
    const widths = [[6, 10], [6, 10, 12], [4, 8, 12, 12], [6, 10, 12, 12]][n];
    const top = 15 - widths.length * 3;
    widths.forEach((w, i) => {
      rect(F.shade, 8 - w / 2, top + i * 3, w, 3);
      rect(F.shell, 8 - w / 2, top + i * 3, w - 2, 1);
    });
    if (n) rect(F.mid, 7, Math.max(0, top - 2), 1, 2);
    outline();
    widths.forEach((w, i) => {
      for (let x = 9 - w / 2 + (i % 2); x < 7 + w / 2; x += 4) {
        rect(F.hole, x, top + i * 3 + 1, 2, 1);
        if (n > 1 || i % 2) rect(F.red, x, top + i * 3 + 1);
      }
    });
    if (n === 3) rect('#ffd0a0', 7, top - 1);
  },
  // Vier Zellen gehen in einem großen Stock auf.
  arcology(g, n) {
    FERRON.hive(g, n);
  },
  // Nährwabe: eine große grüne Zelle, je Stufe mehr kleine daneben.
  hydro(g, n) {
    const { rect } = g;
    for (const x of [9, 21]) rect(F.dark, x, 22, 2, 9);
    const small = [[7, 7.5], [25, 24], [25, 7.5], [7, 24]].slice(0, n + 1);
    for (const [x, y] of small) cell(g, x, y, 4.4, '#1f5a34', '#7ddc6f');
    cell(g, 16, 16, [7.5, 8.5, 9, 9.5][n], '#1f5a34', '#3fae55');
    for (const [x, y] of [[12, 13], [17, 11], [18, 18], [13, 19], [15, 15]].slice(0, n + 2)) {
      rect('#7ddc6f', x, y, 3, 2);
      rect('#c9f7b0', x, y);
    }
    if (n === 3) for (const [x, y] of small) rect('#ffd0a0', Math.floor(x) - 1, Math.floor(y) - 1, 2, 2);
  },
  // Tauzelle: blaue Wabe auf Beinen.
  recycler(g, n) {
    for (const x of [5, 10]) g.rect(F.dark, x, 11, 1, 4);
    if (n > 1) cell(g, 11, 4, 2.6, '#2a6fd0');
    cell(g, n > 1 ? 7 : 8, [9, 8, 9, 9][n], [3.8, 4.4, 4, 4.2][n], '#1d5fae', '#4aa8ff');
    g.rect('#c8ecff', n > 1 ? 5 : 6, 7, 2, 1);
    if (n > 1) g.rect('#9fdcff', 10, 3, 2, 2);
    if (n === 3) g.rect(F.red, 7, 1, 2, 1);
  },
  // Saugrüssel: Drohne über dem Wasser, der Schlauch hängt hinein.
  pump({ rect, oval, outline }, n) {
    for (const x of [[7], [5, 9], [5, 9], [4, 7, 10]][n]) rect('#2a6fd0', x, 7, 2, 8);
    oval(F.shade, 8, 5, [4, 4.6, 5, 5.5][n], [3, 3.4, 4, 4.5][n]);
    oval(F.shell, 7, 4, 3, 2);
    outline();
    for (const x of [[7], [5, 9], [5, 9], [4, 7, 10]][n]) for (let y = 9; y < 15; y += 3) rect('#9fdcff', x, y, 2, 1);
    rect(F.red, 7, 5, 2, 1);
    if (n > 1) for (const x of [3, 12]) rect(F.light, x, 4, 1, 2);
    if (n === 3) rect('#ffd0a0', 7, 2, 2, 1);
  },
  // Funkenspinne: Spule auf vier Beinen, in der Mitte steht die Ladung.
  coil({ rect, oval, poly, outline }, n) {
    for (const [a, b] of [[2, 6], [12, 8]]) poly(F.dark, [[a, 31], [a + 2, 31], [b + 2, 18], [b, 18]]);
    rect(F.dark, 3, 12, 1, 14);
    rect(F.dark, 12, 12, 1, 14);
    oval(F.shade, 8, 5, 5.5, 4.5);
    oval(F.shell, 7, 4, 3.5, 2.5);
    outline();
    rect(LINE, 5, 5, 6, 21);
    rect('#1a1230', 6, 6, 4, 19);
    for (const y of [[21], [14, 21], [10, 16, 22], [9, 13, 17, 21]][n]) {
      rect(LINE, 3, y - 1, 10, 4);
      rect(n === 3 ? '#ffd0a0' : F.red, 4, y, 8, 2);
    }
    rect(F.red, 5, 3, 2, 1);
    rect(F.red, 9, 3, 2, 1);
    if (n > 1) for (const [x, y] of [[3, 0], [12, 0], [2, 3], [13, 3]]) rect(n === 3 ? WHITE : F.red, x, y, 1, 2);
  },
  // Speicherwaben: Wand aus Sechsecken, volle leuchten.
  depot(g, n) {
    const rows = [3, 4, 5, 5][n];
    for (const x of [5, 25]) g.rect(F.dark, x, 40, 2, 7);
    const full = ['#ff7a1a', '#c58bff', '#7ddc6f', '#4aa8ff', '#ffe45c'];
    let count = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < 3; col++) {
        const [x, y] = [8 + col * 8, 41 - row * 8.4 - (col % 2) * 4.2];
        if (y < 5) continue;
        const lit = (row * 3 + col * 2) % 5 < n + 1;
        cell(g, x, y, 4.4, lit ? '#3b2a22' : F.hole, lit ? full[count++ % 5] : null);
      }
    }
    if (n > 1) for (const x of [4, 27]) g.rect(F.mid, x, 1, 1, 8);
    if (n === 3) for (const x of [4, 27]) g.rect(F.red, x, 0, 1, 2);
  },
  // Serienbau: Greifarme setzen auf einer Wabenplatte Drohnen zusammen.
  fabricator(g, n) {
    const { rect, oval, hex, outline } = g;
    hex(F.dark, 16, 33, 13);
    hex(F.mid, 16, 32, 12);
    for (const x of n ? [4, 26] : [4]) rect(F.shade, x, 8, 3, 24);
    rect(F.shade, 4, 6, n ? 25 : 14, 3);
    outline();
    hex(F.dark, 16, 32, 10);
    hex('#241a22', 16, 32, 8.5);
    for (const x of [[12], [10, 20], [8, 15, 22], [8, 15, 22]][n]) {
      rect(LINE, x - 1, 8, 4, 12);
      rect(F.light, x, 8, 2, 10);
      rect(n > 1 ? '#ffe45c' : F.red, x, 18, 2, 2);
    }
    // Die Drohne in der Mitte wird je Stufe größer.
    oval(LINE, 16, 32, 4.5 + n, 3.5 + n * 0.7);
    oval(F.shell, 16, 32, 3.5 + n, 2.5 + n * 0.7);
    rect(F.red, 15, 32, 2, n > 1 ? 2 : 1);
    if (n > 1) for (const [x, y] of [[4, 40], [24, 40]]) drone(g, x, y);
    if (n === 3) rect(F.red, 5, 6, 23, 1);
  },
  // Schwarmknoten: kleiner Korb mit Antennen, sitzt auf einer Sechseckplatte.
  command(g, n) {
    const { rect, oval, hex, outline } = g;
    hex(F.dark, 16, 20, 12);
    const r = [7, 8.5, 9.5][n];
    oval(F.shade, 16, 17, r, r * 0.9);
    oval(F.shell, 15, 15.5, r * 0.75, r * 0.65);
    const masts = [[11, 20], [8, 15, 22], [6, 12, 19, 25]][n];
    for (const x of masts) rect(F.mid, x, 1, 1, 11);
    outline();
    for (const x of masts) rect(F.red, x, 0, 1, 2);
    for (const [x, y] of [[10, 13], [18, 12], [9, 19], [20, 19], [14, 22]]) {
      rect(F.hole, x, y, 3, 2);
      if (n) rect(F.red, x + 1, y);
    }
    oval(LINE, 16, 17, 3.5);
    oval(n === 2 ? '#ffd0a0' : F.red, 16, 17, 2.2);
    if (n === 2) for (const [x, y] of [[3, 25], [25, 25]]) drone(g, x, y);
  },
  // Landewaben, von denen die Streifendrohnen starten.
  guard(g, n) {
    const { rect } = g;
    rect(F.dark, 15, 8, 2, 22);
    const pads = [[9, 21], [23, 21], [16, 10]];
    for (const [x, y] of pads) cell(g, x, y, 6, F.hole, F.dark);
    for (const [x, y] of pads.slice(0, n + 1)) {
      drone(g, x - 2, y - 2);
      rect(F.light, x - 4, y - 1, 1, 1);
      rect(F.light, x + 3, y - 1, 1, 1);
    }
    if (n > 1) for (const [x, y] of pads) rect('#ffd0a0', x - 1, y + 3, 2, 1);
    if (n > 2) for (const [x, y] of [[4, 11], [24, 11], [14, 26]]) drone(g, x, y);
  },
  // Schmelzstock: doppelter Wabenblock, die Glut wandert hindurch.
  megasmelter(g, n) {
    const { rect } = g;
    for (const x of [8, 30, 52]) rect(F.dark, x, 22, 3, 9);
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row < (n ? 3 : 2); row++) {
        const [x, y] = [8 + col * 8, 25 - row * 8.4 - (col % 2) * 4];
        if (y < 5.4) continue;
        const hot = (col + row * 2) % 4 <= n;
        cell(g, x, y, 4.5, '#b8321f', hot ? '#ffe45c' : '#ff7a1a');
        if (n === 3 && hot) rect(WHITE, x - 1, Math.floor(y) - 1, 2, 2);
      }
    }
    if (n > 1) for (const x of [15, 47]) {
      rect(LINE, x - 1, 0, 4, 6);
      rect(F.mid, x, 0, 2, 5);
      rect('#ff9a2e', x, 0, 2, 2);
    }
  },
};
