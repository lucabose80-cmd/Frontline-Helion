import { clamp, curve, disc, dot, glow, heading, line, LINE, makeSprite, mix, noise, offset, puff, ringFine, sparks, stamp, stroke } from './fine.js';

// Vantas Waffen wachsen aus dem, was man am Turm sieht: aus der Linse im Sichelschnabel fliegen
// Schattensicheln, aus den Krallen des Lauerpostens schlagen Dornenranken.

const V = { edge: '#8a74b8', mid: '#5c4a86', dark: '#33265a', black: '#1c1434', violet: '#b45cff', glow: '#ecd6ff', gold: '#ffd34d' };
const VIOLET = '180,92,255';
const GOLD = '255,211,77';
const WISP = ['28,20,52', '74,45,125'];

/** Sichel mit der Schneide außen. */
const blade = makeSprite(34, (g) => {
  const { poly, rect, outline } = g;
  const arc = (r, from, to, dx = 0, dy = 0) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = from + ((to - from) * i) / 12;
      return [17 + dx + Math.cos(a) * r, 17 + dy + Math.sin(a) * r];
    });
  const outer = arc(14, -2.9, 0.75);
  poly(V.mid, [...outer, ...arc(10, -2.6, 0.55, -2, 4).reverse()]);
  poly(V.violet, [...outer, ...arc(12.5, -2.8, 0.65, -0.5, 1.2).reverse()]);
  outline();
  for (const [x, y] of arc(13.4, -2.3, 0.1)) rect(V.glow, Math.round(x), Math.round(y), 1, 1);
  for (const [x, y] of arc(9.6, -2, -0.2, -0.5, 1.5)) rect(V.black, Math.round(x), Math.round(y), 2, 1);
});

/** Kugel aus Schatten vor der Linse: Schlieren ziehen hinein. */
function charge(ctx, at, age, f, size) {
  const r = size * clamp(age / 7);
  glow(ctx, VIOLET, at, r * 2.6 + 4, f);
  for (let i = 0; i < 9; i++) {
    const t = (age * 0.17 + noise(i)) % 1;
    const a = noise(i, 1) * Math.PI * 2 + t * 2.4;
    const far = (1 - t) * (size * 3.4);
    const point = (s) => ({ x: at.x + Math.cos(a + s * 0.7) * (far + (1 - s) * 7) * f, y: at.y + Math.sin(a + s * 0.7) * (far + (1 - s) * 7) * f });
    stroke(ctx, i % 3 ? V.violet : V.glow, point, 0, 1, (s) => 0.6 + s, f);
  }
  disc(ctx, V.violet, at, r + 1.5, f);
  disc(ctx, V.black, at, r, f);
  dot(ctx, V.glow, at.x - r * 0.4 * f, at.y - r * 0.4 * f, f, 2);
}

/** Zwei Sicheln in weitem Bogen von links und rechts. share 0 bis 1. */
function sickles(ctx, from, to, share, beat, f, scale) {
  for (const side of [-1, 1]) {
    const path = (t) => curve(from, to, side * 0.34, t);
    // Schatten ihrer Bahn
    stroke(ctx, 'rgba(74,45,125,0.55)', path, Math.max(0, share - 0.42), share, (t) => 1 + t * 5 * scale, f);
    stroke(ctx, `rgba(${VIOLET},0.75)`, path, Math.max(0, share - 0.3), share, (t) => 1 + t * 2, f);
    const spin = side * beat * 1.7;
    for (const [back, alpha] of [[0.2, 0.25], [0.1, 0.45]]) {
      if (share > back) stamp(ctx, blade, path(share - back), spin - side * back * 9, f, scale, `rgba(${VIOLET},${alpha})`);
    }
    const p = path(share);
    glow(ctx, VIOLET, p, 15 * scale, f);
    stamp(ctx, blade, p, spin, f, scale);
  }
}

/** Ein gezackter Riss aus der Linse zum Versteck hinter dem Ziel. */
function lash(ctx, from, to, share, beat, f) {
  if (share <= 0) return;
  const angle = heading(from, to);
  const point = (t) => offset(mix(from, to, t), angle, f, 0, Math.sin(t * 23 + beat * 2.1) * 5 * Math.sin(t * Math.PI) + Math.sin(t * 51 - beat) * 2);
  stroke(ctx, `rgba(${VIOLET},0.3)`, point, 0, share, () => 7, f);
  stroke(ctx, V.black, point, 0, share, () => 4, f);
  stroke(ctx, V.violet, point, 0, share, () => 2, f);
  stroke(ctx, V.glow, point, Math.max(0, share - 0.3), share, () => 1, f);
}

/** Ein Schnitt quer durch at: eine Sichelspur, die vorn hell ist und hinten verblasst. */
function slash(ctx, at, angle, age, f, long, delay = 0) {
  const a = age - delay;
  if (a < 0 || a > 6) return;
  const head = clamp((a + 1) / 2.5);
  const tail = clamp((a - 1.5) / 5);
  const point = (t) => offset(at, angle, f, (t - 0.5) * long, Math.sin(t * Math.PI) * long * 0.17);
  const shape = (wide) => (t, s) => wide * Math.sin(Math.min(1, s * 1.04) * Math.PI) + 0.6;
  stroke(ctx, `rgba(${VIOLET},0.3)`, point, tail, head, shape(9), f);
  stroke(ctx, LINE, point, tail, head, shape(6.5), f);
  stroke(ctx, V.violet, point, tail, head, shape(4.5), f);
  if (a < 4) stroke(ctx, '#ffffff', point, tail, head, shape(1.6), f);
}

/** Dorn, der krumm aus dem Boden wächst. */
function spine(ctx, foot, f, height, width, lean) {
  if (height < 2) return;
  const point = (t) => ({ x: foot.x + lean * t * t * f, y: foot.y - height * t * f });
  const taper = (w) => (s, t) => Math.max(1, w * Math.sqrt(Math.max(0, 1 - t)));
  stroke(ctx, LINE, point, 0, 1, taper(width + 2.5), f);
  stroke(ctx, V.mid, point, 0, 1, taper(width), f);
  stroke(ctx, V.violet, (t) => ({ x: point(t).x - width * 0.22 * (1 - t) * f, y: point(t).y }), 0.1, 1, taper(width * 0.45), f);
  stroke(ctx, V.glow, point, 0.72, 0.98, () => 1, f);
}

/** Implosion mit Splittern und Schattenschwaden. */
function burst(ctx, at, age, f, size, seed) {
  if (age < 0 || age > 9) return;
  if (age < 3) {
    glow(ctx, VIOLET, at, size * 2, f, 1.5);
    disc(ctx, V.violet, at, size * (0.75 - age * 0.2), f);
    disc(ctx, age < 1 ? '#ffffff' : V.black, at, size * (0.45 - age * 0.1), f);
  }
  if (age < 6) ringFine(ctx, age < 2 ? V.glow : `rgba(${VIOLET},${1 - age / 7})`, at, size * (0.6 + age * 0.4), f, { squash: 0.6, gaps: 7, turn: age * 0.4 });
  sparks(ctx, at, age, f, { count: 11, speed: size * 0.35, seed, colors: [V.violet, V.glow, V.edge], fall: 0.4 });
  for (let i = 0; i < 4; i++) {
    const rise = age * (1.6 + noise(seed + i));
    puff(ctx, { x: at.x + (noise(seed + i, 2) - 0.5) * size * 2 * f, y: at.y - rise * f }, 3 + age * 0.7, f, clamp(1 - age / 9), WISP);
  }
}

/** Der zweite Schlag: Hinter dem Ziel glühen Augen auf, dann reißen drei Krallen quer hindurch. */
function claws(ctx, { to, u, beat, power }) {
  const f = u / 2;
  const age = beat - 13;
  if (age > -9 && age < 6) {
    const back = { x: to.x, y: to.y - 25 * f };
    disc(ctx, 'rgba(11,7,20,0.8)', back, 17, f, 0.85);
    disc(ctx, V.black, back, 11, f, 0.85);
    for (const side of [-1, 1]) {
      const eye = { x: back.x + side * 7 * f, y: back.y };
      glow(ctx, GOLD, eye, 7, f);
      line(ctx, V.gold, { x: eye.x + side * 3 * f, y: eye.y - 2 * f }, { x: eye.x - side * 2 * f, y: eye.y + f }, age < -5 ? 1.5 : 2.5, f);
    }
  }
  for (const row of [-1, 0, 1]) slash(ctx, { x: to.x + row * 10 * f, y: to.y + row * 4 * f }, -2.3, age, f, 56 + power * 6, row + 1 > 1 ? 1 : 0);
  burst(ctx, to, age - 1, f, 13 + power, 40);
}

/** Geschütz: Die Linse lädt auf und schickt zwei Sicheln, die sich im Ziel kreuzen. */
export const turret = {
  cycle: 26,
  impact: 13,
  draw(ctx, { from, to, u, beat, power, again, type }) {
    const f = u / 2;
    const scale = (type === 'turret' ? 0.8 : 1) + power * 0.08;
    if (beat < 6) charge(ctx, from, beat + 1, f, 6 * scale);
    if (again) {
      const end = { x: to.x, y: to.y - 25 * f };
      if (beat >= 5 && beat < 13) lash(ctx, from, end, clamp((beat - 4) / 4), beat, f);
      return;
    }
    if (beat >= 5 && beat < 9) {
      glow(ctx, VIOLET, from, 16 - (beat - 5) * 3, f, 1.4);
      ringFine(ctx, V.glow, from, 4 + (beat - 5) * 5, f, { gaps: 5, turn: beat });
    }
    if (beat >= 6 && beat < 13) sickles(ctx, from, to, (beat - 5) / 8, beat, f, scale);
  },
  over(ctx, shot) {
    if (shot.again) return claws(ctx, shot);
    const { to, u, beat, power } = shot;
    const f = u / 2;
    const age = beat - 13;
    if (age < 0) return;
    const foot = { x: to.x, y: to.y + 11 * f };
    if (age < 8) for (const [x, lean, size] of [[-16, -9, 0.7], [15, 10, 0.8], [0, 2, 1]]) spine(ctx, { x: foot.x + x * f, y: foot.y }, f, (24 + power * 6) * size * ([0.6, 1.1, 1, 1, 0.9, 0.7, 0.45, 0.2][age] ?? 0), 7 * size, lean);
    for (const side of [-1, 1]) slash(ctx, to, side * 0.85, age, f, 46 + power * 8);
    burst(ctx, to, age, f, 13 + power * 2, 7);
  },
};

/** Eine Kralle wie die des Lauerpostens: wächst aus dem Boden (grow) und klappt nach innen (shut). side: -1 links. */
function fang(ctx, foot, f, side, high, grow, shut, scale = 1) {
  if (grow <= 0.05) return;
  const tall = high * grow * scale;
  const point = (t) => ({
    x: foot.x + side * (Math.sin(t * Math.PI * 0.85) * 13 - shut * 30 * t * t) * scale * f,
    y: foot.y - tall * t * (1 - 0.2 * shut * t) * f,
  });
  const taper = (w) => (s, t) => Math.max(1, w * scale * Math.sqrt(Math.max(0, 1 - t)));
  stroke(ctx, LINE, point, 0, 1, taper(17), f);
  stroke(ctx, '#4f427a', point, 0, 1, taper(14), f);
  stroke(ctx, '#6b5aa8', (t) => ({ x: point(t).x - 2.5 * (1 - t) * scale * f, y: point(t).y }), 0, 1, taper(8), f);
  stroke(ctx, '#8270bd', (t) => ({ x: point(t).x - 4 * (1 - t) * scale * f, y: point(t).y }), 0.1, 0.9, taper(3), f);
  stroke(ctx, V.glow, point, 0.82, 1, () => 1.5, f);
  // Dornen außen
  for (const t of [0.28, 0.52]) {
    const p = point(t);
    const tip = { x: p.x + side * (13 - t * 8) * scale * f, y: p.y - 6 * scale * f };
    line(ctx, LINE, tip, p, 5 * scale, f, true);
    line(ctx, '#8270bd', { x: tip.x - side * f, y: tip.y + f }, p, 2.5 * scale, f, true);
  }
}

/** Der Blick des Lauerpostens: Das Auge flammt auf, ein Riss kriecht vom Turm unter das Ziel. */
function gaze(ctx, { from, to, u, beat }) {
  const f = u / 2;
  if (beat >= 22) return;
  const flare = 1 + (beat % 3) * 0.2;
  glow(ctx, GOLD, from, (8 + Math.min(beat, 8)) * flare * (beat > 14 ? 0.6 : 1), f);
  line(ctx, V.gold, { x: from.x, y: from.y - (5 + flare * 2) * f }, { x: from.x, y: from.y + (5 + flare * 2) * f }, 1.8, f);
  line(ctx, '#fff0a0', { x: from.x - 6 * flare * f, y: from.y }, { x: from.x + 6 * flare * f, y: from.y }, 1, f);
  const start = { x: from.x, y: from.y + 24 * f };
  const end = { x: to.x, y: to.y + 14 * f };
  const angle = heading(start, end);
  // Zackig wie ein Sprung im Boden: feste Knicke, keine Welle.
  const kink = (k) => (k % 8 === 0 ? 0 : (noise(k, 9) - 0.5) * 13);
  const crooked = (t) => {
    const k = Math.min(7, Math.floor(t * 8));
    return offset(mix(start, end, t), angle, f, 0, kink(k) + (kink(k + 1) - kink(k)) * (t * 8 - k));
  };
  const share = clamp(beat / 9);
  const fade = beat > 17 ? clamp(1 - (beat - 17) / 5) : 1;
  stroke(ctx, `rgba(11,7,20,${0.85 * fade})`, crooked, 0, share, (s) => 4.5 - s * 2.5, f);
  stroke(ctx, `rgba(${VIOLET},${fade})`, crooked, 0, share, () => 1, f);
  if (share < 1) {
    // Das Auge wandert voraus, wo der Riss gerade ist.
    const head = crooked(share);
    glow(ctx, GOLD, head, 8, f, 1.3);
    dot(ctx, '#fff0a0', head.x, head.y, f, 3);
  }
}

/** Unter dem Ziel brechen zwei Krallen hervor, so geformt wie die des Turms, und schnappen zu. */
function snap(ctx, { to, u, beat, power }) {
  const f = u / 2;
  const foot = { x: to.x, y: to.y + 15 * f };
  const age = beat - 13;
  const open = clamp((beat - 6) / 6) * clamp(1 - (age - 7) / 7);
  if (open > 0.05) {
    disc(ctx, `rgba(${VIOLET},0.5)`, foot, open * (36 + power * 4) + 2, f, 0.4);
    disc(ctx, 'rgba(11,7,20,0.85)', foot, open * (36 + power * 4), f, 0.4);
  }
  if (beat < 8) return;
  const grow = age < 6 ? clamp((beat - 7) / 4) : clamp(1 - (age - 6) / 7);
  const shut = clamp((age + 1) / 2);
  const high = 56 + power * 7;
  burst(ctx, { x: to.x, y: to.y - 8 * f }, age, f, 9 + power, 3);
  for (const side of [-1, 1]) fang(ctx, { x: foot.x + side * 30 * f, y: foot.y }, f, side, high, grow, shut);
  if (age >= 0 && age < 7) ringFine(ctx, age < 2 ? V.glow : `rgba(${VIOLET},${1 - age / 8})`, foot, 30 + age * 9, f, { squash: 0.42, size: 2 });
  // Funken, wo die Spitzen aufeinanderschlagen
  if (age >= 0 && age < 5) sparks(ctx, { x: to.x, y: foot.y - high * 0.8 * f }, age, f, { count: 12, speed: 6, seed: 11, colors: [V.glow, V.violet, '#ffffff'] });
}

/** Straßenturm: Blick und Riss, dann schnappen die Krallen zu. Beim zweiten Mal reißen Krallen von hinten. */
export const tower = {
  cycle: 32,
  impact: 13,
  draw: (ctx, shot) => shot.again || gaze(ctx, shot),
  over: (ctx, shot) => (shot.again ? claws(ctx, shot) : snap(ctx, shot)),
};
