import { grid } from '../siteArt.js';

// Kreaturen von der Seite, Blick nach rechts, im Raster des Nests (16 Grafik-Pixel je Kachel).

const LINE = '#0a0e17';
const SHADOW = '#05070d';
const BONE = '#f4e3d0';
const ACID = ['#7f9e2f', '#c9e86a', '#f6ffd0'];

/** Farben: d dunkel, m mittel, l hell, h Glanz, f hintere Beine, e Auge. */
const CHITIN = { d: '#6d2449', m: '#a53a63', l: '#d35a7c', h: '#ffc2d0', f: '#4a1736', e: '#ffd27a' };
const HIDE = { d: '#6d1f2c', m: '#8e2433', l: '#c22f3f', h: '#ff5a5a', f: '#4d101c', e: '#ffe45c' };
/** Die Anführer tragen als Einzige Gold und Knochenweiß, damit man sie sofort findet. */
const GOLD = { d: '#8a5214', m: '#d1902a', l: '#ffd34d', h: '#fff6c2', f: '#55300f', e: '#ff4d6d' };
const PALE = { d: '#74625f', m: '#b3a196', l: '#e9ddcf', h: '#ffffff', f: '#4a3d40', e: '#ff4040' };

function pen(size) {
  const g = grid(size);
  /** Linienzug, w breit. */
  const line = (color, points, w = 1) => {
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
      for (let k = 0; k <= n; k++) g.rect(color, Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n), w, w);
    }
  };
  return { ...g, line };
}

/** Gegliederte Insektenbeine: [Hüfte x, y, Knie dx, dy, Fuß dx]. s hebt jedes zweite. */
function insectLegs(p, color, legs, foot, s, w = 1) {
  legs.forEach(([x, y, kx, ky, fx], i) => {
    const lift = s && i % 2 === (s > 0 ? 0 : 1) ? 2 : 0;
    p.line(color, [[x, y], [x + kx, y + ky - lift], [x + fx + (lift ? 1 : 0), foot - lift]], w);
  });
}

function eye(p, c, x, y, sleep) {
  if (sleep) return p.rect(LINE, x, y + 1, 2, 1);
  p.rect(c.e, x, y, 2, 2);
  p.set('#ffffff', x, y);
  p.set('#ff7a1a', x + 1, y + 1);
}

/** Ein Gifttropfen mit Glanz und dunkler Kante. */
function drop(p, x, y) {
  p.set(LINE, x, y - 2);
  p.rect(LINE, x - 1, y - 1, 3, 1); p.rect(ACID[0], x, y - 1, 1, 1);
  p.rect(LINE, x - 2, y, 5, 2); p.rect(ACID[1], x - 1, y, 3, 2);
  p.rect(LINE, x - 1, y + 2, 3, 1);
  p.set(ACID[2], x - 1, y);
}

export const BEASTS = {
  // ---- Schwarm: Insekten aus dem Chitin des Nests
  hetzer: {
    size: 24, c: CHITIN,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 2 : 0;
      p.oval(SHADOW, 12, 21.5, 11, 2);
      if (!sleep) insectLegs(p, c.f, [[10, 14, -3, -7, -5], [14, 14, 5, -7, 8]], 19, -s);
      // Flacher Leib, hinten mit Dornen
      p.oval(c.d, 7, 15 + z, 5, 3.4);
      p.oval(c.m, 7, 14 + z, 4, 2.4);
      p.oval(c.l, 6, 13 + z, 2.2, 1.2);
      p.oval(c.m, 13, 15 + z, 3, 2.4);
      const b = z + (bite ? 2 : 0);
      p.oval(c.m, 17.5, 15 + b, 3.4, 2.8);
      p.oval(c.l, 17, 13.8 + b, 2.4, 1.3);
      // Kieferzangen
      p.line(BONE, [[20, 15 + b], [22, 16 + b], [21, 19 + b]]);
      if (!sleep) insectLegs(p, c.l, [[9, 15, -6, -6, -8], [13, 15, 2, -8, 4]], 21, s);
      else for (const x of [3, 10, 16]) p.line(c.l, [[x, 20], [x + 2, 16], [x + 4, 20]]);
      p.outline();
      p.set(c.h, 5, 12 + z); p.set(c.h, 16, 13 + b);
      eye(p, c, 17, 14 + b, sleep);
    },
  },
  speier: {
    size: 24, c: CHITIN,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 3 : 0;
      p.oval(SHADOW, 12, 21.5, 10, 2);
      if (!sleep) insectLegs(p, c.f, [[8, 16, -3, -2, -4], [12, 16, 1, -1, 2], [15, 16, 3, -2, 5]], 20, -s);
      // Giftblase
      p.oval(ACID[0], 7.5, 9 + z, 7, 6.5);
      p.oval(ACID[1], 7, 8 + z, 5.5, 5);
      p.oval(ACID[2], 5, 6 + z, 1.8, 1.4);
      p.poly(c.d, [[3, 14 + z], [13, 11 + z], [17, 13 + z], [16, 18 + z], [6, 18 + z]]);
      p.poly(c.m, [[5, 14 + z], [13, 12 + z], [16, 13 + z], [15, 16 + z], [7, 16 + z]]);
      const b = z + (bite ? 2 : 0);
      p.oval(c.m, 17.5, 13 + b, 4, 3.5);
      p.oval(c.l, 17, 12 + b, 3, 2);
      p.line(c.l, [[21, 13 + b], [22, 13 + b]], 2);
      if (!sleep) insectLegs(p, c.l, [[7, 17, -2, -1, -3], [11, 17, 0, -1, 0], [15, 17, 2, -1, 3]], 21, s);
      p.outline();
      // Rippen über der Blase
      p.line(c.d, [[4, 14 + z], [2, 10 + z], [4, 5 + z]]);
      p.line(c.d, [[9, 13 + z], [9, 7 + z], [8, 3 + z]]);
      p.set(ACID[2], 11, 8 + z); p.set(ACID[0], 6, 11 + z);
      p.set(c.h, 16, 11 + b); p.set(c.h, 8, 14 + z);
      eye(p, c, 18, 11 + b, sleep);
      if (!sleep) drop(p, 22, 17 + (s ? 1 : 0) + b - z);
    },
  },
  panzer: {
    size: 24, c: CHITIN,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 2 : 0;
      p.oval(SHADOW, 12, 21.5, 11, 2);
      if (!sleep) insectLegs(p, c.f, [[6, 17, -1, 1, -2], [11, 17, 1, 1, 1], [15, 17, 2, 1, 3]], 20, -s, 2);
      const b = z + (bite ? 1 : 0);
      // Horn und Kopf
      p.poly(c.m, [[15, 12 + b], [20, 12 + b], [22, 16 + b], [19, 19 + b], [14, 18 + b]]);
      p.poly(BONE, [[19, 13 + b], [23, 6 + b], [24, 7 + b], [22, 15 + b]]);
      // Panzer
      p.poly(c.d, [[1, 18 + z], [1, 12 + z], [4, 7 + z], [9, 4 + z], [14, 6 + z], [17, 11 + z], [17, 18 + z]]);
      p.poly(c.m, [[2, 15 + z], [3, 10 + z], [6, 7 + z], [9, 5 + z], [13, 7 + z], [15, 11 + z], [15, 15 + z]]);
      p.poly(c.l, [[4, 11 + z], [6, 8 + z], [9, 6 + z], [12, 8 + z], [11, 10 + z], [6, 12 + z]]);
      for (const [x, y] of [[3, 7], [8, 3], [14, 5]]) p.poly(c.h, [[x - 1.5, y + 2 + z], [x, y - 2 + z], [x + 2, y + 2 + z]]);
      if (!sleep) insectLegs(p, c.d, [[4, 18, 0, 0, 0], [9, 18, 0, 0, 0], [14, 18, 0, 0, 1]], 20, s, 2);
      p.outline();
      p.line(LINE, [[7, 6 + z], [6, 11 + z], [7, 17 + z]]);
      p.line(LINE, [[12, 7 + z], [12, 12 + z], [13, 17 + z]]);
      p.line(c.f, [[2, 16 + z], [16, 16 + z]]);
      p.rect(c.h, 5, 9 + z, 1, 1); p.rect(c.h, 9, 7 + z, 2, 1);
      eye(p, c, 18, 14 + b, sleep);
    },
  },
  stecher: {
    size: 24, c: CHITIN, flies: true,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 5 : 0;
      p.oval(SHADOW, 12, 22, 7, 1.9);
      const up = !sleep && s >= 0;
      p.poly('#8a6f9e', up ? [[13, 8], [15, 0], [20, 0], [20, 3], [15, 9]] : [[12, 9 + z], [4, 3 + z], [1, 4 + z], [3, 8 + z], [11, 11 + z]]);
      // Hinterleib, nach unten gekrümmt, mit Stachel
      p.oval(c.d, 6, 13 + z, 5, 4.2);
      p.oval(c.m, 6, 12 + z, 4, 3);
      if (sleep) p.line(BONE, [[1, 19], [0, 20]]);
      else { p.poly(c.d, [[2, 14], [8, 15], [6, 19]]); p.line(BONE, [[6, 18], [8, 21]]); }
      p.oval(c.m, 13, 10 + z, 3.6, 3.2);
      p.oval(c.l, 13, 9 + z, 2.6, 1.6);
      const b = z + (bite ? 2 : 0);
      p.oval(c.m, 19, 11 + b, 3.6, 3.4);
      p.oval(c.l, 18.5, 9.5 + b, 2.4, 1.5);
      if (!sleep) { p.line(c.d, [[12, 13], [14, 16], [12, 18]]); p.line(c.d, [[15, 13], [18, 16], [16, 18]]); }
      p.poly('#d9c2ee', up ? [[11, 9], [4, 2], [5, 0], [10, 0], [14, 8]] : [[14, 9 + z], [6, 6 + z], [1, 9 + z], [3, 12 + z], [11, 12 + z]]);
      p.outline();
      if (up) { p.line('#ffffff', [[6, 1], [11, 7]]); p.line('#8a6f9e', [[9, 1], [12, 7]]); }
      else { p.line('#ffffff', [[4, 8 + z], [11, 9 + z]]); p.line('#8a6f9e', [[4, 10 + z], [10, 11 + z]]); }
      // Gift sammelt sich am Stachel
      if (!sleep) drop(p, 8, up ? 21 : 22);
      eye(p, c, 19, 10 + b, sleep);
      p.line(BONE, [[21, 14 + b], [22, 15 + b]]);
    },
  },
  // Die goldene Königin: Fächerkrone, Flügel und zwei erhobene Sicheln.
  sichel: {
    size: 48, c: GOLD,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 7 : 0;
      p.oval(SHADOW, 23, 44, 21, 3.4);
      if (!sleep) insectLegs(p, c.f, [[14, 31, -6, -6, -9], [21, 31, 2, -7, 3], [26, 30, 7, -7, 12]], 42, -s, 2);
      // Flügel, angelegt
      const flap = sleep ? 5 : s;
      p.poly('#a53a63', [[25, 19 + z], [14, 8 + flap + z], [3, 6 + flap + z], [6, 13 + z], [20, 24 + z]]);
      p.poly('#ff8fb0', [[25, 20 + z], [13, 11 + flap + z], [1, 12 + flap + z], [5, 18 + z], [19, 26 + z]]);
      // Hinterleib in Ringen
      p.poly(c.d, [[22, 23 + z], [13, 18 + z], [4, 19 + z], [0, 26 + z], [4, 33 + z], [14, 36 + z], [25, 34 + z]]);
      p.poly(c.m, [[21, 24 + z], [13, 19 + z], [5, 20 + z], [2, 26 + z], [7, 31 + z], [20, 32 + z]]);
      p.poly(c.l, [[19, 24 + z], [13, 20 + z], [6, 21.5 + z], [4, 25 + z], [12, 26 + z]]);
      // Hintere Sichel
      if (!sleep) p.poly('#c9b39d', [[31, 23], [37, 8], [44, 14], [46, 25], [40, 17], [35, 26]]);
      // Oberkörper
      p.poly(c.m, [[19, 34 + z], [20, 23 + z], [25, 15 + z], [32, 16 + z], [31, 26 + z], [26, 35 + z]]);
      p.poly(c.l, [[22, 25 + z], [26, 16 + z], [30, 17 + z], [26, 26 + z]]);
      const b = z + (bite ? 4 : 0);
      // Fächerkrone
      for (const [x, y] of [[17, 7], [20, 2], [26, 0], [32, 1], [36, 4]]) {
        p.poly(c.l, [[24, 12 + b], [x - 0.6, y + b], [x + 1.4, y + b], [31, 12 + b]]);
      }
      p.poly(c.m, [[23, 11 + b], [31, 8 + b], [39, 13 + b], [36, 18 + b], [25, 17 + b]]);
      p.poly(c.l, [[25, 11 + b], [31, 9 + b], [36, 12.5 + b], [27, 13 + b]]);
      if (!sleep) insectLegs(p, c.d, [[12, 33, -5, -4, -7], [19, 34, -2, -2, -2], [25, 33, 4, -4, 6]], 43, s, 2);
      p.poly(BONE, sleep ? [[24, 37], [36, 38], [42, 44], [29, 42]] : [[24, 24], [32, 15 - s], [41, 20 - s], [44, 36 - s], [37, 25 - s], [31, 25], [26, 28]]);
      p.outline();
      for (const x of [8, 13, 18]) { p.line(c.f, [[x, 19 + z], [x - 1, 26 + z], [x, 34 + z]]); p.rect(c.h, x + 1, 21 + z, 2, 1); }
      p.line('#ffd6e2', [[5, 13 + flap + z], [18, 21 + z]]); p.line('#ffd6e2', [[5, 16 + z], [17, 24 + z]]);
      for (const [x, y] of [[17, 7], [20, 2], [26, 0], [32, 1], [36, 4]]) p.rect('#ff4d6d', x, y + b + 1, 1, 2);
      for (const y of [20, 24, 28]) { p.rect('#ff4d6d', 26 - Math.floor((y - 20) / 4), y + z, 3, 2); p.set('#ffd6e2', 26 - Math.floor((y - 20) / 4), y + z); }
      if (!sleep) p.line('#ffffff', [[33, 17 - s], [40, 21 - s], [42, 30 - s]]);
      eye(p, { ...c, e: '#ff4d6d' }, 31, 12 + b, sleep); if (!sleep) p.rect('#ff4d6d', 28, 12 + b, 2, 1);
      p.line(BONE, [[36, 17 + b], [38, 20 + b]], 1); p.line(BONE, [[32, 18 + b], [33, 21 + b]]);
    },
  },
  // Skorpion: gepanzert, Scheren vorn, der Giftstachel ragt über den Kopf.
  skorpion: {
    size: 40, c: CHITIN,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 4 : 0;
      p.oval(SHADOW, 19, 36.5, 19, 3);
      if (!sleep) insectLegs(p, c.f, [[11, 27, -4, -7, -7], [16, 27, 0, -8, -1], [21, 27, 5, -7, 7]], 34, -s, 2);
      // Schwanz in Gliedern, im Bogen nach vorn
      const strike = bite ? 4 : 0;
      const tail = [[7, 24, 4.6], [3.8, 18.5, 3.8], [4.5, 12.5, 3.5], [8.5, 7.5, 3.3], [14.5, 5, 3.1]];
      for (const [x, y, r] of tail) { p.oval(c.d, x, y + z, r, r); p.oval(c.m, x - 0.4, y - 0.6 + z, r - 1, r - 1.2); }
      if (bite) p.oval(c.d, 18, 6 + z, 3, 2.6);
      p.oval(ACID[0], 20 + strike, 6 + strike / 2 + z, 4, 3.4);
      p.oval(ACID[1], 19.5 + strike, 5.4 + strike / 2 + z, 3, 2.4);
      p.poly(BONE, [[22 + strike, 5 + strike / 2 + z], [27 + strike, 9 + strike + z], [28 + strike, 14 + strike + z], [24 + strike, 9.5 + strike / 2 + z]]);
      // Leib aus Platten
      p.oval(c.d, 15, 26 + z, 11.5, 6.5);
      p.oval(c.m, 15, 24.5 + z, 10.5, 5);
      p.oval(c.l, 13, 22.5 + z, 7, 2.4);
      const b = z + (bite ? 1 : 0);
      p.oval(c.m, 26, 26 + b, 5.5, 4.6);
      p.oval(c.l, 25.5, 24 + b, 4, 2);
      if (!sleep) insectLegs(p, c.d, [[9, 28, -5, -4, -7], [15, 29, -2, -3, -3], [21, 29, 2, -4, 3]], 36, s, 2);
      p.line(c.d, [[27, 29 + b], [30, 31 + b]], 3);
      p.outline();
      // Zwei Scheren mit dunkler Kontur, damit sie sich vom Kopf abheben
      for (const [x, y, dark, light] of [[34, 23, c.d, c.m], [32, 31, c.m, c.l]]) {
        const jaw = bite ? 0 : 1;
        p.oval(LINE, x, y + b, 4.4, 4);
        p.poly(LINE, [[x - 1, y - 4 + b], [x + 8, y - 5 - jaw + b], [x + 8, y + b], [x + 2, y + 1 + b]]);
        p.poly(LINE, [[x, y + b], [x + 8, y - 1 + jaw + b], [x + 7, y + 4 + b], [x, y + 4 + b]]);
        p.oval(dark, x, y + b, 3.4, 3);
        p.poly(light, [[x, y - 3 + b], [x + 6, y - 4 - jaw + b], [x + 7, y - 2 - jaw + b], [x + 2, y + b]]);
        p.poly(dark, [[x + 1, y + 1 + b], [x + 6, y + 1 + jaw + b], [x + 5, y + 3 + b], [x, y + 3 + b]]);
        p.set(c.h, x - 1, y - 2 + b);
      }
      for (const x of [9, 14, 19]) p.line(c.f, [[x, 21 + z], [x + 1, 25 + z], [x, 30 + z]]);
      for (const [x, y] of [[8, 22], [13, 21], [18, 21]]) p.rect(c.h, x + 2, y + z, 2, 1);
      for (const [x, y] of tail) p.set(c.h, Math.round(x) - 1, Math.round(y) - 2 + z);
      p.set(ACID[2], 19 + strike, 4 + Math.floor(strike / 2) + z);
      eye(p, c, 27, 24 + b, sleep); if (!sleep) { p.set(c.e, 25, 23 + b); p.set(c.e, 30, 26 + b); }
    },
  },
  // Brutmutter: schleppt einen riesigen Eiersack, in dem es leuchtet.
  brutmutter: {
    size: 40, c: CHITIN,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 3 : 0;
      p.oval(SHADOW, 19, 36.5, 19, 3);
      if (!sleep) insectLegs(p, c.f, [[20, 26, -1, -9, -3], [25, 25, 4, -9, 6], [28, 24, 7, -7, 10]], 34, -s, 2);
      // Eiersack
      p.oval(c.d, 12.5, 21 + z, 12, 13);
      p.oval(c.m, 12, 19.5 + z, 10.8, 11);
      p.oval(c.l, 10, 15 + z, 7.5, 6);
      p.oval(c.d, 21, 24 + z, 5, 5);
      // schlanker Oberkörper mit Krone
      p.poly(c.m, [[20, 27 + z], [21, 18 + z], [26, 13 + z], [31, 15 + z], [29, 23 + z], [24, 29 + z]]);
      p.poly(c.l, [[22, 20 + z], [26, 14 + z], [29, 15.5 + z], [26, 21 + z]]);
      const b = z + (bite ? 4 : 0);
      // Zwei Fühler. Eine Krone trägt nur die Anführerin.
      p.line(c.d, [[28, 8 + b], [24, 4 + b], [19, 5 + b]]); p.line(c.d, [[31, 7 + b], [32, 2 + b], [36, 1 + b]]);
      p.poly(c.m, [[24, 8 + b], [31, 6 + b], [37, 11 + b], [34, 15 + b], [26, 14 + b]]);
      p.poly(c.l, [[26, 8 + b], [31, 7 + b], [34, 10 + b], [27, 10.5 + b]]);
      if (!sleep) {
        insectLegs(p, c.d, [[19, 28, -3, -5, -5], [23, 28, 1, -4, 2], [26, 26, 5, -5, 7]], 36, s, 2);
        p.line(BONE, [[29, 19], [35, 17 - s], [38, 23 - s]], 2);
      }
      p.outline();
      // Eier schimmern durch die Haut
      for (const [x, y, r] of [[7, 21, 3], [14, 24, 3.2], [12, 14, 2.6], [5, 14, 2], [18, 17, 2.3], [9, 28, 2.6]]) {
        p.oval(ACID[0], x, y + z, r + 0.7, r + 1);
        p.oval(ACID[1], x, y + z, r, r + 0.2);
        p.set(ACID[2], Math.floor(x) - 1, Math.floor(y) - 1 + z);
      }
      p.line(c.d, [[2, 18 + z], [6, 18 + z], [11, 19 + z], [17, 21 + z], [22, 19 + z]]);
      p.line(c.d, [[10, 9 + z], [9, 13 + z], [10, 19 + z], [12, 27 + z], [11, 32 + z]]);
      p.rect(c.h, 7, 10 + z, 3, 1); p.set(c.h, 5, 12 + z);
      for (const y of [17, 20, 23]) p.rect(c.f, 23, y + z, 4, 1);
      eye(p, c, 30, 9 + b, sleep); if (!sleep) p.set(c.e, 28, 9 + b);
      p.line(BONE, [[33, 15 + b], [35, 18 + b]]); p.line(BONE, [[29, 14 + b], [30, 17 + b]]);
    },
  },

  // ---- Bestien: Verwandte des Bosses, Fleisch und Horn
  reisser: {
    size: 24, c: HIDE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 5 : 0;
      p.oval(SHADOW, 12, 21.5, 9, 2);
      if (!sleep) p.line(c.f, [[11, 14], [13 + s, 17], [11 + 2 * s, 20], [13 + 2 * s, 20]], 2);
      p.poly(c.d, [[10, 9 + z], [4, 9 + z], [0, 5 + z], [2, 11 + z], [8, 15 + z]]);
      p.poly(c.m, [[5, 9 + z], [13, 7 + z], [17, 9 + z], [15, 14 + z], [9, 16 + z], [5, 13 + z]]);
      p.poly(c.l, [[6, 9.5 + z], [13, 8 + z], [15, 9 + z], [12, 11 + z], [7, 12 + z]]);
      const b = z + (bite ? 5 : 0);
      p.poly(c.m, [[13, 10 + z], [15, 4 + b], [20, 3 + b], [24, 6 + b], [23, 9 + b], [18, 9 + b], [16, 13 + z]]);
      p.poly(c.l, [[15, 5 + b], [20, 3.5 + b], [22, 5 + b], [17, 6.5 + b]]);
      p.poly('#e8ddc8', [[16, 5 + b], [12, 0 + b], [14, 0 + b], [19, 4 + b]]);
      if (!sleep) { p.line(c.d, [[8, 14], [6 - s, 17], [8 - 2 * s, 20], [10 - 2 * s, 20]], 2); p.line(c.d, [[15, 12], [18, 14], [17, 16]]); }
      else p.line(c.d, [[6, 20], [13, 20]], 1);
      p.outline();
      for (const x of [7, 10, 13]) p.rect(c.f, x, 9 + z, 1, 3);
      p.set(c.h, 6, 10 + z); p.set(c.h, 18, 4 + b);
      eye(p, c, 18, 5 + b, sleep);
      p.line(LINE, [[19, 8 + b], [23, 7 + b]]);
      p.set(BONE, 20, 9 + b); p.set(BONE, 22, 8 + b);
    },
  },
  giftkroete: {
    size: 24, c: HIDE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 2 : 0;
      const hop = s > 0 ? 1 : 0;
      p.oval(SHADOW, 12, 21.5, 11, 2);
      p.oval(c.d, 9, 14 + z - hop, 8.5, 6.5);
      p.oval(c.m, 9, 12.5 + z - hop, 7.5, 5);
      p.oval(c.l, 8, 10.5 + z - hop, 5, 2.5);
      p.oval(c.m, 16.5, 11 + z - hop + (bite ? 2 : 0), 6, 4.5);
      p.oval(c.l, 16, 9 + z - hop + (bite ? 2 : 0), 4.5, 2);
      // Kehlsack
      p.oval(ACID[0], 17, 16 + z - hop, 5, 3.8);
      p.oval(ACID[1], 17.5, 15.5 + z - hop, 4, 2.8);
      p.oval(c.d, 6, 17.5, 4, 3);
      p.rect(c.d, 4, 19, 7 - 2 * hop, 2);
      p.rect(c.d, 12 + s, 17, 2, 4); p.rect(c.d, 12 + s, 20, 4, 1);
      p.outline();
      p.rect(LINE, 16, 13 + z - hop + (bite ? 2 : 0), 7, 1);
      for (const [x, y] of [[4, 11], [8, 9], [6, 14], [11, 12]]) { p.rect(ACID[0], x, y + z - hop, 2, 2); p.set(ACID[1], x, y + z - hop); }
      p.set(ACID[2], 16, 15 + z - hop); p.set(ACID[2], 19, 15 + z - hop);
      eye(p, c, 17, 8 + z - hop + (bite ? 2 : 0), sleep);
    },
  },
  rammbock: {
    size: 24, c: HIDE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 3 : 0;
      p.oval(SHADOW, 12, 21.5, 11, 2);
      if (!sleep) for (const [x, d] of [[5, s], [15, -s]]) p.rect(c.f, x + d, 15, 3, 6);
      p.poly(c.d, [[1, 9 + z], [6, 6 + z], [13, 4 + z], [18, 7 + z], [18, 16 + z], [12, 18 + z], [3, 17 + z]]);
      p.poly(c.m, [[2, 10 + z], [6, 7 + z], [13, 5 + z], [17, 8 + z], [16, 13 + z], [4, 14 + z]]);
      p.poly(c.l, [[4, 9 + z], [7, 7.5 + z], [13, 6 + z], [15, 8 + z], [8, 10 + z]]);
      const b = z + (bite ? 3 : 0);
      p.poly(c.m, [[15, 8 + b], [20, 8 + b], [23, 14 + b], [21, 17 + b], [16, 16 + b]]);
      p.poly('#e8ddc8', [[15, 7 + b], [20, 4 + b], [23, 7 + b], [24, 12 + b], [21, 9 + b], [16, 11 + b]]);
      if (!sleep) for (const [x, d] of [[3, -s], [12, s]]) p.rect(c.d, x + d, 16, 3, 5);
      p.outline();
      // Knochenplatten auf dem Rücken
      for (const [x, y] of [[4, 7], [8, 5], [12, 4]]) { p.rect(LINE, x - 1, y - 2 + z, 4, 4); p.rect('#e8ddc8', x, y - 1 + z, 2, 2); p.set('#ffffff', x, y - 1 + z); }
      p.line(c.f, [[3, 15 + z], [13, 15 + z]]); p.line(c.f, [[11, 9 + z], [11, 13 + z]]);
      eye(p, c, 19, 11 + b, sleep);
      p.rect(BONE, 21, 16 + b, 1, 2); p.rect(LINE, 18, 15 + b, 3, 1);
      if (!sleep) for (const x of [3 - s, 12 + s]) { p.set(BONE, x, 20); p.set(BONE, x + 2, 20); }
    },
  },
  schwinge: {
    size: 24, c: HIDE, flies: true,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 6 : 0;
      p.oval(SHADOW, 12, 22, 7, 1.9);
      const up = !sleep && s >= 0;
      if (!sleep) p.poly(c.f, up ? [[13, 9], [16, 1], [23, 0], [20, 5], [16, 11]] : [[13, 10], [18, 15], [22, 19], [16, 17], [11, 13]]);
      p.poly(c.d, [[9, 11 + z], [3, 13 + z], [0, 17 + z], [5, 15 + z], [11, 14 + z]]);
      p.oval(c.m, 12, 12 + z, 4.5, 3);
      const b = z + (bite ? 2 : 0);
      p.poly(c.m, [[14, 10 + b], [18, 8 + b], [23, 11 + b], [22, 13 + b], [15, 14 + b]]);
      p.poly('#e8ddc8', [[16, 9 + b], [14, 5 + b], [18, 8 + b]]);
      const wing = sleep ? [[14, 14], [4, 15], [3, 20], [13, 20]] : up ? [[13, 11], [9, 1], [1, 0], [3, 4], [2, 8], [6, 8], [8, 12]] : [[14, 10], [7, 10], [1, 15], [2, 20], [5, 17], [7, 20], [10, 16], [13, 17]];
      p.poly(c.l, wing);
      p.outline();
      if (up) { p.line(c.d, [[12, 10], [8, 2], [3, 1]]); p.line(c.d, [[10, 9], [4, 4]]); p.set(c.h, 7, 3); p.set(c.h, 5, 6); }
      else if (!sleep) { p.line(c.d, [[12, 11], [4, 17]]); p.line(c.d, [[12, 12], [8, 17]]); p.set(c.h, 6, 13); }
      else p.line(c.d, [[12, 15], [6, 18]]);
      eye(p, c, 18, 9 + b, sleep);
      p.line(BONE, [[20, 13 + b], [20, 14 + b]]); p.set(BONE, 22, 13 + b);
    },
  },
  // Der weiße Alpha: bleiches Fell, rote Glut in den Rissen, Hörner wie Säbel.
  alpha: {
    size: 48, c: PALE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 7 : 0;
      p.oval(SHADOW, 23, 44, 21, 3.4);
      if (!sleep) { p.rect(c.f, 12 + s, 32, 6, 10); p.poly(c.f, [[29, 21], [39, 25], [41 - s, 42], [33 - s, 42], [33, 30], [27, 27]]); }
      // Buckel
      p.poly(c.d, [[2, 29 + z], [5, 17 + z], [13, 9 + z], [23, 7 + z], [31, 11 + z], [34, 23 + z], [26, 33 + z], [9, 37 + z]]);
      p.poly(c.m, [[4, 27 + z], [7, 17 + z], [14, 10 + z], [23, 8 + z], [30, 12 + z], [30, 21 + z], [12, 29 + z]]);
      p.poly(c.l, [[8, 21 + z], [12, 14 + z], [20, 9.5 + z], [28, 12 + z], [22, 17 + z], [13, 22 + z]]);
      const b = z + (bite ? 4 : 0);
      // Säbelhörner, das hintere dunkler
      p.poly('#a8957f', [[36, 11 + b], [38, 2 + b], [45, 0 + b], [42, 5 + b], [41, 12 + b]]);
      p.poly('#fff6e4', [[31, 13 + b], [24, 8 + b], [22, 0 + b], [27, 4 + b], [31, 7 + b], [37, 10 + b]]);
      p.poly(c.m, [[28, 13 + b], [38, 10 + b], [46, 17 + b], [45, 26 + b], [34, 27 + b], [27, 21 + b]]);
      p.poly(c.l, [[30, 13 + b], [38, 11 + b], [44, 16 + b], [33, 18 + b]]);
      if (!sleep) {
        p.rect(c.d, 6 - s, 33, 8, 10);
        p.poly(c.m, [[18, 18], [28, 21], [32 + s, 32], [32 + s, 43], [21 + s, 43], [22, 32], [17, 26]]);
        p.poly(c.l, [[20, 19], [27, 22], [29 + s, 31], [26 + s, 32]]);
      } else p.poly(c.m, [[20, 34], [37, 36], [41, 44], [20, 44]]);
      p.outline();
      // Stacheln auf dem Buckel, die Spitzen glühen
      for (const [x, y] of [[4, 20], [8, 13], [14, 9], [21, 7]]) {
        p.poly(LINE, [[x - 3, y + 3 + z], [x - 2, y - 8 + z], [x + 5, y + 3 + z]]);
        p.poly('#8e2433', [[x - 1.5, y + 2 + z], [x - 1, y - 6 + z], [x + 3.5, y + 2 + z]]);
        p.line('#ff5a5a', [[x - 1, y - 5 + z], [x, y - 1 + z]]);
      }
      // Glühende Risse
      for (const path of [[[8, 25], [11, 22], [13, 26], [17, 24]], [[15, 17], [18, 14], [21, 17], [25, 14]], [[10, 31], [15, 30], [17, 32]]]) {
        p.line('#c22f3f', path.map(([x, y]) => [x, y + 1 + z]));
        p.line('#ffa24d', path.map(([x, y]) => [x, y + z]));
      }
      if (!sleep) { p.line('#ffa24d', [[22 + s, 25], [25 + s, 29], [24 + s, 34]]); for (const x of [22, 25, 28, 31]) p.rect('#4a3d40', x + s, 41, 1, 3); }
      p.rect(c.h, 18, 10 + z, 3, 1); p.rect(c.h, 35, 12 + b, 3, 1);
      eye(p, c, 38, 16 + b, sleep); if (!sleep) { p.rect(c.e, 40, 16 + b, 2, 2); p.set('#ffe45c', 40, 16 + b); }
      p.rect(LINE, 34, 22 + b, 12, sleep ? 1 : 3);
      if (!sleep) p.rect('#c22f3f', 36, 23 + b, 8, 1);
      for (const x of [35, 38, 41, 44]) p.poly('#fff6e4', [[x, 22 + b], [x + 2, 22 + b], [x + 1, 25 + b]]);
    },
  },
  // Behemoth: Berg aus Muskeln und Knochen, Stoßzähne bis zum Boden.
  behemoth: {
    size: 40, c: HIDE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 5 : 0;
      p.oval(SHADOW, 19, 36.5, 19, 3);
      if (!sleep) { p.rect(c.f, 8 + s, 26, 6, 9); p.rect(c.f, 24 - s, 26, 6, 9); }
      p.poly(c.d, [[1, 28 + z], [2, 18 + z], [7, 11 + z], [15, 7 + z], [24, 9 + z], [29, 16 + z], [27, 29 + z], [16, 32 + z], [5, 32 + z]]);
      p.poly(c.m, [[2, 25 + z], [4, 17 + z], [9, 11 + z], [16, 8 + z], [23, 10 + z], [26, 17 + z], [22, 25 + z], [8, 27 + z]]);
      p.poly(c.l, [[6, 18 + z], [10, 13 + z], [16, 9.5 + z], [22, 12 + z], [18, 16 + z], [10, 20 + z]]);
      const b = z + (bite ? 3 : 0);
      p.poly(c.m, [[22, 12 + b], [29, 9 + b], [36, 14 + b], [37, 22 + b], [33, 27 + b], [25, 25 + b]]);
      p.poly(c.l, [[24, 13 + b], [29, 10 + b], [34, 14 + b], [27, 17 + b]]);
      p.poly('#e8ddc8', [[25, 12 + b], [20, 5 + b], [22, 1 + b], [25, 6 + b], [30, 10 + b]]);
      if (!sleep) { p.rect(c.d, 4 - s, 27, 7, 9); p.rect(c.d, 18 + s, 27, 7, 9); }
      p.outline();
      // Rückenplatten aus Knochen
      for (const [x, y] of [[4, 14], [9, 9], [15, 6], [21, 8]]) {
        p.poly(LINE, [[x - 3, y + 4 + z], [x - 1, y - 6 + z], [x + 5, y + 4 + z]]);
        p.poly('#e8ddc8', [[x - 1.5, y + 3 + z], [x - 0.5, y - 4 + z], [x + 3.5, y + 3 + z]]);
        p.line('#c9b39d', [[x + 1, y + z], [x + 2, y + 2 + z]]);
      }
      // Narben, Rippen, Augen
      for (const x of [8, 12, 16]) p.line(c.f, [[x, 21 + z], [x + 1, 26 + z]]);
      p.line(c.h, [[12, 13 + z], [17, 11 + z]]); p.line(c.h, [[27, 11 + b], [30, 11 + b]]);
      eye(p, c, 31, 15 + b, sleep); if (!sleep) p.rect(c.e, 33, 15 + b, 1, 2);
      p.rect(LINE, 28, 22 + b, 9, 3); for (const x of [30, 33]) p.set(BONE, x, 22 + b);
      // Stoßzähne
      const tusk = [[28, 21 + b], [31, 28 + b], [36, 30 + b], [40, 26 + b], [40, 23 + b], [36, 26.5 + b], [33, 25 + b], [31, 20 + b]];
      p.poly(LINE, tusk.map(([x, y]) => [x, y + 1])); p.poly(BONE, tusk);
      if (!sleep) for (const x of [4 - s, 18 + s]) for (const d of [0, 3, 6]) p.rect(BONE, x + d, 34, 1, 2);
    },
  },
  // Hydra: drei Köpfe auf langen Hälsen.
  hydra: {
    size: 40, c: HIDE,
    draw(p, c, { s, sleep, bite }) {
      const z = sleep ? 4 : 0;
      p.oval(SHADOW, 19, 36.5, 19, 3);
      if (!sleep) { p.rect(c.f, 11 + s, 28, 5, 7); p.rect(c.f, 21 - s, 28, 5, 7); }
      p.poly(c.d, [[10, 23 + z], [4, 25 + z], [0, 20 + z], [0, 27 + z], [5, 32 + z], [12, 31 + z]]);
      p.oval(c.d, 16, 27 + z, 10.5, 7);
      p.oval(c.m, 15.5, 25.5 + z, 9.5, 5.5);
      p.oval(c.l, 14, 23 + z, 6, 2.6);
      // [Halsansatz, Knick, Kopf], von hinten nach vorn
      const nod = bite ? 5 : 0;
      const heads = sleep
        ? [[[17, 26], [14, 20], [19, 19]], [[21, 27], [23, 22], [28, 24]], [[23, 31], [27, 31], [31, 33]]]
        : [[[16, 22], [11, 11 - s], [16, 5 - s]], [[20, 22], [21, 12 + s], [27, 9 + s]], [[23, 25], [29, 22 - s], [32, 19 - s + nod]]];
      heads.forEach(([a, k, h], i) => {
        const [neck, light] = i ? [c.m, c.l] : [c.d, c.m];
        p.line(neck, [a, k, h], 4);
        p.line(light, [a, k, h], 2);
        const [x, y] = h;
        p.poly('#e8ddc8', [[x + 1, y], [x - 5, y - 4], [x - 1, y - 4], [x + 4, y]]);
        p.poly(neck, [[x - 1, y], [x + 4, y - 2], [x + 8, y + 2], [x + 8, y + 5], [x + 1, y + 6]]);
        p.poly(light, [[x, y], [x + 4, y - 1.4], [x + 7, y + 2], [x + 2, y + 2]]);
      });
      if (!sleep) { p.rect(c.d, 7 - s, 29, 6, 7); p.rect(c.d, 18 + s, 29, 6, 7); }
      p.outline();
      for (const [, , [x, y]] of heads) {
        eye(p, c, x + 3, y, sleep);
        p.line(LINE, [[x + 3, y + 4], [x + 7, y + 3]]);
        p.set(BONE, x + 5, y + 4); p.set(BONE, x + 7, y + 4);
      }
      for (const [x, y] of [[8, 24], [12, 26], [17, 27], [10, 29]]) p.rect(c.f, x, y + z, 2, 1);
      p.rect(c.h, 11, 21 + z, 4, 1);
      if (!sleep) { p.set(ACID[1], 38, 25 - s + nod); for (const x of [7 - s, 18 + s]) for (const d of [0, 2, 5]) p.rect(BONE, x + d, 35, 1, 1); }
    },
  },
};

const POSE = { walkA: { s: 1 }, walkB: { s: -1 }, look: { s: 0 }, eat: { s: 0, bite: true }, sleep: { s: 0, sleep: true } };

/** Spritzer je Art: Säure bei den Insekten, Blut bei den Bestien. */
const SPLASH = { insect: ACID, hide: ['#6d1f2c', '#c22f3f', '#ff5a5a'] };
const splashOf = (c) => SPLASH[c === CHITIN || c === GOLD ? 'insect' : 'hide'];
/** Sterben in Bildern: umfallen, zerplatzen, zerfallen. */
export const DEATH = ['dieA', 'dieB', 'dieC'];

/** Weiß aufgeblitzt: Die Kontur bleibt, damit man die Form noch sieht. */
const flash = (cells) => cells.map((color) => (!color || color === LINE || color === SHADOW ? color : '#ffffff'));

/** Das liegende Tier zerfällt, share von 0 bis 1, und verspritzt seinen Saft. */
function fallApart(kind, share) {
  const { size, c, draw } = BEASTS[kind];
  const body = pen(size);
  draw(body, c, POSE.sleep);
  const p = pen(size);
  const [dark, mid, light] = splashOf(c);
  const floor = size * 0.9;
  p.oval(dark, size / 2, floor, size * (0.3 + 0.16 * share), size * 0.07);
  p.oval(mid, size / 2, floor - 0.5, size * (0.2 + 0.14 * share), size * 0.045);
  // Immer dieselben Punkte fehlen zuerst, in Klecksen von 2 × 2.
  const gone = (x, y) => ((Math.imul((x >> 1) + 3, 7919) ^ Math.imul((y >> 1) + 5, 104729)) >>> 3) % 100 < share * 100;
  body.cells.forEach((color, i) => {
    const [x, y] = [i % size, Math.floor(i / size)];
    if (color && color !== SHADOW && !gone(x, y)) p.set(color, x, Math.min(size - 1, y + Math.round(share * 3)));
  });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const far = size * (0.2 + 0.24 * share + (i % 3) * 0.04);
    const [x, y] = [Math.round(size / 2 + Math.cos(angle) * far), Math.round(size * 0.68 + Math.sin(angle) * far * 0.6)];
    p.rect(i % 3 ? mid : light, x, y, i % 2 ? 1 : 2, i % 2 ? 1 : 2);
  }
  return p.cells;
}

/** Zellen einer Kreatur (Farbe oder null). pose: siehe POSE, dazu 'hit' (Treffer) und die Bilder aus DEATH. */
export function beastPixels(kind, pose = 'look') {
  const { size, c, draw } = BEASTS[kind];
  const step = DEATH.indexOf(pose);
  if (step >= 0) return fallApart(kind, [0.12, 0.45, 0.8][step]);
  const p = pen(size);
  draw(p, c, pose === 'hit' ? POSE.look : POSE[pose]);
  return pose === 'hit' ? flash(p.cells) : p.cells;
}
