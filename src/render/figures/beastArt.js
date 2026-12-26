import { LINE, noise, sculptor } from '../sculpt.js';
import { grid } from '../siteArt.js';

// Die Kreaturen in 32 Bildpunkten je Kachel wie Boss und Nester, von der Seite. Gezeichnet mit Blick nach
// rechts; nach links wird die Form gespiegelt und neu beleuchtet, das Licht kommt immer von links oben.
// size ist die Kantenlänge in diesen feinen Bildpunkten: 48 für gewöhnliche Tiere (1,5 Kacheln).

const SHADOW = '#05070d99';
const SHADE = '#05070d55';

/** Farbstufen von dunkel nach hell. */
const CHITIN = ['#2e0c24', '#4a1736', '#6d2449', '#96345a', '#bf4a70', '#e07b95'];
const CHITIN_DARK = ['#1c0716', '#2e0c24', '#4a1736', '#642043', '#80305a'];
const HIDE = ['#3a0b16', '#5c1422', '#86202f', '#b42b3b', '#e04450', '#f07468'];
const HIDE_DARK = ['#22060f', '#3a0b16', '#541221', '#6d1f2c', '#8e2433'];
const GOLD = ['#55300f', '#8a5214', '#b4741c', '#d1902a', '#ffd34d', '#fff0a8'];
const GOLD_DARK = ['#3a1f08', '#55300f', '#754510', '#8a5214', '#b4741c'];
const PALE = ['#4a3d40', '#74625f', '#958077', '#b3a196', '#d3c4b6', '#f4ebe0'];
const PALE_DARK = ['#2e2528', '#4a3d40', '#5e4d4e', '#74625f', '#8d7a73'];
const BONE = ['#6b5648', '#99836e', '#c4ae95', '#e8ddc8', '#fff8ea'];
const ACID = ['#3f5418', '#5f7a22', '#88a834', '#b9d955', '#e2f79a'];
const WING = ['#4a2f5e', '#6a4a80', '#8a6f9e', '#b39ac8', '#d9c2ee'];
const PLATE_HIDE = ['#2a1420', '#46222f', '#633241', '#854956', '#a96a70'];
const MAW = '#2a060d';
const EMBER = ['#c2451c', '#ff8a2a', '#ffd34d', '#fffbe0'];

/** Wie sculptor(), bei flip an der senkrechten Mitte gespiegelt. */
function easel(size, flip) {
  const s = sculptor(size);
  if (!flip) return s;
  const m = (points) => points.map(([x, ...rest]) => [size - x, ...rest]);
  return {
    ...s,
    blob: (ramp, cx, cy, rx, ry, more = {}) => s.blob(ramp, size - cx, cy, rx, ry, { ...more, angle: -(more.angle ?? 0) }),
    limb: (ramp, points, more) => s.limb(ramp, m(points), more),
    poly: (color, points) => s.poly(color, m(points)),
    line: (color, points, w = 1) => s.line(color, points.map(([x, y]) => [size - x - w, y]), w),
    rect: (color, x, y, w = 1, h = 1) => s.rect(color, size - x - w, y, w, h),
    dot: (color, x, y) => s.dot(color, size - 1 - x, y),
    ground: (color, x, y) => s.ground(color, size - 1 - x, y),
  };
}

/** Schatten am Boden, weich in zwei Stufen. */
function shadow(s, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) s.ground(d < 0.6 ? SHADOW : SHADE, x, y);
    }
  }
}

/** Kegel aus Knochen (oder ramp) von der Wurzel zur Spitze, bend biegt ihn. */
const spike = (s, x, y, r, tx, ty, ramp = BONE, bend = 0.08) =>
  s.part(() => s.limb(ramp, [[x, y, r], [(x + tx) / 2 + (ty - y) * bend, (y + ty) / 2 - (tx - x) * bend, r * 0.62], [tx, ty, 0.5]]));

/** Insektenbein: Hüfte, Knie, Fuß, mit Gelenkknoten und Kralle. */
function bugLeg(s, ramp, [hx, hy], [kx, ky], [fx, fy], r = 2.4) {
  s.part(() => {
    s.limb(ramp, [[hx, hy, r], [kx, ky, r * 0.8]]);
    s.limb(ramp, [[kx, ky, r * 0.75], [(kx + fx) / 2 + (fx > kx ? 1 : -1), (ky + fy) / 2, r * 0.65], [fx, fy - 1, r * 0.4]]);
    s.blob(ramp, kx, ky, r * 1.05, r * 1.05, { bias: 0.12 });
  });
  s.part(() => s.limb(BONE, [[fx, fy - 2, 1.2], [fx + (fx > hx ? 2.5 : -2.5), fy, 0.4]]));
}

/** Muskelbein mit Pranke und drei Krallen. */
function beastLeg(s, ramp, hip, knee, foot, r = 5, claws = 3) {
  s.part(() => s.limb(ramp, [[...hip, r], [...knee, r * 0.68]]));
  s.part(() => {
    s.limb(ramp, [[...knee, r * 0.68], [foot[0], foot[1] - r * 0.3, r * 0.52]]);
    s.blob(ramp, foot[0] + r * 0.25, foot[1], r * 0.9, r * 0.55);
  });
  for (let i = 0; i < claws; i++) {
    const x = foot[0] - r * 0.3 + (i * r * 1.3) / Math.max(1, claws - 1);
    s.part(() => s.limb(BONE, [[x, foot[1] - 0.5, Math.max(1.1, r * 0.22)], [x + r * 0.4, foot[1] + r * 0.6, 0.4]]));
  }
}

/** Glühendes Auge in dunkler Höhle; im Schlaf ein geschlossenes Lid. */
function eye(s, x, y, r, sleep, iris = EMBER[1], core = EMBER[2]) {
  if (sleep) return s.line(LINE, [[x - r, y], [x, y + 1], [x + r, y]]);
  s.part(() => s.blob([MAW, MAW], x, y, r + 1.2, r + 0.8));
  s.blob([iris, iris], x + 0.3, y, r, r * 0.85);
  s.blob([core, core], x, y - 0.3, r * 0.6, r * 0.5);
  s.rect(LINE, x + r * 0.15, y - r * 0.55, 1, Math.max(2, Math.round(r)));
  s.dot(EMBER[3], x - r * 0.45, y - r * 0.45);
}

/** Zahn von (x, y) nach unten (len > 0) oder oben. */
const tooth = (s, x, y, len, w = 3) => s.part(() => {
  s.poly(BONE[3], [[x, y], [x + w, y], [x + w * 0.5, y + len]]);
  s.poly(BONE[4], [[x, y], [x + w * 0.45, y], [x + w * 0.5, y + len * 0.7]]);
});

/** Gifttropfen mit Glanz. */
function drop(s, x, y, r = 2) {
  s.part(() => {
    s.limb(ACID.slice(2), [[x, y - r * 2, 0.6], [x, y, r]]);
    s.rect(ACID[4], x - r * 0.6, y - 1, 1, 2);
  });
}

/** Panzerplatte mit heller Oberkante und Fuge. */
function plate(s, ramp, x, y, rx, ry, angle = 0) {
  s.part(() => {
    s.blob(ramp, x, y, rx, ry, { angle });
    const [c, sn] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const at = (u, v) => [Math.round(x + u * c - v * sn), Math.round(y + u * sn + v * c)];
    s.line(ramp[ramp.length - 1], [at(-rx * 0.65, -ry * 0.45), at(-rx * 0.1, -ry * 0.75), at(rx * 0.35, -ry * 0.6)]);
    s.line(ramp[1], [at(-rx * 0.6, ry * 0.45), at(0, ry * 0.65), at(rx * 0.6, ry * 0.4)]);
  });
}

/** Glühender Riss. */
function crack(s, points, dim) {
  s.line(dim ? HIDE_DARK[3] : EMBER[0], points, 2);
  s.line(dim ? HIDE_DARK[4] : EMBER[1], points);
  if (!dim) for (const [x, y] of points.slice(1, -1)) s.dot(EMBER[2], x, y);
}

/** Wie weit Bein i in diesem Schritt angehoben ist. */
const lifted = (i, s, by = 4) => (s && i % 2 === (s > 0 ? 0 : 1) ? by : 0);

export const BEASTS = {
  // ---------------- Schwarm: Insekten
  // Hetzer: flacher, schneller Jäger mit großen Kieferzangen.
  hetzer: {
    size: 48, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 4 : 0;
      shadow(s, 23, 42.5, 21, 4);
      if (!sleep) [[[20, 29], [12, 18], [7, 37]], [[30, 29], [40, 19], [45, 37]]].forEach(([h, k, f], i) => {
        const up = lifted(i, -step);
        bugLeg(s, CHITIN_DARK, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], 2);
      });
      // Hinterleib mit Ringen und Dornen
      for (const [x, y, tx, ty] of [[6, 27, 1, 18], [11, 24, 8, 15], [17, 25, 16, 18]]) spike(s, x, y + z, 2.2, tx, ty + z);
      s.part(() => s.blob(CHITIN, 13, 30 + z, 11, 7, { angle: -12, rough: 0.14 }));
      plate(s, CHITIN, 9, 27 + z, 6, 4.5, -18);
      plate(s, CHITIN, 16, 27 + z, 5.5, 5, -5);
      s.part(() => s.blob(CHITIN, 26, 30 + z, 6.5, 5.5));
      plate(s, CHITIN, 27, 28 + z, 5, 3.5, 8);
      const b = z + (bite ? 4 : 0);
      s.part(() => s.blob(CHITIN, 36, 30 + b, 7.5, 6));
      s.part(() => s.blob(CHITIN, 35, 27 + b, 6, 3.6, { bias: 0.08 }));
      // Fühler und Zangen
      s.line(CHITIN[4], [[38, 23 + b], [41, 17 + b], [46, 15 + b]]);
      s.line(CHITIN[2], [[35, 23 + b], [35, 16 + b], [39, 12 + b]]);
      const jaw = bite ? 0 : 3;
      spike(s, 40, 33 + b, 2.4, 45, 40 + b - jaw, BONE, -0.3);
      spike(s, 42, 30 + b, 2.4, 47, 34 + b + jaw, BONE, 0.35);
      if (sleep) for (const x of [7, 19, 33]) bugLeg(s, CHITIN, [x, 39], [x + 4, 33], [x + 8, 41], 2);
      else [[[18, 33], [11, 29], [7, 42]], [[23, 34], [22, 36], [20, 42]], [[29, 33], [35, 29], [36, 42]]].forEach(([h, k, f], i) => {
        const up = lifted(i, step);
        bugLeg(s, CHITIN, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], 1.9);
      });
      eye(s, 37, 28 + b, 2.4, sleep);
      if (!sleep) { s.dot(EMBER[1], 33, 27 + b); s.dot(EMBER[2], 34, 26 + b); }
    },
  },
  // Speier: trägt eine große Giftblase auf dem Rücken.
  speier: {
    size: 48, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 6 : 0;
      shadow(s, 23, 42.5, 20, 4);
      const legs = (ramp, list, dir, r) => list.forEach(([h, k, f], i) => {
        const up = lifted(i, dir, 3);
        bugLeg(s, ramp, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], r);
      });
      if (!sleep) legs(CHITIN_DARK, [[[17, 33], [11, 28], [8, 39]], [[25, 33], [28, 28], [29, 39]], [[31, 33], [39, 28], [41, 39]]], -step, 1.8);
      // Blase mit Blasen darin
      s.part(() => s.blob(ACID, 15, 18 + z, 14, 13, { rough: 0.08, bias: 0.06 }));
      for (const [x, y, r] of [[11, 20, 3.2], [19, 13, 2.4], [20, 23, 2], [9, 12, 1.6]]) {
        s.blob(ACID.slice(1, 4), x, y + z, r, r);
        s.dot(ACID[4], x - r * 0.4, y - r * 0.5 + z);
      }
      s.rect('#f8ffd8', 8, 9 + z, 3, 2); s.dot('#f8ffd8', 7, 12 + z);
      // Rippen aus Chitin über der Blase
      for (const path of [[[9, 31, 2.4], [3, 21, 1.8], [8, 7, 0.6]], [[18, 29, 2.4], [18, 16, 1.6], [16, 5, 0.6]], [[25, 30, 2.4], [28, 18, 1.6], [24, 10, 0.6]]]) {
        s.part(() => s.limb(CHITIN, path.map(([x, y, r]) => [x, y + z, r])));
      }
      s.part(() => s.blob(CHITIN_DARK, 18, 32 + z, 14, 6, { rough: 0.15 }));
      plate(s, CHITIN, 12, 31 + z, 6, 3.6, -8);
      plate(s, CHITIN, 23, 31 + z, 6, 3.6, 8);
      const b = z + (bite ? 4 : 0);
      s.part(() => s.blob(CHITIN, 35, 26 + b, 8, 7));
      s.part(() => s.blob(CHITIN, 34, 22 + b, 7, 4, { bias: 0.08 }));
      // Rüssel, beim Speien offen
      s.part(() => s.limb(CHITIN, [[40, 27 + b, 3.6], [45, 28 + b, 2.6]]));
      s.rect(MAW, 44, 27 + b, 3, 3); s.rect(ACID[3], 45, 28 + b, 2, 1);
      spike(s, 38, 31 + b, 1.8, 40, 37 + b);
      spike(s, 32, 20 + b, 2, 27, 13 + b);
      if (sleep) for (const x of [6, 18, 30]) bugLeg(s, CHITIN, [x, 39], [x + 4, 34], [x + 7, 41], 2);
      else legs(CHITIN, [[[14, 34], [8, 34], [5, 42]], [[23, 34], [22, 35], [22, 42]], [[30, 34], [35, 34], [37, 42]]], step, 2.2);
      eye(s, 37, 24 + b, 2.3, sleep);
      if (!sleep) {
        drop(s, 46, 36 + b - z + (step ? 2 : 0), 1.8);
        if (bite) { drop(s, 44, 41, 1.4); s.dot(ACID[4], 47, 31 + b); }
      }
    },
  },
  // Panzer: geschlossener Schild aus Platten, ein Horn voran.
  panzer: {
    size: 48, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 4 : 0;
      shadow(s, 24, 42.5, 22, 4);
      const stump = (ramp, x, up, r) => beastLeg(s, ramp, [x, 33 + z / 2], [x - 1, 37 - up / 2], [x, 40 - up], r, 1);
      if (!sleep) [12, 23, 31].forEach((x, i) => stump(CHITIN_DARK, x, lifted(i, -step, 3), 3.4));
      const b = z + (bite ? 3 : 0);
      s.part(() => s.blob(CHITIN, 37, 31 + b, 8, 7, { angle: 15 }));
      plate(s, CHITIN, 37, 27 + b, 6.5, 4, 15);
      spike(s, 40, 29 + b, 3.6, 46, 11 + b, BONE, 0.22);
      spike(s, 43, 34 + b, 2.2, 47, 39 + b);
      s.part(() => s.blob(CHITIN_DARK, 19, 26 + z, 18, 13, { rough: 0.12 }));
      for (const [x, y, tx, ty] of [[7, 17, 2, 8], [17, 12, 16, 2], [28, 14, 33, 6]]) spike(s, x, y + z, 3.2, tx, ty + z);
      plate(s, CHITIN, 9, 24 + z, 8, 10, -20);
      plate(s, CHITIN, 27, 24 + z, 8, 10, 24);
      plate(s, CHITIN, 18, 22 + z, 9, 11, 0);
      s.part(() => s.limb(CHITIN_DARK, [[2, 32 + z, 2.4], [12, 36 + z, 3], [24, 36 + z, 3], [36, 33 + z, 2.4]]));
      for (const x of [7, 14, 21, 28]) s.rect(CHITIN[4], x, 35 + z, 2, 1);
      for (const [x, y] of [[9, 20], [18, 17], [27, 20]]) { s.blob(BONE.slice(1), x, y + z, 1.6, 1.6); }
      if (!sleep) [9, 19, 28].forEach((x, i) => stump(CHITIN, x, lifted(i, step, 3), 3.8));
      eye(s, 39, 30 + b, 2.4, sleep);
    },
  },
  // Stecher: Flieger mit vier Hautflügeln und Giftstachel.
  stecher: {
    size: 48, hide: 'insect', flies: true,
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 9 : 0;
      shadow(s, 24, 43.5, 13, 3.4);
      const up = !sleep && step >= 0;
      const wing = (pts, veins, ramp) => s.part(() => {
        s.poly(ramp[2], pts);
        for (const v of veins) { s.line(ramp[4], v); s.line(ramp[1], v.map(([x, y]) => [x, y + 2])); }
      });
      // Hinteres Flügelpaar
      if (up) wing([[27, 18], [30, 3], [37, 0], [42, 2], [39, 9], [31, 19]], [[[29, 16], [33, 5], [40, 2]]], WING);
      else wing([[24, 19 + z], [9, 8 + z], [3, 9 + z], [6, 15 + z], [23, 23 + z]], [[[22, 20 + z], [6, 11 + z]]], WING);
      // Hinterleib gestreift, mit Stachel
      s.part(() => s.blob(CHITIN, 12, 27 + z, 10, 8, { angle: -35 }));
      for (const x of [8, 13, 18]) s.line(CHITIN_DARK[1], [[x - 2, 22 + z], [x + 1, 27 + z], [x + 1, 33 + z]], 2);
      if (sleep) spike(s, 6, 37, 2.6, 1, 42);
      else spike(s, 8, 33, 3.4, 16, 43, BONE, -0.25);
      s.part(() => s.blob(CHITIN, 26, 21 + z, 7.5, 6.5));
      plate(s, CHITIN, 25, 18 + z, 6, 3.6, -10);
      const b = z + (bite ? 4 : 0);
      s.part(() => s.blob(CHITIN, 38, 22 + b, 7, 6.8));
      s.part(() => s.blob(CHITIN, 37, 19 + b, 5.5, 3.6, { bias: 0.1 }));
      s.line(CHITIN[4], [[40, 16 + b], [43, 10 + b], [47, 9 + b]]);
      spike(s, 41, 27 + b, 1.8, 44, 33 + b, BONE, -0.2);
      spike(s, 37, 28 + b, 1.6, 38, 32 + b);
      if (!sleep) {
        bugLeg(s, CHITIN, [24, 25], [28, 33], [23, 37], 1.6);
        bugLeg(s, CHITIN, [29, 25], [36, 33], [33, 37 - step], 1.6);
      }
      // Vorderes Flügelpaar
      if (up) wing([[22, 18], [7, 5], [9, 0], [19, 1], [29, 16]], [[[24, 17], [13, 4], [9, 2]], [[23, 16], [9, 6]]], WING);
      else wing([[29, 18 + z], [12, 13 + z], [1, 19 + z], [3, 24 + z], [14, 24 + z], [23, 23 + z]], [[[26, 19 + z], [4, 20 + z]], [[22, 20 + z], [10, 22 + z]]], WING);
      if (!sleep) drop(s, 17, up ? 43 : 46, 1.6);
      eye(s, 39, 21 + b, 2.8, sleep);
    },
  },
  // Sichel: die goldene Königin mit Fächerkrone, Flügeln und zwei Sensenarmen.
  sichel: {
    size: 96, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 14 : 0;
      shadow(s, 46, 87, 42, 7);
      const legs = (ramp, list, dir, r) => list.forEach(([h, k, f], i) => {
        const up = lifted(i, dir, 5);
        bugLeg(s, ramp, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], r);
      });
      if (!sleep) legs(GOLD_DARK, [[[30, 62], [16, 50], [9, 82]], [[42, 62], [46, 48], [49, 82]], [[52, 60], [66, 46], [77, 82]]], -step, 3.6);
      // Flügel, angelegt
      const flap = sleep ? 10 : step * 2;
      for (const [pts, veins] of [
        [[[50, 38 + z], [28, 14 + flap + z], [6, 10 + flap + z], [9, 24 + z], [40, 48 + z]], [[[48, 39 + z], [26, 19 + flap + z], [9, 13 + flap + z]], [[44, 43 + z], [14, 23 + z]]]],
        [[[50, 42 + z], [26, 24 + flap + z], [2, 24 + flap + z], [9, 37 + z], [38, 52 + z]], [[[48, 43 + z], [26, 29 + flap + z], [5, 26 + flap + z]], [[42, 47 + z], [14, 36 + z]]]],
      ]) {
        s.part(() => {
          s.poly('#a53a63', pts);
          for (const v of veins) { s.line('#ffd6e2', v); s.line('#d35a7c', v.map(([x, y]) => [x, y + 2])); }
        });
      }
      // Hinterleib in Ringen
      for (const [x, y, rx, ry, a] of [[9, 56, 9, 8, -35], [19, 54, 12, 12, -22], [31, 53, 13, 14, -10], [43, 54, 11, 12, 0]]) {
        s.part(() => {
          s.blob(GOLD, x, y + z, rx, ry, { angle: a, rough: 0.08 });
          s.line(GOLD[5], [[x - rx * 0.5, y - ry * 0.55 + z], [x + rx * 0.1, y - ry * 0.75 + z]]);
          s.blob(['#a8243f', '#ff4d6d', '#ffd6e2'], x, y - ry * 0.3 + z, 2.6, 1.8, { angle: a });
        });
      }
      spike(s, 6, 58 + z, 3.6, 0, 70 + z);
      // Hintere Sichel
      if (!sleep) {
        s.part(() => s.limb(GOLD_DARK, [[60, 48, 5], [68, 30 - step, 4]]));
        s.part(() => s.poly(BONE[2], [[65, 31], [74, 14], [88, 22], [94, 50], [82, 32], [72, 40]]));
      }
      // Oberkörper
      s.part(() => s.limb(GOLD, [[46, 62 + z, 10], [52, 48 + z, 9], [58, 34 + z, 8]], { rough: 0.06 }));
      plate(s, GOLD, 52, 52 + z, 8, 5, -48);
      plate(s, GOLD, 56, 42 + z, 7.5, 4.6, -52);
      for (const y of [48, 55]) s.line(GOLD_DARK[1], [[50, y + z], [54, y + 3 + z], [59, y + z]]);
      const b = z + (bite ? 8 : 0);
      // Fächerkrone
      for (const [tx, ty] of [[33, 14], [38, 4], [50, 0], [63, 2], [73, 9]]) {
        s.part(() => {
          s.limb(GOLD, [[55, 28 + b, 5], [(55 + tx) / 2, (26 + ty) / 2 + b, 3.6], [tx, ty + 2 + b, 1.2]]);
          s.blob(['#a8243f', '#ff4d6d', '#ffd6e2'], tx, ty + 4 + b, 2.6, 2.6);
        });
      }
      s.part(() => s.blob(GOLD, 61, 29 + b, 14, 11, { angle: 14 }));
      s.part(() => s.blob(GOLD, 70, 34 + b, 9, 6.5, { angle: 24, bias: 0.04 }));
      plate(s, GOLD, 60, 23 + b, 11, 5, 14);
      s.part(() => { s.poly(MAW, [[66, 37 + b], [78, 39 + b], [73, 44 + b], [65, 42 + b]]); });
      for (const x of [67, 71, 75]) tooth(s, x, 37 + b + (x - 67) * 0.2, 5, 2.6);
      spike(s, 72, 42 + b, 2.6, 68, 50 + b);
      spike(s, 78, 39 + b, 2.6, 82, 48 + b);
      if (!sleep) legs(GOLD, [[[28, 63], [10, 52], [4, 85]], [[40, 65], [34, 58], [33, 85]], [[49, 63], [60, 55], [64, 85]]], step, 4.2);
      else for (const x of [14, 34, 54]) bugLeg(s, GOLD, [x, 70], [x + 8, 62], [x + 14, 84], 3.4);
      // Vordere Sichel
      const k = step * 2;
      if (sleep) {
        s.part(() => s.limb(GOLD, [[52, 62, 5.5], [50, 74, 4.6]]));
        s.part(() => s.poly(BONE[3], [[48, 72], [74, 76], [88, 90], [66, 82], [50, 82]]));
      } else {
        const d = bite ? 8 : 0;
        s.part(() => s.limb(GOLD, [[52, 50, 6], [64, 54 + d / 2, 5], [66 + d / 2, 46 - k + d, 4.5]]));
        s.part(() => {
          s.poly(BONE[2], [[62, 47 - k + d], [66, 33 - k + d], [78, 29 - k + d], [88, 39 - k + d], [91, 72 - k + d / 2], [81, 50 - k + d], [71, 45 - k + d]]);
          s.poly(BONE[3], [[64, 45 - k + d], [68, 34 - k + d], [78, 31 - k + d], [86, 40 - k + d], [89, 62 - k + d], [80, 43 - k + d], [70, 40 - k + d]]);
          s.line(BONE[4], [[68, 34 - k + d], [78, 31 - k + d], [86, 40 - k + d], [89, 58 - k + d]]);
        });
      }
      eye(s, 65, 29 + b, 3.6, sleep, '#ff4d6d', '#ffd6e2');
      if (!sleep) { eye(s, 56, 28 + b, 1.8, false, '#ff4d6d', '#ffd6e2'); eye(s, 74, 33 + b, 1.6, false, '#ff4d6d', '#ffd6e2'); }
    },
  },
  // Skorpion: gepanzert, Scheren voraus, der Stachel ragt über den Kopf.
  skorpion: {
    size: 80, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 8 : 0;
      shadow(s, 39, 72, 38, 6);
      const legs = (ramp, list, dir, r) => list.forEach(([h, k, f], i) => {
        const up = lifted(i, dir, 4);
        bugLeg(s, ramp, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], r);
      });
      if (!sleep) legs(CHITIN_DARK, [[[22, 54], [13, 40], [8, 68]], [[32, 54], [31, 38], [30, 68]], [[42, 54], [52, 40], [58, 68]]], -step, 3);
      // Schwanz in Gliedern, im Bogen nach vorn
      for (const [x, y, r] of [[14, 48, 9], [8, 37, 8], [9, 25, 7.2], [17, 15, 6.6], [29, 10, 6]]) {
        s.part(() => s.blob(CHITIN, x, y + z, r, r, { rough: 0.1 }));
        s.line(CHITIN[5], [[x - r * 0.6, y - r * 0.4 + z], [x - r * 0.1, y - r * 0.75 + z]]);
        spike(s, x - r * 0.6, y - r * 0.4 + z, 2.4, x - r * 1.3 + (y < 20 ? 5 : 0), y - r * 1.2 + z);
      }
      const strike = bite ? 9 : 0;
      s.part(() => s.blob(CHITIN, 40 + strike, 12 + strike / 2 + z, 8.5, 7.5, { angle: 20 }));
      s.blob(ACID, 41 + strike, 11 + strike / 2 + z, 5.5, 4.5);
      s.rect('#f8ffd8', 38 + strike, 9 + strike / 2 + z, 2, 2);
      s.part(() => s.limb(BONE, [[45 + strike, 13 + strike / 2 + z, 4], [54 + strike, 20 + strike + z, 2.4], [55 + strike, 30 + strike + z, 0.5]]));
      // Leib aus Platten
      s.part(() => s.blob(CHITIN_DARK, 30, 52 + z, 23, 13, { rough: 0.14 }));
      for (const [x, y, rx, ry] of [[16, 49, 8, 10], [25, 47, 8, 11], [34, 47, 8, 11], [43, 48, 8, 10]]) plate(s, CHITIN, x, y + z, rx, ry, -6);
      for (const x of [18, 27, 36, 45]) spike(s, x, 39 + z, 2.4, x - 3, 32 + z);
      const b = z + (bite ? 2 : 0);
      s.part(() => s.blob(CHITIN, 53, 52 + b, 11, 9.5));
      plate(s, CHITIN, 52, 48 + b, 9, 5, 8);
      if (!sleep) legs(CHITIN, [[[19, 56], [6, 48], [3, 72]], [[30, 58], [25, 51], [21, 72]], [[42, 58], [49, 50], [50, 72]]], step, 3.4);
      else for (const x of [10, 26, 42]) bugLeg(s, CHITIN, [x, 62], [x + 7, 55], [x + 12, 70], 3);
      // Zwei Scheren
      for (const [x, y, ramp] of [[68, 45, CHITIN_DARK], [63, 62, CHITIN]]) {
        const jaw = bite ? 0 : 3;
        s.part(() => s.limb(ramp, [[55, 55 + b, 4.5], [x - 8, y + b + 4, 3.6], [x - 3, y + b, 3.6]]));
        s.part(() => s.blob(ramp, x, y + b, 8, 7, { angle: -12 }));
        s.part(() => s.limb(ramp, [[x + 2, y - 4 + b, 4], [x + 9, y - 7 - jaw + b, 3], [x + 16, y - 3 - jaw / 2 + b, 0.6]]));
        s.part(() => s.limb(ramp, [[x + 2, y + 3 + b, 3.4], [x + 9, y + 5 + jaw + b, 2.4], [x + 15, y + 1 + jaw / 2 + b, 0.6]]));
        for (const d of [6, 10]) { tooth(s, x + d, y - 3 - jaw + b, 3, 2); tooth(s, x + d, y + 3 + jaw + b, -3, 2); }
        s.line(ramp[ramp.length - 1], [[x - 5, y - 3 + b], [x - 1, y - 6 + b], [x + 4, y - 5 + b]]);
      }
      eye(s, 55, 49 + b, 3.2, sleep);
      if (!sleep) { eye(s, 48, 47 + b, 1.6, false); eye(s, 62, 52 + b, 1.6, false); }
      if (!sleep) drop(s, 55 + strike, 39 + strike + (step ? 3 : 0), 2.4);
    },
  },
  // Brutmutter: schleppt einen riesigen Eiersack, in dem es leuchtet.
  brutmutter: {
    size: 80, hide: 'insect',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 6 : 0;
      shadow(s, 39, 72, 38, 6);
      const legs = (ramp, list, dir, r) => list.forEach(([h, k, f], i) => {
        const up = lifted(i, dir, 4);
        bugLeg(s, ramp, h, [k[0], k[1] - up], [f[0] + up / 2, f[1] - up], r);
      });
      if (!sleep) legs(CHITIN_DARK, [[[40, 52], [37, 32], [32, 68]], [[50, 50], [59, 32], [64, 68]], [[56, 48], [72, 34], [77, 68]]], -step, 3);
      // Eiersack
      s.part(() => s.blob(CHITIN, 25, 41 + z, 24, 26, { rough: 0.12, bias: -0.04 }));
      for (const [x, y, rx, ry] of [[14, 42, 6.5, 8], [28, 48, 7, 8.5], [24, 28, 5.8, 7], [10, 27, 4.2, 5], [37, 34, 4.6, 5.6], [17, 58, 5, 6], [36, 58, 4, 5]]) {
        s.part(() => {
          s.blob(ACID, x, y + z, rx, ry, { rough: 0.05, bias: 0.05 });
          s.blob(ACID.slice(0, 2), x + 1, y + 2 + z, rx * 0.4, ry * 0.45);
          s.rect('#f8ffd8', x - rx * 0.5, y - ry * 0.55 + z, 2, 2);
        }, CHITIN[1]);
      }
      // Sehnen über dem Sack
      for (const path of [[[3, 34], [14, 35], [20, 37], [34, 42], [45, 39]], [[20, 16], [18, 25], [20, 38], [22, 55], [27, 66]], [[5, 52], [12, 50], [20, 53]]]) {
        s.part(() => s.limb(CHITIN, path.map(([x, y]) => [x, y + z, 1.6])));
      }
      for (const [x, y, tx, ty] of [[10, 20, 3, 10], [24, 16, 22, 4], [37, 20, 43, 10]]) spike(s, x, y + z, 3, tx, ty + z);
      s.part(() => s.blob(CHITIN_DARK, 44, 52 + z, 10, 10));
      // Oberkörper
      s.part(() => s.limb(CHITIN, [[45, 54 + z, 8], [51, 39 + z, 7], [57, 28 + z, 5.5]]));
      plate(s, CHITIN, 50, 46 + z, 6, 4, -55);
      plate(s, CHITIN, 54, 36 + z, 5.6, 3.6, -55);
      for (const y of [42, 49]) s.line(CHITIN_DARK[1], [[47, y + z], [52, y + 3 + z], [56, y + z]]);
      const b = z + (bite ? 8 : 0);
      s.line(CHITIN[3], [[57, 17 + b], [48, 8 + b], [38, 10 + b]], 2);
      s.line(CHITIN[4], [[63, 15 + b], [65, 4 + b], [73, 2 + b]], 2);
      s.part(() => s.blob(CHITIN, 62, 22 + b, 13, 9, { angle: 22 }));
      plate(s, CHITIN, 60, 17 + b, 10, 4.5, 20);
      s.part(() => s.blob(CHITIN, 71, 28 + b, 6, 4.5, { angle: 30 }));
      spike(s, 68, 29 + b, 2.4, 70, 39 + b);
      spike(s, 73, 29 + b, 2.4, 78, 36 + b, BONE, -0.2);
      spike(s, 59, 28 + b, 2.2, 60, 36 + b);
      if (!sleep) {
        legs(CHITIN, [[[39, 56], [30, 46], [22, 72]], [[46, 57], [48, 49], [50, 72]], [[52, 53], [65, 46], [70, 72]]], step, 3.4);
        // Greifarm
        s.part(() => s.limb(CHITIN, [[56, 40, 4], [69, 34 - step * 2, 3.2]]));
        s.part(() => s.limb(BONE, [[69, 34 - step * 2, 3.2], [76, 40 - step * 2, 2.2], [74, 50 - step * 2, 0.5]]));
      } else for (const x of [20, 40, 56]) bugLeg(s, CHITIN, [x, 64], [x + 7, 57], [x + 12, 71], 3);
      eye(s, 65, 20 + b, 3, sleep);
      if (!sleep) eye(s, 58, 20 + b, 1.8, false);
      if (!sleep) drop(s, 6, 70 - (step > 0 ? 2 : 0), 2);
    },
  },

  // ---------------- Bestien: Fleisch und Horn
  // Reißer: schlanker Läufer auf zwei Beinen mit Sichelhorn.
  reisser: {
    size: 48, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 10 : 0;
      shadow(s, 23, 43, 18, 4);
      if (!sleep) beastLeg(s, HIDE_DARK, [23, 27], [28 + step * 2, 33], [24 + step * 5, 41 - lifted(1, step)], 4);
      s.part(() => s.limb(HIDE, [[18, 23 + z, 5.5], [9, 20 + z + step, 3.6], [2, 11 + z + step * 2, 0.8]]));
      for (const [x, y, tx, ty] of [[17, 17, 12, 9], [23, 15, 20, 7], [11, 19, 6, 14]]) spike(s, x, y + z, 2.4, tx, ty + z);
      s.part(() => s.blob(HIDE, 22, 24 + z, 12, 8.5, { angle: -10, rough: 0.12 }));
      for (const x of [17, 22, 27]) s.line(HIDE_DARK[2], [[x, 24 + z], [x + 2, 28 + z], [x + 1, 31 + z]]);
      const b = z + (bite ? 9 : 0);
      s.part(() => s.limb(HIDE, [[29, 22 + z, 6], [33, 15 + b, 4.6], [37, 11 + b, 4]]));
      spike(s, 35, 10 + b, 2.8, 24, 1 + b, BONE, -0.22);
      // Kiefer
      s.part(() => s.limb(HIDE_DARK, [[35, 16 + b, 3], [43, 19 + b + (bite ? 1 : 0), 1.8]]));
      if (!sleep) s.poly(MAW, [[37, 14 + b], [47, 15 + b], [43, 19 + b], [37, 18 + b]]);
      s.part(() => s.blob(HIDE, 38, 11 + b, 6.5, 5.5));
      s.part(() => s.limb(HIDE, [[39, 11 + b, 4], [46, 13 + b, 2.2]]));
      for (const x of [40, 43]) tooth(s, x, 14.5 + b, 3.5, 2);
      s.dot(MAW, 44, 12 + b);
      if (!sleep) {
        beastLeg(s, HIDE, [18, 27], [12 - step * 2, 33], [16 - step * 5, 42 - lifted(0, step)], 5);
        // Vorderarm mit Kralle
        s.part(() => s.limb(HIDE, [[29, 26, 2.8], [35, 30, 2.2], [34, 34 + step, 1.6]]));
        for (const d of [0, 3]) spike(s, 34 + d, 34 + step, 1.2, 37 + d, 38 + step);
      } else {
        s.part(() => s.limb(HIDE, [[14, 39, 4], [27, 40, 3]]));
        for (const x of [27, 30]) spike(s, x, 41, 1.2, x + 4, 43);
      }
      crack(s, [[17, 22 + z], [21, 24 + z], [24, 22 + z], [27, 24 + z]], sleep);
      eye(s, 39, 10 + b, 2, sleep);
    },
  },
  // Giftkröte: warzig, breites Maul, Kehlsack voll Gift.
  giftkroete: {
    size: 48, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 4 : 0;
      const hop = step > 0 ? 3 : 0;
      const y0 = z - hop;
      shadow(s, 23, 42.5, 22 - hop, 4);
      beastLeg(s, HIDE_DARK, [27, 32 + y0], [34, 35 + y0], [35 + (step > 0 ? 2 : 0), 39 - hop], 3.6);
      s.part(() => s.blob(HIDE, 18, 27 + y0, 17, 13, { rough: 0.18 }));
      const b = y0 + (bite ? 4 : 0);
      // Kehlsack, pumpt beim Fressen
      s.part(() => s.blob(ACID, 33, 32 + y0, 10 + (bite ? 1 : 0), 7.5, { rough: 0.05 }));
      for (const x of [28, 33, 38]) s.line(ACID[1], [[x, 30 + y0], [x - 1, 34 + y0], [x, 38 + y0]]);
      s.rect('#f8ffd8', 30, 29 + y0, 3, 2);
      s.part(() => s.blob(HIDE, 33, 22 + b, 12, 8.5, { rough: 0.1 }));
      // Maul
      s.line(MAW, [[30, 28 + b], [38, 27 + b], [45, 24 + b]], 2);
      if (bite) { s.poly(MAW, [[31, 27 + b], [46, 24 + b], [44, 31 + b], [34, 32 + b]]); s.part(() => s.limb(['#a8243f', '#ff4d6d', '#ff9ab0'], [[36, 29 + b, 2.4], [45, 33 + b, 1.8]])); }
      for (const x of [34, 39, 43]) tooth(s, x, 27 - (x - 34) * 0.3 + b, 3, 2);
      // Warzen
      for (const [x, y, r] of [[8, 23, 3], [16, 17, 3.6], [23, 24, 2.6], [12, 31, 2.4], [25, 16, 2.2], [6, 30, 1.8]]) {
        s.part(() => { s.blob(ACID.slice(0, 4), x, y + y0, r, r); s.dot(ACID[4], x - r * 0.4, y - r * 0.5 + y0); }, HIDE_DARK[1]);
      }
      s.part(() => s.blob(HIDE, 36, 15 + b, 6, 5));
      // Hinterbein, zum Sprung gefaltet
      s.part(() => s.blob(HIDE_DARK, 11, 34 + y0, 8, 6.5, { angle: -20, bias: 0.1 }));
      beastLeg(s, HIDE, [9, 33 + y0], [4, 39 - hop / 2], [11 + (hop ? -5 : 0), 41 - (hop ? 2 : 0)], 3.8);
      beastLeg(s, HIDE, [24, 33 + y0], [25 + step * 2, 37 + y0], [27 + step * 3, 41 - hop / 2], 4);
      eye(s, 37, 15 + b, 2.8, sleep, '#ffe45c', '#fffbe0');
      if (!sleep && bite) drop(s, 45, 40, 1.6);
    },
  },
  // Rammbock: Kopf aus Horn, Knochenplatten auf dem Rücken.
  rammbock: {
    size: 48, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 6 : 0;
      shadow(s, 23, 43, 22, 4);
      if (!sleep) {
        beastLeg(s, HIDE_DARK, [13, 27], [14 + step * 2, 35], [13 + step * 3, 41 - lifted(1, step, 3)], 4.4, 2);
        beastLeg(s, HIDE_DARK, [31, 27], [32 - step * 2, 35], [33 - step * 3, 41 - lifted(1, step, 3)], 4.4, 2);
      }
      s.part(() => s.limb(HIDE_DARK, [[5, 22 + z, 3], [1, 30 + z + step, 1.4]]));
      for (const [x, y, tx, ty] of [[8, 18, 4, 8], [17, 13, 14, 2], [26, 13, 25, 3]]) spike(s, x, y + z, 4, tx, ty + z);
      s.part(() => s.blob(HIDE, 20, 25 + z, 18, 13, { angle: -6, rough: 0.14 }));
      for (const [x, y, a] of [[10, 18, -28], [19, 15, -8], [28, 16, 14]]) plate(s, BONE.slice(0, 4), x, y + z, 5.8, 4, a);
      for (const x of [14, 20, 26]) s.line(HIDE_DARK[2], [[x, 24 + z], [x - 1, 29 + z], [x + 1, 33 + z]]);
      const b = z + (bite ? 5 : 0);
      s.part(() => s.blob(HIDE, 36, 28 + b, 9, 9.5, { angle: 25 }));
      // Stirnplatte und Widderhorn
      s.part(() => s.blob(BONE, 41, 25 + b, 6, 8, { angle: 30, rough: 0.1 }));
      s.line(BONE[1], [[39, 21 + b], [42, 26 + b], [41, 31 + b]]);
      s.part(() => s.limb(BONE, [[34, 20 + b, 4.4], [28, 24 + b, 3.8], [29, 31 + b, 3], [35, 34 + b, 2], [39, 31 + b, 0.6]]));
      for (const [x, y] of [[30, 22], [28, 28], [32, 33]]) s.line(BONE[1], [[x - 2, y + b], [x + 2, y + 1 + b]]);
      spike(s, 42, 19 + b, 2.6, 47, 11 + b);
      spike(s, 44, 33 + b, 2, 47, 37 + b);
      s.rect(MAW, 36, 36 + b, 7, 2);
      tooth(s, 37, 36 + b, 3, 2);
      if (!sleep) {
        beastLeg(s, HIDE, [9, 29], [7 - step * 2, 36], [9 - step * 3, 42 - lifted(0, step, 3)], 5, 2);
        beastLeg(s, HIDE, [28, 29], [29 + step * 2, 36], [28 + step * 3, 42 - lifted(0, step, 3)], 5, 2);
      } else for (const x of [10, 28]) beastLeg(s, HIDE, [x, 37], [x + 5, 40], [x + 9, 41], 3.6, 2);
      eye(s, 39, 27 + b, 2, sleep);
    },
  },
  // Schwinge: Flughaut zwischen Fingerknochen, Horn am Kopf.
  schwinge: {
    size: 48, hide: 'hide', flies: true,
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 11 : 0;
      shadow(s, 24, 43.5, 13, 3.4);
      const up = !sleep && step >= 0;
      const wing = (skin, tips, arm, ramp) => {
        s.part(() => s.poly(skin, [...tips]));
        for (const finger of tips.slice(1, -1).filter((_, i) => i % 2 === 0)) s.line(ramp[2], [arm, finger]);
        s.part(() => s.limb(ramp, [[tips[0][0], tips[0][1], 2.6], [arm[0], arm[1], 2], [tips[1][0], tips[1][1], 0.8]]));
      };
      if (up) wing(HIDE_DARK[2], [[26, 20], [32, 2], [46, 0], [40, 6], [45, 11], [36, 12], [32, 22]], [31, 7], HIDE_DARK);
      else if (!sleep) wing(HIDE_DARK[2], [[26, 22], [38, 32], [46, 40], [37, 36], [34, 41], [30, 32], [22, 27]], [36, 30], HIDE_DARK);
      s.part(() => s.limb(HIDE, [[19, 26 + z, 4], [9, 29 + z, 2.8], [1, 36 + z - step * 2, 0.8]]));
      spike(s, 3, 35 + z - step * 2, 2.4, 0, 42 + z - step * 3);
      s.part(() => s.blob(HIDE, 23, 25 + z, 9.5, 7, { angle: -8, rough: 0.1 }));
      for (const x of [18, 22, 26]) s.line(HIDE_DARK[2], [[x, 25 + z], [x + 1, 30 + z]]);
      if (!sleep) {
        beastLeg(s, HIDE, [21, 29], [17, 34], [19, 37 + step], 2.6);
        beastLeg(s, HIDE, [27, 29], [26, 34], [29, 37 - step], 2.6);
      }
      const b = z + (bite ? 4 : 0);
      s.part(() => s.limb(HIDE, [[29, 23 + z, 4.6], [36, 20 + b, 4]]));
      spike(s, 35, 16 + b, 2.6, 27, 7 + b, BONE, -0.18);
      s.part(() => s.blob(HIDE, 37, 21 + b, 6.5, 5.5));
      if (!sleep) s.poly(MAW, [[37, 23 + b], [47, 24 + b], [43, 28 + b], [37, 27 + b]]);
      s.part(() => s.limb(HIDE, [[39, 21 + b, 3.8], [46, 23 + b, 2]]));
      s.part(() => s.limb(HIDE_DARK, [[36, 26 + b, 2.4], [43, 29 + b, 1.4]]));
      for (const x of [40, 43]) tooth(s, x, 24.5 + b, 3, 2);
      if (up) wing(HIDE[3], [[20, 22], [13, 2], [1, 0], [7, 8], [1, 16], [12, 14], [14, 24]], [13, 9], HIDE);
      else if (sleep) wing(HIDE[3], [[28, 30], [8, 30], [1, 42], [9, 39], [13, 44], [20, 39], [28, 40]], [14, 30], HIDE);
      else wing(HIDE[3], [[24, 22], [8, 20], [0, 30], [7, 29], [4, 40], [13, 32], [18, 29]], [10, 23], HIDE);
      eye(s, 39, 20 + b, 1.9, sleep);
    },
  },
  // Alpha: bleiches Fell, rote Glut in den Rissen, Hörner wie Säbel.
  alpha: {
    size: 96, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 14 : 0;
      shadow(s, 46, 87, 42, 7);
      const up = (i) => lifted(i, step, 5);
      if (!sleep) {
        beastLeg(s, PALE_DARK, [30, 58], [36 + step * 3, 72], [28 + step * 7, 83 - up(1)], 8);
        beastLeg(s, PALE_DARK, [66, 46], [78 - step * 2, 62], [76 - step * 6, 83 - up(1)], 8);
      }
      s.part(() => s.limb(PALE_DARK, [[10, 62 + z, 5], [2, 56 + z + step * 2, 3], [3, 44 + z + step * 3, 0.8]]));
      // Stacheln auf dem Buckel, die Spitzen glühen
      for (const [x, y, tx, ty] of [[11, 42, 3, 22], [20, 27, 14, 7], [33, 19, 30, 0], [47, 17, 49, 1]]) {
        spike(s, x, y + z, 6.5, tx, ty + z, ['#3a0b16', '#6d1f2c', '#8e2433', '#c22f3f', '#ff5a5a']);
        s.rect(EMBER[1], tx - 1, ty + z + 1, 2, 3);
      }
      s.part(() => s.blob(PALE, 36, 44 + z, 30, 24, { angle: -18, rough: 0.2 }));
      s.part(() => s.blob(PALE, 19, 58 + z, 15, 15, { rough: 0.16, bias: -0.04 }));
      s.part(() => s.blob(PALE, 51, 41 + z, 18, 20, { angle: 10, rough: 0.18 }));
      // Fellzotteln
      for (const [x, y] of [[14, 39], [23, 30], [35, 25], [46, 24], [57, 29], [10, 50]]) {
        s.part(() => s.poly(PALE[4], [[x, y + z], [x + 9, y - 1 + z], [x + 3, y + 8 + z]]), PALE[1]);
      }
      crack(s, [[16, 50 + z], [22, 44 + z], [26, 52 + z], [34, 47 + z]], sleep);
      crack(s, [[30, 34 + z], [36, 28 + z], [42, 34 + z], [50, 28 + z]], sleep);
      crack(s, [[20, 62 + z], [30, 60 + z], [34, 65 + z], [42, 63 + z]], sleep);
      const b = z + (bite ? 8 : 0);
      spike(s, 72, 24 + b, 5.5, 90, 1 + b, PALE.slice(0, 5), -0.2);
      // Unterkiefer
      s.part(() => s.limb(PALE_DARK, [[66, 46 + b, 8], [86, 52 + b + (bite ? 3 : 0), 4]]));
      if (!sleep) {
        s.poly(MAW, [[66, 39 + b], [94, 39 + b], [88, 51 + b], [68, 50 + b]]);
        s.blob(['#7a1224', '#d02c3c'], 73, 46 + b, 7, 4);
        for (const x of [72, 78, 84]) tooth(s, x, 51 + b, -6, 3.6);
      }
      s.part(() => s.blob(PALE, 68, 32 + b, 15, 13, { angle: 12 }));
      s.part(() => s.blob(PALE, 82, 37 + b, 12, 7.5, { angle: 16, bias: 0.04 }));
      s.rect(MAW, 90, 34 + b, 2, 3);
      for (const x of [72, 80, 87]) tooth(s, x, 42 + b, x === 80 ? 9 : 6, 4);
      // Stirnplatte und Säbelhorn
      plate(s, BONE.slice(0, 4), 70, 23 + b, 11, 5.5, 20);
      s.part(() => {
        s.limb(BONE, [[65, 24 + b, 6.5], [49, 18 + b, 5.2], [43, 7 + b, 3.4], [47, 0 + b, 0.8]]);
        for (const [x, y] of [[57, 21], [48, 15], [44, 9]]) s.line(BONE[1], [[x - 2, y - 4 + b], [x + 2, y + 4 + b]]);
      });
      spike(s, 60, 36 + b, 3.6, 50, 44 + b);
      if (!sleep) {
        beastLeg(s, PALE, [19, 62], [12 - step * 3, 74], [18 - step * 7, 85 - up(0)], 10);
        beastLeg(s, PALE, [53, 52], [61 + step * 3, 68], [58 + step * 7, 85 - up(0)], 10.5);
        crack(s, [[54 + step, 55], [58 + step, 61], [56 + step * 2, 67], [60 + step * 2, 71]], false);
      } else {
        for (const [x, y] of [[24, 78], [66, 80]]) beastLeg(s, PALE, [x - 8, y - 6], [x, y], [x + 12, y + 5], 7);
      }
      eye(s, 76, 31 + b, 3.6, sleep, '#ff4040', '#ffe45c');
      if (!sleep) eye(s, 68, 31 + b, 1.8, false, '#ff4040', '#ffe45c');
    },
  },
  // Behemoth: Berg aus Muskeln und Knochen, Stoßzähne bis zum Boden.
  behemoth: {
    size: 80, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 10 : 0;
      shadow(s, 39, 72, 38, 6);
      const up = (i) => lifted(i, step, 4);
      if (!sleep) {
        beastLeg(s, HIDE_DARK, [24, 48], [27 + step * 2, 60], [22 + step * 4, 69 - up(1)], 7.5);
        beastLeg(s, HIDE_DARK, [54, 48], [58 - step * 2, 60], [56 - step * 4, 69 - up(1)], 7.5);
      }
      for (const [x, y, tx, ty] of [[10, 30, 2, 14], [21, 20, 16, 2], [33, 16, 33, 0], [45, 20, 50, 6]]) spike(s, x, y + z, 6.5, tx, ty + z);
      s.part(() => s.blob(HIDE_DARK, 30, 40 + z, 29, 23, { rough: 0.16 }));
      s.part(() => s.blob(HIDE, 16, 46 + z, 14, 16, { rough: 0.12 }));
      s.part(() => s.blob(HIDE, 40, 38 + z, 19, 21, { rough: 0.14 }));
      for (const [x, y, rx, a] of [[13, 30, 8, -38], [25, 22, 9, -16], [39, 21, 9, 10], [50, 27, 7, 34]]) plate(s, BONE.slice(0, 4), x, y + z, rx, 5, a);
      for (const x of [16, 23, 30]) s.line(HIDE_DARK[1], [[x, 40 + z], [x + 2, 48 + z], [x + 1, 55 + z]], 2);
      crack(s, [[34, 32 + z], [39, 40 + z], [36, 46 + z], [43, 52 + z]], sleep);
      const b = z + (bite ? 6 : 0);
      s.part(() => s.blob(HIDE, 59, 40 + b, 16, 16, { angle: 16 }));
      s.part(() => s.blob(HIDE, 66, 47 + b, 11, 9, { bias: 0.04 }));
      spike(s, 55, 27 + b, 5, 40, 6 + b, BONE, -0.2);
      plate(s, PLATE_HIDE, 61, 30 + b, 12, 6, 24);
      s.rect(MAW, 57, 49 + b, 18, sleep ? 2 : 6);
      if (!sleep) for (const x of [59, 65, 70]) tooth(s, x, 49 + b, 5, 3);
      // Stoßzähne
      s.part(() => s.limb(BONE, [[58, 45 + b, 5], [62, 60 + b, 4.6], [72, 63 + b, 3.4], [79, 52 + b, 0.8]]));
      for (const [x, y] of [[61, 54], [66, 62], [73, 61]]) s.line(BONE[1], [[x - 2, y - 2 + b], [x + 2, y + 2 + b]]);
      if (!sleep) {
        beastLeg(s, HIDE, [15, 51], [10 - step * 2, 62], [13 - step * 4, 70 - up(0)], 9);
        beastLeg(s, HIDE, [45, 50], [48 + step * 2, 61], [45 + step * 4, 70 - up(0)], 9.5);
      } else for (const [x, y] of [[20, 66], [46, 67]]) beastLeg(s, HIDE, [x - 6, y - 4], [x, y], [x + 10, y + 3], 6);
      eye(s, 64, 38 + b, 3.2, sleep);
      if (!sleep) eye(s, 72, 41 + b, 1.8, false);
    },
  },
  // Hydra: drei Köpfe auf langen Hälsen.
  hydra: {
    size: 80, hide: 'hide',
    draw(s, { s: step, sleep, bite }) {
      const z = sleep ? 8 : 0;
      shadow(s, 39, 72, 38, 6);
      const up = (i) => lifted(i, step, 4);
      if (!sleep) {
        beastLeg(s, HIDE_DARK, [27, 54], [31 + step * 2, 62], [28 + step * 4, 69 - up(1)], 5.5);
        beastLeg(s, HIDE_DARK, [46, 54], [50 - step * 2, 62], [49 - step * 4, 69 - up(1)], 5.5);
      }
      s.part(() => s.limb(HIDE_DARK, [[18, 52 + z, 8], [7, 52 + z, 5], [2, 41 + z + step * 2, 1]]));
      spike(s, 3, 43 + z + step * 2, 3, 0, 32 + z + step * 2);
      const nod = bite ? 10 : 0;
      // [Hals: Ansatz, Bogen, Ende], Kopf
      const heads = sleep
        ? [[[32, 52], [26, 40], [38, 39]], [[42, 54], [48, 42], [57, 48]], [[46, 60], [56, 58], [61, 64]]]
        : [[[30, 45], [17, 27 - step], [31, 11 - step * 2]], [[39, 45], [37, 24 + step * 2], [52, 19 + step * 2]], [[46, 50], [58, 48 - step * 2], [62, 39 - step * 2 + nod]]];
      s.part(() => s.blob(HIDE, 33, 54 + z, 21, 14, { rough: 0.14 }));
      for (const [x, y, tx, ty] of [[18, 45, 12, 35], [27, 41, 24, 31]]) spike(s, x, y + z, 3.6, tx, ty + z);
      plate(s, HIDE, 23, 47 + z, 9, 6, -20);
      crack(s, [[24, 56 + z], [30, 52 + z], [35, 58 + z], [42, 55 + z]], sleep);
      heads.forEach(([a, k, h], i) => {
        const ramp = i ? HIDE : HIDE_DARK;
        const [x, y] = h;
        // Hals als Bogen mit Bauchringen
        const neck = [0, 0.25, 0.5, 0.75, 1].map((t) => [
          (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * k[0] + t * t * x,
          (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * k[1] + t * t * y,
          6.5 - t * 2.5,
        ]);
        s.part(() => {
          s.limb(ramp, neck);
          for (const [nx, ny, r] of neck.slice(1, 4)) s.line(ramp[1], [[nx - r * 0.4, ny + r * 0.2], [nx + r * 0.5, ny + r * 0.6]]);
        });
        for (const [nx, ny, r] of neck.slice(1, 4)) spike(s, nx - r * 0.7, ny - r * 0.5, 1.6, nx - r * 1.7, ny - r * 1.2);
        spike(s, x + 1, y - 2, 2.6, x - 9, y - 10, BONE, -0.18);
        if (!sleep) s.poly(MAW, [[x + 1, y + 2], [x + 16, y + 3], [x + 10, y + 10], [x + 2, y + 8]]);
        s.part(() => s.limb(ramp, [[x, y + 6, 3.4], [x + 12, y + (sleep ? 7 : 11), 1.8]]));
        s.part(() => s.blob(ramp, x + 3, y, 7.5, 6.5));
        s.part(() => s.limb(ramp, [[x + 5, y, 4.6], [x + 15, y + 3, 2.4]]));
        for (const d of [8, 12]) tooth(s, x + d, y + 3.5, 4, 2.4);
        s.dot(MAW, x + 13, y + 1);
        eye(s, x + 5, y - 1, 2, sleep);
      });
      if (!sleep) {
        beastLeg(s, HIDE, [21, 58], [16 - step * 2, 64], [19 - step * 4, 70 - up(0)], 6.5);
        beastLeg(s, HIDE, [41, 58], [44 + step * 2, 65], [41 + step * 4, 70 - up(0)], 6.5);
        drop(s, 75, 56 - step * 2 + nod, 2);
      }
    },
  },
};

const POSE = { walkA: { s: 1 }, walkB: { s: -1 }, look: { s: 0 }, eat: { s: 0, bite: true }, sleep: { s: 0, sleep: true } };
/** Spritzer je Art: Säure bei den Insekten, Blut bei den Bestien. */
const SPLASH = { insect: ACID.slice(1, 5), hide: ['#4d101c', '#8e2433', '#c22f3f', '#ff5a5a'] };
/** Sterben in Bildern: umfallen, zerplatzen, zerfallen. */
export const DEATH = ['dieA', 'dieB', 'dieC'];

/** Weiß aufgeblitzt: Die Kontur bleibt, damit man die Form noch sieht. */
const flash = (cells) => cells.map((color) => (!color || color === LINE || color.length > 7 ? color : '#ffffff'));

function paint(kind, params, flip) {
  const { size, draw } = BEASTS[kind];
  const s = easel(size, flip);
  draw(s, params);
  const g = grid(size);
  s.into(g);
  return g.cells;
}

/** Das liegende Tier zerfällt, share von 0 bis 1: Stücke rutschen weg, der Saft läuft aus. */
function fallApart(kind, share, flip) {
  const { size, hide } = BEASTS[kind];
  const body = paint(kind, POSE.sleep, flip);
  const g = grid(size);
  const [deep, dark, mid, light] = SPLASH[hide];
  const floor = size * 0.86;
  const pool = (color, rx, ry) => g.oval(color, size / 2, floor, size * rx, size * ry);
  pool(deep, 0.3 + 0.17 * share, 0.085);
  pool(dark, 0.25 + 0.15 * share, 0.06);
  pool(mid, 0.12 + 0.1 * share, 0.028);
  const block = Math.max(2, Math.round(size / 16));
  body.forEach((color, i) => {
    if (!color || color.length > 7) return;
    const [x, y] = [i % size, Math.floor(i / size)];
    const [bx, by] = [Math.floor(x / block), Math.floor(y / block)];
    const fate = noise(bx, by, 5);
    if (fate < share * 0.9) return;
    // Jedes Stück rutscht für sich nach außen und unten.
    const dx = Math.round((bx * block - size / 2) * share * 0.28);
    const dy = Math.round(share * (size * 0.06 + noise(bx, by, 9) * size * 0.08));
    g.set(color, Math.max(0, Math.min(size - 1, x + dx)), Math.min(size - 1, y + dy));
  });
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const far = size * (0.18 + 0.26 * share + noise(i, 1) * 0.12);
    const [x, y] = [Math.round(size / 2 + Math.cos(angle) * far), Math.round(size * 0.68 + Math.sin(angle) * far * 0.6)];
    const r = 1 + Math.floor(noise(i, 2) * (size / 24));
    g.rect(i % 3 ? mid : dark, x, y, r, r);
    g.set(light, x, y);
  }
  return g.cells;
}

/** Zellen einer Kreatur (Farbe oder null). pose siehe POSE, dazu 'hit' (Treffer) und die Bilder aus DEATH. left: Blick nach links. */
export function beastPixels(kind, pose = 'look', left = false) {
  const step = DEATH.indexOf(pose);
  if (step >= 0) return fallApart(kind, [0.12, 0.45, 0.8][step], left);
  const cells = paint(kind, POSE[pose === 'hit' ? 'look' : pose], left);
  return pose === 'hit' ? flash(cells) : cells;
}
