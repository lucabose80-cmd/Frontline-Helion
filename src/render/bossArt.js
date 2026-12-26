import { LINE, sculptor } from './sculpt.js';

// Der Boss und sein Bau, 32 Pixel je Kachel wie die Basistürme. Er geht in vier Richtungen (zum Betrachter,
// weg von ihm, nach links und rechts)
// auf den Fäusten: Buckel mit Knochenkamm, zwei große Hörner, vier Augen, Reißzähne, Klauen.

export const BOSS_SIZE = 112;
export const LAIR_SIZE = 64;

const HIDE = ['#3a0b16', '#5c1422', '#86202f', '#b42b3b', '#e04450', '#d6625c'];
const DARK = ['#22060f', '#3a0b16', '#541221', '#6d1f2c', '#8e2433'];
const BONE = ['#6b5648', '#99836e', '#c4ae95', '#e8ddc8', '#fff8ea'];
const PLATE = ['#2a1420', '#46222f', '#633241', '#854956', '#a96a70'];
const MAW = '#2a060d';
const THROAT = ['#7a1224', '#d02c3c', '#ff8a3a'];
const EMBER = ['#c2451c', '#ff8a2a', '#ffd34d'];

/** Glühende Risse in der Haut. */
function cracks(s, points, dim) {
  s.line(dim ? '#6d1f2c' : EMBER[0], points, 2);
  s.line(dim ? '#8e2433' : EMBER[1], points);
  if (!dim) for (const [x, y] of points.slice(1, -1)) s.dot(EMBER[2], x, y);
}

/** Kegel aus Knochen von der Wurzel (dick) zur Spitze. */
const spike = (s, x, y, r, tx, ty) => s.part(() => s.limb(BONE, [[x, y, r], [(x + tx) / 2 + (ty - y) * 0.06, (y + ty) / 2, r * 0.62], [tx, ty, 0.6]]));

function shadow(s) {
  for (let y = 80; y < BOSS_SIZE; y++) {
    for (let x = 0; x < BOSS_SIZE; x++) {
      const d = ((x - 56) / 52) ** 2 + ((y - 97) / 13) ** 2;
      if (d <= 1) s.ground(d < 0.6 ? '#05070d99' : '#05070d55', x, y);
    }
  }
}

/** Geifer: ein zäher Faden, der sich unten zum Tropfen sammelt. */
function drool(s, x, y) {
  s.dot('#7f9e2f', x, y);
  s.dot('#c9e86a', x, y + 1);
  s.rect('#c9e86a', x - 1, y + 3, 3, 2);
  s.dot('#c9e86a', x, y + 2);
  s.dot('#c9e86a', x, y + 5);
  s.dot('#f6ffd0', x - 1, y + 3);
}

/** Eine Seite: Arm mit Faust und Klauen. side -1 links, 1 rechts; lift: so weit ist die Pranke gehoben. */
function arm(s, side, lift, sleep) {
  const X = (x) => 56 + side * x;
  const shoulder = [X(30), sleep ? 66 : 55];
  const elbow = sleep ? [X(46), 82] : [X(43), 73 - lift * 0.6];
  const fist = sleep ? [X(24), 94] : [X(36 + lift * 0.3), 92 - lift * 1.6];
  s.part(() => s.limb(HIDE, [[...shoulder, 11], [...elbow, 8.5]]));
  s.part(() => {
    s.limb(HIDE, [[...elbow, 8], [(elbow[0] + fist[0]) / 2 + side * 2, (elbow[1] + fist[1]) / 2, 11], [...fist, 9]]);
    // Hornschuppen am Unterarm
    for (const k of [0.3, 0.55, 0.78]) {
      const [x, y] = [elbow[0] + (fist[0] - elbow[0]) * k, elbow[1] + (fist[1] - elbow[1]) * k];
      s.blob(PLATE, x + side * 5, y - 1, 5, 3, { angle: side * 55 });
    }
  });
  spike(s, elbow[0] + side * 4, elbow[1] - 2, 3.4, elbow[0] + side * 12, elbow[1] - 9);
  s.part(() => s.blob(HIDE, fist[0], fist[1], 11.5, 8.5));
  // Drei Klauen nach vorn, eine innen
  for (const [dx, dy, tx, ty] of [[-7, 2, -10, 12], [-1, 4, -2, 15], [6, 3, 8, 13]]) {
    s.part(() => s.limb(BONE, [[fist[0] + side * dx, fist[1] + dy, 3], [fist[0] + side * (dx + tx) * 0.55, fist[1] + (dy + ty) * 0.6, 2.3], [fist[0] + side * tx * 0.9, fist[1] + ty - 1, 0.5]]));
  }
  s.part(() => s.limb(BONE, [[fist[0] - side * 9, fist[1] - 1, 2.6], [fist[0] - side * 13, fist[1] + 4, 1.8], [fist[0] - side * 12, fist[1] + 9, 0.5]]));
  // Schulterpanzer mit Dornen
  const [sx, sy] = [shoulder[0] + side * 2, shoulder[1] - 6];
  spike(s, sx + side * 4, sy - 2, 4, sx + side * 17, sy - 13);
  spike(s, sx + side * 7, sy + 3, 3.4, sx + side * 21, sy - 1);
  s.part(() => {
    s.blob(PLATE, sx, sy, 14, 9.5, { angle: side * 24 });
    s.line(PLATE[0], [[sx - side * 9, sy + 2], [sx, sy - 3], [sx + side * 10, sy + 3]]);
    s.line(PLATE[4], [[sx - side * 8, sy - 3], [sx - side * 1, sy - 6], [sx + side * 6, sy - 4]]);
  });
  cracks(s, [[X(27), shoulder[1] + 3], [X(33), shoulder[1] + 8], [X(31), shoulder[1] + 13], [X(37), shoulder[1] + 16]], sleep);
}

function boss(g, { left = 0, right = 0, sleep = false } = {}) {
  const s = sculptor(BOSS_SIZE);
  const low = sleep ? 11 : 0;
  shadow(s);
  // Schwanz hinter dem Leib
  s.part(() => s.limb(DARK, sleep ? [[76, 78, 8], [96, 92, 5], [78, 104, 3], [52, 105, 1]] : [[74, 66, 8], [95, 70, 5], [104, 56, 3.4], [100, 45, 1.5]]));
  spike(s, sleep ? 80 : 101, sleep ? 103 : 52, 3, sleep ? 82 : 109, sleep ? 110 : 40);
  // Hinterbeine
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    s.part(() => s.limb(DARK, [[X(17), 68 + low * 0.6, 10], [X(30), 79 + low * 0.3, 7], [X(21), 93, 6]]));
    s.part(() => s.blob(DARK, X(22), 95, 8, 5));
    for (const dx of [-5, 0, 5]) s.part(() => s.limb(BONE, [[X(22) + dx, 97, 1.8], [X(22) + dx * 1.3, 102, 0.5]], { bias: -0.1 }));
  }
  // Knochenkamm auf dem Buckel, dahinter nach vorn
  for (const [x, y, r, tx, ty] of [[39, 31, 4.5, 31, 13], [73, 31, 4.5, 81, 13], [47, 26, 5, 43, 5], [65, 26, 5, 69, 5]]) spike(s, x, y + low, r, tx, ty + low);
  // Buckel
  s.part(() => s.blob(DARK, 56, 47 + low, 31, 25, { rough: 0.16 }));
  // Rückenplatten, schuppig übereinander
  for (const [y, w] of [[29, 13], [37, 20]]) {
    s.part(() => {
      s.blob(PLATE, 56, y + low, w, 7);
      s.line(PLATE[0], [[56, y - 5 + low], [56, y + 5 + low]]);
      s.line(PLATE[4], [[56 - w + 4, y - 2 + low], [56 - 4, y - 5 + low]]);
    });
  }
  spike(s, 56, 30 + low, 4.5, 56, 13 + low);
  // Brust mit Bauchringen
  s.part(() => {
    s.blob(HIDE, 56, 71 + low * 0.7, 20, 17, { bias: -0.06 });
    for (const y of [76, 81]) s.line(DARK[1], [[44, y + low * 0.7], [50, y + 3 + low * 0.7], [62, y + 3 + low * 0.7], [68, y + low * 0.7]]);
  });
  arm(s, -1, left, sleep);
  arm(s, 1, right, sleep);

  const hy = 52 + (sleep ? 22 : 0);
  // Große Hörner hinter dem Kopf
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    const path = sleep
      ? [[X(13), hy - 6, 7.5], [X(30), hy - 8, 5.8], [X(44), hy - 17, 3.8], [X(47), hy - 31, 0.8]]
      : [[X(13), hy - 7, 7.5], [X(30), hy - 13, 5.8], [X(43), hy - 27, 3.8], [X(44), hy - 44, 0.8]];
    s.part(() => {
      s.limb(BONE, path);
      // Wachstumsringe
      for (const k of [1, 2]) {
        const [[ax, ay], [bx, by]] = [path[k - 1], path[k]];
        for (const t of [0.35, 0.75]) {
          const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
          const len = Math.hypot(bx - ax, by - ay);
          const [nx, ny] = [(-(by - ay) / len) * (6 - k), ((bx - ax) / len) * (6 - k)];
          s.line(BONE[1], [[Math.round(x - nx), Math.round(y - ny)], [Math.round(x + nx), Math.round(y + ny)]]);
        }
      }
    });
    spike(s, X(16), hy + 2, 3.6, X(28), hy + 4);
  }
  // Unterkiefer mit Hauern
  const open = sleep ? 0 : 6;
  s.part(() => s.blob(HIDE, 56, hy + 13 + open * 0.6, 15, 8, { bias: -0.1 }));
  if (!sleep) {
    s.part(() => {
      s.poly(MAW, [[42, hy + 6], [70, hy + 6], [67, hy + 15], [56, hy + 18], [45, hy + 15]]);
      s.blob(THROAT.slice(0, 2), 56, hy + 13, 9, 4.5);
      s.blob(THROAT.slice(1), 56, hy + 14, 4, 2.2);
    });
    for (const x of [47, 52, 58, 63]) s.part(() => s.poly(BONE[3], [[x, hy + 18], [x + 1.5, hy + 13], [x + 3, hy + 18]]));
  }
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    s.part(() => s.limb(BONE, [[X(12), hy + 15, 3], [X(17), hy + 10, 2.2], [X(16), hy + 2, 0.5]]));
  }
  // Schädel
  s.part(() => {
    s.blob(HIDE, 56, hy - 1, 18, 13);
    s.blob(HIDE, 56, hy + 5, 11, 6, { bias: 0.05 });
  });
  // Stirnpanzer
  s.part(() => {
    s.poly(PLATE[2], [[43, hy - 9], [50, hy - 14], [56, hy - 11], [62, hy - 14], [69, hy - 9], [62, hy - 6], [56, hy - 1], [50, hy - 6]]);
    s.poly(PLATE[3], [[44, hy - 9], [50, hy - 13], [56, hy - 10], [56, hy - 4], [51, hy - 7]]);
    s.line(PLATE[4], [[45, hy - 9], [50, hy - 13], [55, hy - 11]]);
    s.line(PLATE[0], [[56, hy - 10], [56, hy - 3]]);
  });
  spike(s, 56, hy - 9, 3, 56, hy - 20);
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    // Augenhöhlen, zwei große und zwei kleine Augen
    s.part(() => s.poly(MAW, [[X(3), hy - 2], [X(14), hy - 7], [X(14), hy - 2], [X(10), hy + 2], [X(4), hy + 2]]));
    if (sleep) s.line(PLATE[4], [[X(4), hy], [X(8), hy + 1], [X(13), hy - 3]]);
    else {
      s.poly(EMBER[1], [[X(4), hy - 1], [X(13), hy - 5], [X(12), hy - 1], [X(9), hy + 1], [X(5), hy + 1]]);
      s.poly('#ffe45c', [[X(5), hy - 1], [X(12), hy - 4], [X(10), hy - 1], [X(6), hy]]);
      s.rect('#fffbe0', X(8) - 1, hy - 2, 2, 1);
      s.rect(LINE, X(8) - (side < 0 ? 1 : 0), hy - 1, 1, 2);
      s.rect(EMBER[2], X(14) - 1, hy + 2, 2, 2);
      s.rect(LINE, X(16) - 2, hy + 1, 4, 1);
    }
    // Nüstern und Reißzähne
    s.rect(MAW, X(3) - 1, hy + 4, 2, 2);
    s.part(() => s.limb(BONE, [[X(8), hy + 7, 2.6], [X(8.5), hy + 12, 1.6], [X(7), hy + (sleep ? 14 : 17), 0.4]]));
    s.part(() => s.poly(BONE[3], [[X(2), hy + 8], [X(5), hy + 8], [X(3.5), hy + 12]]));
  }
  s.line(MAW, [[46, hy + 8], [52, hy + 7], [60, hy + 7], [66, hy + 8]]);
  // Geifer und Atem
  if (!sleep) drool(s, 50, hy + 18);
  s.into(g);
}

/**
 * Von der Seite, dir 1: nach rechts. step -1, 0 oder 1: welches Beinpaar vorn ist. Gezeichnet wird je
 * Richtung neu, damit das Licht immer von links oben kommt.
 */
function bossSide(g, dir, step) {
  const s = sculptor(BOSS_SIZE);
  const X = (x) => (dir > 0 ? x : BOSS_SIZE - x);
  const at = (points) => points.map(([x, y, r]) => [X(x), y, r]);
  const bone = (x, y, r, tx, ty) => spike(s, X(x), y, r, X(tx), ty);
  const claws = (x, y, ramp = BONE) => {
    for (const [dx, dy] of [[2, 1], [6, 2], [9, 0]]) s.part(() => s.limb(ramp, [[X(x + dx), y + dy - 2, 2.6], [X(x + dx + 4), y + dy + 2, 1.8], [X(x + dx + 5), y + dy + 6, 0.5]]));
  };
  const [near, far] = [step, -step];
  const up = (p) => (p > 0 ? 7 : 0);
  shadow(s);
  // Schwanz nach hinten oben
  s.part(() => s.limb(DARK, at([[24, 66, 9], [9, 61 + step, 6], [5, 47 + step * 2, 4], [10, 36 + step * 2, 1.6]])));
  bone(10, 37 + step * 2, 3, 17, 27 + step * 2);
  // Abgewandte Beine, dunkler
  const farHind = 40 + far * 9;
  s.part(() => s.limb(DARK, at([[40, 68, 8], [farHind + 8, 81, 6], [farHind, 94 - up(far), 5]]), { bias: -0.18 }));
  claws(farHind - 2, 93 - up(far), ['#4a3a34', '#6b5648', '#99836e', '#c4ae95']);
  const farFist = 86 - near * 10;
  s.part(() => s.limb(DARK, at([[74, 62, 9], [(74 + farFist) / 2 + 6, 77, 7], [farFist, 91 - up(far), 8]]), { bias: -0.18 }));
  claws(farFist - 2, 92 - up(far), ['#4a3a34', '#6b5648', '#99836e', '#c4ae95']);
  // Rückenkamm
  for (const [x, y, r, tx, ty] of [[25, 49, 4, 13, 33], [35, 38, 5, 27, 17], [48, 34, 5.5, 45, 8], [61, 36, 5, 63, 12], [72, 41, 4, 76, 23]]) bone(x, y, r, tx, ty);
  // Leib
  s.part(() => s.blob(DARK, X(50), 57, 33, 23, { angle: -8 * dir, rough: 0.16 }));
  s.part(() => s.blob(HIDE, X(33), 65, 16, 16, { bias: -0.04 }));
  s.part(() => {
    s.blob(HIDE, X(66), 63, 20, 19, { bias: -0.02 });
    for (const y of [72, 77]) s.line(DARK[1], [[X(46), y], [X(54), y + 3], [X(66), y + 3]]);
  });
  for (const [x, y, rx, angle] of [[33, 46, 13, -26], [47, 40, 14, -8], [62, 42, 13, 14]]) {
    s.part(() => {
      s.blob(PLATE, X(x), y, rx, 8, { angle: angle * dir });
      s.line(PLATE[0], [[X(x + 1), y - 5], [X(x - 1), y + 5]]);
      s.line(PLATE[4], [[X(x - rx + 4), y - 1], [X(x - 2), y - 5]]);
    });
  }
  cracks(s, [[X(40), 52], [X(46), 58], [X(43), 63], [X(50), 68]], false);
  // Nahes Hinterbein
  const hind = 28 - near * 9;
  s.part(() => s.limb(HIDE, at([[31, 66, 12], [hind + 13, 79 - up(near) / 2, 7.5]])));
  s.part(() => s.limb(HIDE, at([[hind + 13, 79 - up(near) / 2, 7], [hind - 1, 92 - up(near), 5.5]])));
  s.part(() => s.blob(HIDE, X(hind + 2), 95 - up(near), 8.5, 5));
  claws(hind, 95 - up(near));
  // Abgewandtes Horn
  s.part(() => s.limb(BONE, at([[87, 48, 5], [89, 34, 4], [97, 24, 2.6], [108, 22, 0.7]]), { bias: -0.2 }));
  // Kopf: Unterkiefer, Schlund, Schädel und Schnauze
  s.part(() => s.blob(HIDE, X(93), 75, 13, 6.5, { angle: 8 * dir, bias: -0.1 }));
  s.part(() => {
    s.poly(MAW, [[X(87), 65], [X(108), 68], [X(103), 74], [X(88), 73]]);
    s.blob(THROAT.slice(0, 2), X(93), 70, 6, 3);
  });
  for (const x of [93, 98, 103]) s.part(() => s.poly(BONE[3], [[X(x), 75], [X(x + 1.5), 69], [X(x + 3), 75]]));
  s.part(() => {
    s.blob(HIDE, X(85), 57, 15, 13);
    s.blob(HIDE, X(98), 63, 11, 7.5, { bias: 0.04 });
  });
  for (const x of [94, 100, 105]) s.part(() => s.poly(BONE[3], [[X(x), 67], [X(x + 1.5), 72], [X(x + 3), 67]]));
  s.rect(MAW, Math.min(X(104), X(106)), 60, 2, 2);
  s.line(PLATE[0], [[X(84), 50], [X(94), 54], [X(100), 58]], 2);
  s.part(() => s.poly(PLATE[2], [[X(76), 49], [X(85), 45], [X(96), 53], [X(88), 52], [X(78), 55]]));
  s.part(() => s.poly(MAW, [[X(87), 53], [X(99), 58], [X(96), 62], [X(89), 61]]));
  s.poly(EMBER[1], [[X(88), 55], [X(97), 58], [X(94), 61], [X(90), 60]]);
  s.poly('#ffe45c', [[X(89), 56], [X(95), 58], [X(93), 59.5], [X(90), 59]]);
  s.rect(LINE, Math.floor(X(92.5)), 57, 1, 3);
  s.rect(EMBER[2], Math.min(X(83), X(85)), 63, 2, 2);
  s.part(() => s.limb(BONE, at([[99, 77, 3], [106, 72, 2.2], [106, 64, 0.5]])));
  drool(s, X(101), 76);
  // Großes Horn
  s.part(() => {
    const path = at([[80, 49, 7.5], [70, 33, 5.8], [77, 16, 3.8], [95, 9, 0.8]]);
    s.limb(BONE, path);
    for (const [x, y, nx, ny] of [[77, 45, 5, -3], [73, 38, 5, -3], [72, 27, 4, 2], [75, 21, 4, 3]]) s.line(BONE[1], [[X(x - nx), y - ny], [X(x + nx), y + ny]]);
  });
  bone(75, 58, 3.6, 63, 54);
  // Nahes Vorderbein mit Schulterpanzer
  const fist = 74 + near * 11;
  const elbow = [59 + near * 5, 75 - up(near) / 2];
  s.part(() => s.limb(HIDE, at([[65, 58, 11], [...elbow, 8.5]])));
  s.part(() => {
    s.limb(HIDE, at([[...elbow, 8], [(elbow[0] + fist) / 2, (elbow[1] + 91 - up(near)) / 2 + 1, 10], [fist, 90 - up(near), 8.5]]));
    for (const k of [0.3, 0.6]) s.blob(PLATE, X(elbow[0] + (fist - elbow[0]) * k - 2), elbow[1] + (91 - up(near) - elbow[1]) * k - 3, 5, 3, { angle: 40 * dir });
  });
  bone(elbow[0] - 3, elbow[1], 3.4, elbow[0] - 13, elbow[1] - 6);
  s.part(() => s.blob(HIDE, X(fist + 1), 92 - up(near), 10.5, 8));
  claws(fist + 1, 94 - up(near));
  bone(61, 49, 4, 47, 36);
  bone(68, 47, 3.4, 63, 29);
  s.part(() => {
    s.blob(PLATE, X(65), 53, 13, 10, { angle: -20 * dir });
    s.line(PLATE[0], [[X(56), 56], [X(65), 51], [X(75), 55]]);
    s.line(PLATE[4], [[X(56), 50], [X(63), 46], [X(70), 47]]);
  });
  s.into(g);
}

/** Von hinten, er zieht nach oben weg: Rückenkamm, Hinterbeine und Schwanz, die Hörner ragen über den Buckel. */
function bossBack(g, step) {
  const s = sculptor(BOSS_SIZE);
  shadow(s);
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    const lift = side * step > 0 ? 7 : 0;
    // Hörner vor dem Kopf, der hinter dem Buckel liegt
    s.part(() => s.limb(BONE, [[X(11), 42, 7.5], [X(30), 33, 5.8], [X(43), 20, 3.8], [X(43), 4, 0.8]]));
    spike(s, X(24), 40, 3.4, X(36), 39);
    // Arme weiter vorn (oben), mit Klauen zur Seite
    const up = lift ? 0 : 6;
    s.part(() => s.limb(DARK, [[X(26), 52, 11], [X(44), 66 - up, 8.5]]));
    s.part(() => s.limb(HIDE, [[X(44), 66 - up, 8], [X(42), 82 - up, 9.5]], { bias: -0.1 }));
    s.part(() => s.blob(HIDE, X(42), 83 - up, 9, 7, { bias: -0.1 }));
    for (const dx of [-5, 1, 7]) s.part(() => s.limb(BONE, [[X(42 + dx), 85 - up, 2.2], [X(43 + dx), 92 - up, 0.5]], { bias: -0.15 }));
    spike(s, X(34), 46, 4, X(50), 34);
    spike(s, X(38), 52, 3.4, X(54), 48);
    s.part(() => {
      s.blob(PLATE, X(29), 50, 14, 10, { angle: side * 26 });
      s.line(PLATE[0], [[X(20), 52], [X(29), 47], [X(39), 53]]);
      s.line(PLATE[4], [[X(21), 46], [X(28), 43], [X(35), 45]]);
    });
  }
  // Buckel und Hüfte
  s.part(() => s.blob(DARK, 56, 53, 29, 27, { rough: 0.16 }));
  s.part(() => s.blob(HIDE, 56, 72, 24, 17, { bias: -0.04 }));
  for (const side of [-1, 1]) {
    const X = (x) => 56 + side * x;
    const lift = side * step > 0 ? 7 : 0;
    s.part(() => s.limb(HIDE, [[X(17), 70, 13], [X(29), 83 - lift / 2, 9]]));
    s.part(() => s.limb(HIDE, [[X(29), 83 - lift / 2, 8], [X(23), 96 - lift, 6.5]]));
    s.part(() => s.blob(DARK, X(23), 98 - lift, 9, 5.5));
    for (const dx of [-5, 0, 5]) s.part(() => s.limb(BONE, [[X(23 + dx), 100 - lift, 1.8], [X(23 + dx * 1.4), 105 - lift, 0.5]], { bias: -0.1 }));
    cracks(s, [[X(14), 45], [X(20), 52], [X(17), 58], [X(23), 65]], false);
  }
  // Rückenplatten von vorn (oben) nach hinten, jede mit ihrem Dorn
  for (const [y, w, r, h] of [[34, 13, 4.5, 17], [47, 18, 5.5, 21], [60, 16, 5, 19], [72, 11, 4, 14]]) {
    s.part(() => {
      s.blob(PLATE, 56, y, w, 8);
      s.line(PLATE[4], [[56 - w + 4, y - 2], [52, y - 5]]);
      s.line(PLATE[0], [[56 - w + 3, y + 3], [56, y + 6], [56 + w - 3, y + 3]]);
    });
    spike(s, 56, y + 1, r, 56, y - h);
  }
  // Schwanz zum Betrachter hin, pendelt mit den Schritten
  const sway = step * 6;
  s.part(() => s.limb(DARK, [[56, 79, 9.5], [56 + sway, 91, 7], [57 + sway * 1.8, 101, 4.5], [64 + sway * 2.4, 107, 1.6]], { bias: 0.08 }));
  for (const [x, y] of [[56 + sway * 0.4, 84], [56 + sway, 93]]) spike(s, x, y, 2.6, x, y - 8);
  s.into(g);
}

/** Bau des Bosses: Felsenschlund mit Rippenbogen, Kratzspuren und abgenagten Knochen. */
export function lair(g) {
  const s = sculptor(LAIR_SIZE);
  const ROCK = ['#1f1d29', '#33303f', '#4a4553', '#66606f', '#8a8390'];
  s.creep(['#241018cc', '#3a1620cc', '#24101877'], 32, 49, 30, 12, 5);
  // Schroffer Fels: Blöcke mit hellen und dunklen Flächen, hinten hoch, seitlich Zacken
  const rock = (outline, lit, dark) => s.part(() => {
    s.poly(ROCK[2], outline);
    s.poly(ROCK[3], lit);
    s.poly(ROCK[1], dark);
  });
  rock([[14, 34], [18, 14], [26, 5], [31, 10], [38, 3], [47, 13], [51, 34]], [[18, 15], [26, 6], [29, 14], [22, 24], [16, 30]], [[38, 4], [47, 13], [50, 32], [42, 22], [36, 12]]);
  rock([[2, 49], [3, 30], [9, 14], [14, 24], [20, 22], [21, 49], [10, 54]], [[4, 31], [9, 16], [12, 26], [8, 38]], [[14, 26], [20, 23], [21, 48], [15, 50]]);
  rock([[62, 48], [60, 25], [54, 12], [50, 23], [44, 22], [43, 49], [54, 54]], [[46, 24], [50, 24], [54, 14], [56, 28], [48, 34]], [[60, 26], [62, 47], [55, 52], [54, 34]]);
  for (const path of [[[24, 12], [27, 20], [24, 24]], [[41, 12], [39, 18], [43, 21]], [[10, 40], [13, 46]], [[55, 36], [52, 42], [54, 46]]]) s.line(ROCK[0], path);
  s.part(() => s.blob(ROCK, 8, 52, 6, 4.5, { rough: 0.3 }));
  s.part(() => s.blob(ROCK, 56, 52, 7, 5, { rough: 0.3 }));
  // Schlund
  s.part(() => {
    s.poly('#14060c', [[17, 48], [19, 33], [25, 25], [33, 22], [42, 27], [46, 37], [47, 48], [32, 53]]);
    s.blob(['#22070f', '#3a0c18'], 32, 45, 11, 7);
  });
  // Rippenbogen über dem Eingang
  for (const side of [-1, 1]) {
    s.part(() => s.limb(BONE, [[32 + side * 16, 50, 2.8], [32 + side * 18, 38, 2.4], [32 + side * 13, 26, 1.9], [32 + side * 4, 19, 0.6]]));
  }
  // Augen im Dunkeln glimmen nicht: Er ist meist fort. Nur Glut am Grund.
  for (const [x, y] of [[29, 47], [36, 45], [32, 49]]) s.dot('#c2451c', x, y);
  // Kratzspuren am Fels
  for (const x of [6, 9, 12]) s.line('#14121c', [[x, 29], [x + 3, 38]]);
  // Schädel und Knochen
  s.part(() => {
    s.blob(BONE, 24, 55, 5, 4);
    s.rect(LINE, 21, 54, 2, 2);
    s.rect(LINE, 26, 54, 2, 2);
  });
  for (const [ax, ay, bx, by] of [[37, 56, 47, 53], [9, 50, 16, 55], [40, 59, 45, 60]]) {
    s.part(() => {
      s.limb(BONE, [[ax, ay, 1.3], [bx, by, 1.3]]);
      s.blob(BONE, ax, ay, 2.2, 2.2);
      s.blob(BONE, bx, by, 2.2, 2.2);
    });
  }
  s.into(g);
}

export const BOSS_ART = {
  boss: (g) => boss(g),
  'boss-walkA': (g) => boss(g, { left: 7, right: -1 }),
  'boss-walkB': (g) => boss(g, { left: -1, right: 7 }),
  'boss-sleep': (g) => boss(g, { sleep: true }),
  // l, r: nach links und rechts, up: vom Betrachter weg. A und B sind die beiden Schritte.
  'boss-l': (g) => bossSide(g, -1, 0),
  'boss-lA': (g) => bossSide(g, -1, 1),
  'boss-lB': (g) => bossSide(g, -1, -1),
  'boss-r': (g) => bossSide(g, 1, 0),
  'boss-rA': (g) => bossSide(g, 1, 1),
  'boss-rB': (g) => bossSide(g, 1, -1),
  'boss-up': (g) => bossBack(g, 0),
  'boss-upA': (g) => bossBack(g, 1),
  'boss-upB': (g) => bossBack(g, -1),
  lair,
};
