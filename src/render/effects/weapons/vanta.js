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

/** Dornenranke von der Kralle zum Ziel, gewachsen bis share. */
function tendril(ctx, from, to, side, share, beat, f) {
  if (share <= 0) return;
  const path = (t) => {
    const p = curve(from, to, side * 0.22, t, 18 * f);
    return { x: p.x, y: p.y + Math.sin(t * 9 - beat * 0.9 + side) * 3.5 * Math.sin(t * Math.PI) * f };
  };
  const thick = (w) => (s, t) => Math.max(1, w * (1 - t * 0.55));
  stroke(ctx, LINE, path, 0, share, thick(9), f);
  stroke(ctx, V.mid, path, 0, share, thick(6.5), f);
  stroke(ctx, V.violet, (t) => ({ x: path(t).x, y: path(t).y - 1.4 * (1 - t * 0.55) * f }), 0, share, thick(2.2), f);
  // Widerhaken, abwechselnd oben und unten
  for (let k = 1; k < 9; k++) {
    const t = k / 9;
    if (t > share - 0.04) break;
    const a = heading(path(t - 0.03), path(t + 0.03));
    const foot = path(t);
    const out = k % 2 ? 1 : -1;
    const tip = offset(foot, a, f, 5, out * 7);
    line(ctx, LINE, tip, foot, 4, f, true);
    line(ctx, V.edge, offset(foot, a, f, 4, out * 5.5), foot, 2, f, true);
  }
  // Die Spitze ist eine Klaue.
  const end = path(share);
  const a = heading(path(Math.max(0, share - 0.05)), end);
  for (const out of [-1, 1]) {
    const hook = (t) => offset(end, a, f, Math.sin(t * 2.4) * 8, out * t * 6 * (1 - t * 0.5));
    stroke(ctx, LINE, hook, 0, 1, (s) => 4 - s * 3, f);
    stroke(ctx, V.glow, hook, 0, 0.9, (s) => 2 - s, f);
  }
}

/** Das Auge des Lauerpostens flammt auf, aus seinen Krallen schnellen Ranken ins Ziel. */
function reach(ctx, { from, to, u, beat, power }) {
  const f = u / 2;
  if (beat < 14) {
    const flare = 1 + (beat % 3) * 0.2;
    glow(ctx, GOLD, from, (9 + Math.min(beat, 6)) * flare, f);
    line(ctx, V.gold, { x: from.x, y: from.y - (5 + flare * 2) * f }, { x: from.x, y: from.y + (5 + flare * 2) * f }, 1.6, f);
    line(ctx, '#fff0a0', { x: from.x - 5 * flare * f, y: from.y }, { x: from.x + 5 * flare * f, y: from.y }, 1, f);
  }
  const share = beat < 13 ? clamp((beat - 1) / 11) ** 1.3 : clamp(1 - (beat - 19) / 6);
  if (beat > 24) return;
  for (const side of [-1, 1]) {
    // Kralle links und rechts oben am Turm
    const claw = { x: from.x + side * 24 * f, y: from.y - 3 * f };
    tendril(ctx, claw, { x: to.x + side * 9 * f, y: to.y + 2 * f }, side, share, beat, f);
  }
}

/** Danach bricht unter dem Ziel ein Kranz aus Dornen heraus. */
const CROWN = [[-18, -8, 0.6, -13, 1], [18, -8, 0.6, 13, 1], [0, -5, 1, 2, 0], [-30, 2, 0.48, -18, 2], [30, 2, 0.48, 18, 2], [-12, 10, 0.45, -8, 3], [14, 10, 0.45, 9, 3]];
const RISE = [0.45, 1.1, 1, 1, 1, 1, 0.95, 0.9, 0.6, 0.25];

function eruption(ctx, { to, u, beat, power }) {
  const f = u / 2;
  const foot = { x: to.x, y: to.y + 12 * f };
  const age = beat - 13;
  const wide = clamp((beat - 7) / 6) * clamp(1 - (age - 9) / 8) * (38 + power * 6);
  if (wide > 2) {
    disc(ctx, `rgba(${VIOLET},0.55)`, foot, wide + 2, f, 0.4);
    disc(ctx, 'rgba(11,7,20,0.82)', foot, wide, f, 0.4);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + beat * 0.4;
      dot(ctx, V.violet, foot.x + Math.cos(a) * wide * 0.7 * f, foot.y + Math.sin(a) * wide * 0.26 * f, f, 2);
    }
  }
  if (age < 0) return;
  for (const [x, y, size, lean, late] of CROWN) {
    spine(ctx, { x: foot.x + x * f, y: foot.y + y * f }, f, (70 + power * 10) * size * (RISE[age - late] ?? 0), 15 * Math.sqrt(size), lean * 1.3);
  }
  if (age < 7) ringFine(ctx, age < 2 ? V.glow : `rgba(${VIOLET},${1 - age / 8})`, foot, 30 + age * 10, f, { squash: 0.42, size: 2 });
  burst(ctx, { x: to.x, y: to.y - 4 * f }, age, f, 15 + power * 2, 3);
}

/** Straßenturm: Ranken aus den Krallen, dann der Dornenkranz. Beim zweiten Mal reißen Krallen von hinten. */
export const tower = {
  cycle: 32,
  impact: 13,
  draw: (ctx, shot) => shot.again || reach(ctx, shot),
  over: (ctx, shot) => (shot.again ? claws(ctx, shot) : eruption(ctx, shot)),
};
