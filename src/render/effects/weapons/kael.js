import { clamp, curve, disc, dot, glow, heading, line, LINE, makeSprite, mix, noise, offset, puff, ringFine, sparks, stamp, stroke } from './fine.js';

// Kaels Geschütze sind schweres Handwerk: Mündungsfeuer aus jedem Rohr, Hülsen, Pulverdampf,
// Granaten, die man fliegen sieht, und Krater, die liegen bleiben.

const K = { steel: '#8f9ba8', iron: '#55606e', deep: '#2a313c', orange: '#ff9a2e', yellow: '#ffe45c', red: '#ff5a1a', brass: '#d9a441', olive: '#7a8947' };
const FIRE = '255,154,46';

const shell = makeSprite(22, ({ rect, poly, outline }) => {
  poly(K.steel, [[11, 2], [14, 7], [14, 15], [8, 15], [8, 7]]);
  rect(K.iron, 12, 7, 2, 8);
  rect(K.deep, 9, 15, 4, 3);
  poly(K.iron, [[8, 14], [6, 20], [9, 18]]);
  poly(K.iron, [[14, 14], [16, 20], [13, 18]]);
  outline();
  rect(K.orange, 8, 8, 6, 2);
  rect('#ffffff', 9, 4, 1, 3);
  rect(K.yellow, 9, 18, 4, 1);
});

const casing = makeSprite(14, ({ rect, outline }) => {
  rect(K.brass, 6, 3, 3, 8);
  outline();
  rect('#fff0a0', 6, 4, 1, 6);
  rect('#8a6420', 6, 10, 3, 1);
});

/** Mündungsfeuer in Richtung angle, age 0 bis 2: Zunge, Stern der Mündungsbremse, Licht. */
function muzzle(ctx, at, angle, age, f, size) {
  if (age < 0 || age > 2) return;
  const k = [1, 0.75, 0.45][age] * size;
  glow(ctx, FIRE, offset(at, angle, f, 6 * k), 22 * k, f, 1.3);
  const tongue = (ahead, aside, wide, color) => {
    const point = (t) => offset(at, angle, f, t * ahead, t * aside);
    stroke(ctx, color, point, 0, 1, (s) => wide * Math.sin(Math.min(1, 0.3 + s * 0.7) * Math.PI) + 0.7, f);
  };
  for (const side of [-1, 1]) {
    tongue(7 * k, side * 14 * k, 5 * k, K.red);
    tongue(6 * k, side * 11 * k, 2.6 * k, K.yellow);
  }
  tongue(27 * k, 0, 11 * k, K.red);
  tongue(22 * k, 0, 8 * k, K.orange);
  tongue(16 * k, 0, 5 * k, K.yellow);
  tongue(10 * k, 0, 2.6 * k, '#ffffff');
}

/** Leuchtspur zwischen a und b, share 0 bis 1 (Kopf). */
function tracer(ctx, a, b, share, f, size) {
  const point = (t) => mix(a, b, t);
  const head = Math.min(1, share);
  const tail = Math.max(0, share - 0.5);
  stroke(ctx, `rgba(${FIRE},0.28)`, point, tail, head, (s) => (3 + s * 6) * size, f);
  stroke(ctx, K.red, point, tail, head, (s) => (1 + s * 3.5) * size, f);
  stroke(ctx, K.orange, point, mix({ x: tail, y: 0 }, { x: head, y: 0 }, 0.25).x, head, (s) => (1 + s * 2.6) * size, f);
  stroke(ctx, K.yellow, point, mix({ x: tail, y: 0 }, { x: head, y: 0 }, 0.55).x, head, (s) => (1 + s * 1.6) * size, f);
  disc(ctx, '#ffffff', point(head), 1.6 * size, f);
}

/** Aufschlag eines Geschosses, age ab 0 Bilder. */
function strike(ctx, at, age, angle, f, size, seed) {
  if (age < 0 || age > 5) return;
  if (age < 2) {
    glow(ctx, FIRE, at, (20 - age * 5) * size, f, 1.4);
    disc(ctx, K.orange, at, (7 - age * 2) * size, f);
    disc(ctx, K.yellow, at, (5 - age * 2) * size, f);
    disc(ctx, '#ffffff', at, (3 - age * 1.5) * size, f);
    for (let i = 0; i < 5; i++) {
      const a = noise(seed + i) * Math.PI * 2;
      line(ctx, K.yellow, offset(at, a, f, (12 + noise(seed + i, 1) * 8) * size), offset(at, a, f, 4), 2.5, f, true);
    }
  }
  sparks(ctx, at, age, f, { count: 8, speed: 5 * size, seed, colors: [K.yellow, K.orange, '#ffffff'], fall: 0.8 });
  if (age > 0) {
    for (let i = 0; i < 3; i++) {
      const far = age * (2 + noise(seed + i, 3) * 2);
      puff(ctx, { x: at.x + (i - 1) * (3 + age) * f, y: at.y + (8 - far) * f }, (2.5 + age) * size, f, clamp(1 - age / 6), ['92,80,64', '156,138,108']);
    }
  }
}

/** Quer zum Rohr liegende Mündungen in feinen Pixeln, je Geschütz und Ausbaustufe. */
const BARRELS = { plasma: [[-5.5, 5.5], [-5.5, 5.5], [-5.5, 5.5]], turret: [[0], [-3.5, 3.5], [-5, 0, 5]] };

/** Geschütz: Die Rohre feuern abwechselnd, Hülsen fliegen, der Dampf steht kurz vor dem Turm. */
export const turret = {
  cycle: 24,
  impact: 4,
  draw(ctx, { from, to, u, beat, power, type = 'plasma' }) {
    const f = u / 2;
    const angle = heading(from, to);
    const barrels = BARRELS[type][power] ?? BARRELS[type][2];
    const size = (type === 'turret' ? 0.75 : 1) + power * 0.1;
    for (let shot = 0; shot < 4; shot++) {
      const age = (beat - shot * 3 + 12) % 12;
      const barrel = barrels[shot % barrels.length];
      const mouth = offset(from, angle, f, 0, barrel);
      const hit = offset(to, angle, f, 0, barrel * 1.8 + (noise(shot) - 0.5) * 8);
      if (age >= 1 && age < 8) {
        // Dampf zieht nach vorn und oben ab.
        const drift = offset(mouth, angle, f, 6 + age * 3, barrel * age * 0.2);
        puff(ctx, { x: drift.x, y: drift.y - age * 1.8 * f }, (2 + age * 1.1) * size, f, clamp(1 - age / 8));
      }
      if (age < 7) {
        const side = barrel < 0 || (barrel === 0 && shot % 2) ? -1 : 1;
        const p = offset(mouth, angle, f, -22 - age * 3, side * (8 + age * 6));
        stamp(ctx, casing, { x: p.x, y: p.y + (age * age * 0.9 - age * 4) * f }, angle + age * 1.4 * side, f, size);
      }
      if (age < 4) tracer(ctx, mouth, hit, (age + 1.3) / 4.3, f, size);
      muzzle(ctx, mouth, angle, age, f, size);
      strike(ctx, hit, age - 4, angle, f, size, shot * 31);
    }
  },
};

const HIT = 13;
/** Die Granaten einer Salve: Versatz des Einschlags (feine Pixel) und wie viele Bilder später er kommt. */
const SALVO = [[0, 0, 0], [-22, -8, 3], [20, 10, 6]];
/** Mündungen der ausgefahrenen Rohre des Wachbunkers in feinen Pixeln über der Turmmitte (from), je Stufe. */
const MOUTHS = [[[0, -9]], [[-7.5, -9], [9, -9]], [[-11, -6], [0, -9], [11, -6]]];

/** Höhe des Wurfs in Pixeln. */
const lob = (a, b) => Math.max(52, Math.hypot(b.x - a.x, b.y - a.y) * 0.7);

const salvo = (to, f, power) => SALVO.slice(0, power + 1).map(([x, y, late]) => ({ hit: { x: to.x + x * f, y: to.y + y * f }, late }));

function barrage(ctx, { from, to, u, beat, power }) {
  const f = u / 2;
  const mouths = MOUTHS[Math.min(2, power)];
  for (const [n, { hit, late }] of salvo(to, f, power).entries()) {
    const age = beat - late;
    const [mx, my] = mouths[n % mouths.length];
    const mouth = { x: from.x + mx * f, y: from.y + my * f };
    if (age < 0) continue;
    if (age < 10) {
      for (let k = 0; k < 4; k++) {
        const drift = { x: mouth.x + (k - 1.5) * (2 + age * 1.3) * f, y: mouth.y - (3 + age * 2.4 + (k % 2) * 5) * f };
        puff(ctx, drift, 3 + age * 0.9 - k * 0.4, f, clamp(1 - age / 10));
      }
    }
    const path = (t) => curve(mouth, hit, 0, t, lob(mouth, hit) * 2);
    if (age > 0 && age < HIT) {
      const share = age / HIT;
      // Schatten am Boden verrät, wo sie ist.
      disc(ctx, 'rgba(0,0,0,0.4)', mix({ x: mouth.x, y: mouth.y + 30 * f }, { x: hit.x, y: hit.y + 10 * f }, share), 5, f, 0.45);
      for (let k = 7; k > 0; k--) {
        const s = share - k * 0.028;
        if (s > 0) puff(ctx, path(s), 1.5 + k * 0.6, f, 1 - k / 8);
      }
      const p = path(share);
      const angle = heading(path(Math.max(0, share - 0.04)), path(Math.min(1, share + 0.04)));
      const tail = offset(p, angle, f, -9);
      glow(ctx, FIRE, tail, 8, f);
      line(ctx, K.orange, offset(p, angle, f, -17 - (beat % 2) * 3), tail, 3.5, f, true);
      line(ctx, K.yellow, offset(p, angle, f, -13), tail, 1.6, f);
      stamp(ctx, shell, p, angle, f);
    }
    muzzle(ctx, mouth, 0, age, f, 1.1);
  }
}

/** Granateneinschlag: Blitz, brodelnder Feuerball, Druckwelle, Brocken, Rauch, darunter der Krater. */
function explode(ctx, at, age, beat, f, size, seed) {
  if (age < 0) return;
  const foot = { x: at.x, y: at.y + 9 * f };
  const wide = size * Math.min(1, (age + 1) / 3);
  disc(ctx, '#4a4038', foot, wide * 1.15, f, 0.42);
  disc(ctx, '#17120f', foot, wide * 0.85, f, 0.42);
  for (let i = 0; i < 9; i++) {
    const a = noise(seed + i) * Math.PI * 2;
    const far = wide * (0.3 + noise(seed + i, 1) * 0.6);
    dot(ctx, (beat + i) % 3 ? K.red : '#8a3010', foot.x + Math.cos(a) * far * f, foot.y + Math.sin(a) * far * 0.4 * f, f, 2);
  }
  if (age > 11) return;
  if (age < 6) {
    ringFine(ctx, age < 2 ? '#ffe45c' : `rgba(176,158,122,${1 - age / 6})`, foot, size * (1.1 + age * 0.55), f, { squash: 0.42, size: age < 3 ? 3 : 2 });
  }
  // Rauch hinter und über dem Feuer
  if (age > 2) {
    for (let i = 0; i < 6; i++) {
      const rise = (age - 2) * (2.2 + noise(seed + i, 4) * 2);
      puff(ctx, { x: at.x + (noise(seed + i, 5) - 0.5) * size * 1.7 * f, y: at.y - rise * f }, size * (0.34 + age * 0.025), f, clamp(1 - (age - 3) / 9), ['48,44,56', '104,96,112']);
    }
  }
  if (age < 6) {
    const heat = [1, 1.2, 1.1, 0.9, 0.65, 0.4][age];
    glow(ctx, FIRE, at, size * 2.4 * heat, f, 1.3);
    const layers = [[K.red, 1], [K.orange, 0.78], [K.yellow, 0.52], ['#ffffff', 0.26]];
    for (const [n, [color, share]] of layers.entries()) {
      if (n === 3 && age > 2) break;
      // Jede Schicht aus mehreren Ballen, so brodelt der Rand.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + n + age * 0.5;
        const p = { x: at.x + Math.cos(a) * size * 0.45 * share * heat * f, y: at.y + Math.sin(a) * size * 0.34 * share * heat * f - age * 1.5 * f };
        disc(ctx, color, p, size * (0.34 + noise(seed + i, n) * 0.28) * share * heat, f, 0.85);
      }
      disc(ctx, color, { x: at.x, y: at.y - age * 1.5 * f }, size * 0.62 * share * heat, f, 0.8);
    }
  }
  // Brocken im Bogen
  for (let i = 0; i < 12 && age < 9; i++) {
    const side = (noise(seed + i, 6) - 0.5) * 9;
    const high = age * (5 + noise(seed + i, 7) * 5) - age * age * 0.85;
    const p = { x: at.x + side * age * f, y: at.y - high * f };
    const big = 2 + (i % 3);
    dot(ctx, LINE, p.x, p.y, f, big + 2);
    dot(ctx, i % 3 ? '#8a7a5c' : K.orange, p.x, p.y, f, big);
  }
  sparks(ctx, at, age, f, { count: 14, speed: size * 0.45, seed: seed + 9, colors: [K.yellow, K.orange, '#ffffff'], fall: 1 });
}

function blasts(ctx, { to, u, beat, power }) {
  const f = u / 2;
  for (const [n, { hit, late }] of salvo(to, f, power).entries()) explode(ctx, hit, beat - late - HIT, beat, f, n ? 15 : 21 + power * 2, n * 50);
}

/** Straßenturm: eine Salve aus den Rohren im hohen Bogen, mit jeder Ausbaustufe eine Granate mehr. */
export const tower = { cycle: 32, impact: HIT, draw: barrage, over: blasts };
