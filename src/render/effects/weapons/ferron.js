import { DECK } from '../../bigTowers.js';
import { curve, disc, dot, glow, heading, line, LINE, makeSprite, mix, noise, offset, ringFine, sparks, stamp, stroke } from './fine.js';

// Ferrons Schwarm: Stachler aus demselben Chrom und Panzerblech wie ihre Türme und Arbeitsdrohnen.
// Ihr Zeichen ist die Wabe: Jeder Treffer schlägt ein Sechseck.

const F = { light: '#dbe4f0', mid: '#8595ad', dark: '#55637d', deep: '#3a4152', shell: '#cdb998', tan: '#a08c70', shade: '#6f604c', red: '#ff4040', hot: '#ffd0a0' };
const RED = '255,64,64';

/** wing: 0 gespreizt, 1 angelegt (Flügelschlag). */
const drone = (wing) =>
  makeSprite(24, ({ rect, oval, poly, outline }) => {
    const tip = wing ? 15 : 11;
    // Flügel aus Blech, nach hinten gepfeilt
    poly(F.mid, [[10, 10], [3, tip], [2, tip + 4], [6, tip + 3], [10, 14]]);
    poly(F.dark, [[14, 10], [21, tip], [22, tip + 4], [18, tip + 3], [14, 14]]);
    // Hinterleib mit Düse
    oval(F.shade, 12, 15, 3.4, 4);
    oval(F.tan, 11.4, 14.4, 2.4, 3);
    rect(F.deep, 10, 18, 4, 2);
    // Panzer
    oval(F.tan, 12, 10.5, 4.6, 4);
    oval(F.shell, 11, 9.6, 3.2, 2.6);
    // Kopf mit Stachel und Kieferzangen
    rect(F.light, 11, 1, 2, 5);
    poly(F.dark, [[9, 7], [10, 3], [11, 6]]);
    poly(F.dark, [[15, 7], [14, 3], [13, 6]]);
    oval(F.deep, 12, 7, 2.8, 2.2);
    outline();
    rect(F.light, 3, tip + 2, 4, 1);
    rect(F.light, 17, tip + 2, 4, 1);
    rect(F.shade, 9, 12, 6, 1);
    rect(F.shade, 10, 16, 4, 1);
    rect('#ffd34d', 9, 10, 1, 1);
    rect('#ffd34d', 14, 10, 1, 1);
    rect(F.red, 10, 6, 4, 2);
    rect(F.hot, 10, 6, 1, 1);
  });
const DRONES = [drone(0), drone(1)];

/** Drohne an p mit Blickrichtung angle samt Düsenstrahl. */
function fly(ctx, p, angle, f, scale, flicker) {
  const tail = offset(p, angle, f, -9 * scale);
  glow(ctx, '255,140,60', tail, (4 + (flicker % 2)) * scale, f);
  line(ctx, '#ff8a3a', offset(p, angle, f, -(13 + (flicker % 3) * 2) * scale), tail, 2.4 * scale, f, true);
  line(ctx, '#ffe45c', offset(p, angle, f, -10 * scale), tail, 1, f);
  stamp(ctx, DRONES[flicker % 2], p, angle, f, scale);
}

/** Roter Nadelstich: share 0 bis 1 auf dem Weg. */
function needle(ctx, from, to, share, f) {
  if (share <= 0 || share >= 1) return;
  const point = (t) => mix(from, to, t);
  const tail = Math.max(0, share - 0.45);
  stroke(ctx, `rgba(${RED},0.35)`, point, tail, share, (t) => 2 + 3 * t, f);
  stroke(ctx, F.red, point, tail, share, (t) => 1 + 1.6 * t, f);
  stroke(ctx, '#ffffff', point, Math.max(tail, share - 0.15), share, () => 1, f);
}

/** Sechseck aus Linien. */
function hexagon(ctx, color, at, r, f, width = 1, turn = 0) {
  const corner = (i) => ({ x: at.x + Math.cos(turn + (i * Math.PI) / 3) * r * f, y: at.y + Math.sin(turn + (i * Math.PI) / 3) * r * 0.85 * f });
  for (let i = 0; i < 6; i++) line(ctx, color, corner(i), corner(i + 1), width, f);
}

/** Einschlag, age ab 0 (Bilder): Blitz, Wabe, Funken. */
function impact(ctx, at, age, f, size, seed) {
  if (age < 0 || age > 3.2) return;
  if (age < 1.2) {
    glow(ctx, RED, at, size * 1.6, f, 1.4);
    disc(ctx, '#ff6a4a', at, size * 0.55, f);
    disc(ctx, '#ffffff', at, size * 0.3, f);
  }
  hexagon(ctx, age < 2 ? '#ff6a4a' : 'rgba(255,64,64,0.55)', at, size * (0.7 + age * 0.55), f, age < 1.5 ? 2 : 1);
  sparks(ctx, at, age, f, { count: 7, speed: size * 0.6, seed, colors: [F.hot, F.red, '#ffffff'] });
}

/** Startplatz i auf dem Deck. Das Geschützturm-Deck ist halb so groß. */
function cell(from, i, f, small) {
  const [x, y] = DECK[i % DECK.length];
  const k = small ? 0.4 : 1;
  return { x: from.x + x * k * f, y: from.y + y * k * f };
}

/** Geschütz: Stachler heben aus den Zellen des Startdecks ab, stechen im Überflug zu und landen wieder. */
export const turret = {
  cycle: 24,
  draw(ctx, { from, to, u, beat, power, type }) {
    const f = u / 2;
    const count = 4 + power;
    const scale = type === 'turret' ? 0.82 : 1;
    for (let i = 0; i < count; i++) {
      const share = ((beat + (i * 24) / count) % 24) / 24;
      const side = (i % 2 ? 1 : -1) * (0.2 + noise(i) * 0.22);
      const out = share < 0.55;
      const t = out ? share / 0.55 : (share - 0.55) / 0.45;
      const aim = { x: to.x + (noise(i, 3) - 0.5) * 16 * f, y: to.y + (noise(i, 4) - 0.5) * 12 * f };
      // Raus schnell auf die Stelle kurz vor dem Ziel, zurück auf der anderen Seite.
      const near = offset(aim, heading(from, aim), f, -12, side * 30);
      const home = cell(from, i, f, type === 'turret');
      const path = (s) => (out ? curve(home, near, side, s) : curve(near, home, side * 0.8, s, 14 * f));
      const p = path(t);
      const angle = heading(path(Math.max(0, t - 0.06)), path(Math.min(1, t + 0.06)));
      // Glutspur
      for (let k = 1; k <= 4; k++) {
        const s = t - k * 0.07;
        if (s > 0) dot(ctx, `rgba(255,110,60,${0.55 - k * 0.11})`, path(s).x, path(s).y, f, 3 - k * 0.5);
      }
      needle(ctx, offset(p, angle, f, 10 * scale), aim, (share - 0.36) / 0.18, f);
      impact(ctx, aim, (share - 0.53) * 24, f, 6 + power, i * 17);
      if (share < 0.09) {
        glow(ctx, RED, home, 8, f, 1.3);
        hexagon(ctx, '#ff6a4a', home, 3 + share * 60, f);
      }
      // Beim Start und bei der Landung kleiner: Sie kommen aus dem Turm und kriechen wieder hinein.
      const size = scale * Math.min(1, 0.45 + Math.min(share, 1 - share) * 6);
      fly(ctx, p, angle, f, size, beat + i);
    }
  },
};

const SWARM = 38;

/** Wo eine Drohne des Schwarms in Bild beat ist: { x, y, phase, behind (hinter dem Ziel) }, null, wenn sie im Nest steckt. */
function swarmAt(from, to, f, beat, i, count) {
  const angle = (i / count) * Math.PI * 2 + beat * 0.3;
  const wide = beat < 20 ? 40 : Math.max(0, 40 - (beat - 20) * 20);
  const orbit = { x: to.x + Math.cos(angle) * wide * f, y: to.y + (Math.sin(angle) * wide * 0.5 - (beat < 22 ? 20 : 4)) * f };
  const out = (beat - i * 0.6) / 7;
  const back = (beat - 26 - i * 0.6) / 7;
  if (out <= 0 || back >= 1) return null;
  // Auf dem Weg gehört sie zu draw, over kennt den Turm nicht.
  if (out < 1) return from ? { ...curve(from, orbit, i % 2 ? 0.28 : -0.28, out), phase: 'out', behind: true } : null;
  if (back > 0) return from ? { ...curve(orbit, from, i % 2 ? -0.28 : 0.28, back), phase: 'back', behind: true } : null;
  return { ...orbit, phase: beat < 20 ? 'ring' : 'dive', behind: Math.sin(angle) < 0 };
}

function swarm(ctx, { from, to, u, beat, power }, over) {
  const f = u / 2;
  const count = 5 + power * 2;
  for (let i = 0; i < count; i++) {
    const p = swarmAt(from, to, f, beat, i, count);
    if (!p || p.behind === over) continue;
    const before = swarmAt(from, to, f, beat - 0.5, i, count);
    const flying = p.phase === 'out' || p.phase === 'back';
    // Im Ring blicken alle nach innen, unterwegs in Flugrichtung.
    const angle = flying && before ? heading(before, p) : heading(p, to);
    if (flying) {
      for (let k = 1; k <= 3; k++) {
        const trail = swarmAt(from, to, f, beat - k * 0.6, i, count);
        if (trail?.phase === p.phase) dot(ctx, `rgba(255,110,60,${0.6 - k * 0.16})`, trail.x, trail.y, f, 4 - k);
      }
    }
    // Reihum stechen sie nach innen.
    if (p.phase === 'ring') {
      const step = (beat + i * 2) % 5;
      const hit = { x: to.x + (((i * 5) % 9) - 4) * 2 * f, y: to.y + (((i * 3) % 7) - 3) * 2 * f };
      needle(ctx, offset(p, angle, f, 8), hit, (step + 1) / 3, f);
      impact(ctx, hit, step - 2, f, 4, i * 13);
    }
    fly(ctx, p, angle, f, 0.85, beat + i);
  }
}

/** Zum Schluss stürzt sich der ganze Schwarm hinein: ein Wabennetz bricht auf. */
function sting(ctx, { to, u, beat, power }) {
  const f = u / 2;
  const age = beat - 21;
  if (age < 0 || age > 7) return;
  const fade = 1 - age / 8;
  if (age < 3) glow(ctx, RED, to, 34 + power * 4, f, 1.3);
  // Zellen der Wabe von der Mitte nach außen
  const cells = [[0, 0, 0]];
  for (let k = 0; k < 6; k++) cells.push([Math.cos((k * Math.PI) / 3 + 0.52) * 17, Math.sin((k * Math.PI) / 3 + 0.52) * 14, 1]);
  if (power > 0) for (let k = 0; k < 6; k++) cells.push([Math.cos((k * Math.PI) / 3) * 30, Math.sin((k * Math.PI) / 3) * 25, 2]);
  for (const [x, y, late] of cells) {
    const a = age - late;
    if (a < 0 || a > 4) continue;
    const at = { x: to.x + x * f, y: to.y + y * f };
    if (a < 2) disc(ctx, a < 1 ? '#ffd0a0' : 'rgba(255,64,64,0.55)', at, 8 - a * 2, f, 0.85);
    hexagon(ctx, a < 3 ? '#ff4040' : `rgba(255,64,64,${fade})`, at, 9.5, f, a < 2 ? 2 : 1);
  }
  ringFine(ctx, `rgba(255,208,160,${fade})`, to, 16 + age * (8 + power * 2), f, { squash: 0.55, size: 2 });
  sparks(ctx, to, age, f, { count: 16 + power * 4, speed: 8, seed: 5, colors: [F.hot, F.red, F.light] });
  if (age > 3) disc(ctx, `rgba(20,8,8,${fade})`, { x: to.x, y: to.y + 12 * f }, 14, f, 0.4);
  dot(ctx, LINE, to.x, to.y, f, 1);
}

/** Straßenturm: Der Schwarm strömt aus dem Nest, kreist, sticht zu und stürzt sich am Ende gemeinsam hinein. */
export const tower = {
  cycle: SWARM,
  draw: (ctx, shot) => swarm(ctx, shot, false),
  over(ctx, shot) {
    swarm(ctx, shot, true);
    sting(ctx, shot);
  },
};
