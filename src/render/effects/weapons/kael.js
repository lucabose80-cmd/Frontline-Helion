import { clamp, disc, glow, heading, line, makeSprite, mix, noise, offset, puff, sparks, stamp, stroke } from './fine.js';

// Kaels Geschütze sind schweres Handwerk: Mündungsfeuer aus jedem Rohr, Hülsen, Pulverdampf,
// Leuchtspuren und harte Einschläge.

const K = { steel: '#8f9ba8', iron: '#55606e', deep: '#2a313c', orange: '#ff9a2e', yellow: '#ffe45c', red: '#ff5a1a', brass: '#d9a441', olive: '#7a8947' };
const FIRE = '255,154,46';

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

/** Quer zum Rohr liegende Mündungen in feinen Pixeln. */
const BARRELS = [-5, 5];

/**
 * Die Rohre feuern abwechselnd, Hülsen fliegen, der Dampf steht kurz vor dem Turm.
 * mouthAt: wo das Rohr mit dem Versatz barrel (feine Pixel) mündet.
 */
const cannon = (mouthAt) => ({
  cycle: 24,
  impact: 4,
  draw(ctx, { from, to, u, beat, power }) {
    const f = u / 2;
    const angle = heading(from, to);
    const size = 1 + power * 0.1;
    for (let shot = 0; shot < 4; shot++) {
      const age = (beat - shot * 3 + 12) % 12;
      const barrel = BARRELS[shot % BARRELS.length];
      const mouth = mouthAt(from, angle, f, barrel);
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
});

/** Geschütz: Der Kopf dreht sich, die Rohre liegen quer zum Schuss. */
export const turret = cannon((from, angle, f, barrel) => offset(from, angle, f, 0, barrel));
/** Straßenturm: Die Rohre stehen fest nebeneinander. */
export const tower = cannon((from, angle, f, barrel) => ({ x: from.x + barrel * f, y: from.y }));
