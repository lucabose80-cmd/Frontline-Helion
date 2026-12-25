import { boom, box, drone, LINE, lob, mix, pool, ray, ring, star } from './strokes.js';

// Angriffe der Straßentürme, je Fraktion ein eigenes Bild. Aufbau eines Angriffs: attacks.js.

/** Lichtlanze: Kern mit zwei gegenläufig gewundenen Strahlen, die mit der Zeit dicker werden. */
function lance(ctx, { from, to, u, beat, power, heat }) {
  const wide = 1 + power * 0.25 + heat * 0.8;
  ray(ctx, '#175788', from, to, 5 * wide * u);
  for (const side of [1, -1]) {
    ray(ctx, side > 0 ? '#4fe3ff' : '#8ff0ff', from, to, 2 * u, 0, 1, (t) => Math.sin(t * 16 - beat * 0.8) * side * (4 + heat * 2) * u * Math.sin(t * Math.PI));
  }
  ray(ctx, '#4fe3ff', from, to, (3 + (beat % 2)) * wide * u);
  ray(ctx, '#ffffff', from, to, Math.max(1, 1.5 * wide * u));
  // Lichtpulse laufen zum Ziel.
  for (let i = 0; i < 3; i++) star(ctx, mix(from, to, ((beat + i * 4) % 12) / 12), (4 + heat * 2) * u, u, ['#8ff0ff', '#ffffff']);
  // Der Kristall zieht Licht aus der Umgebung ein.
  ring(ctx, '#c8f7ff', from, (13 - (beat % 6) * 2) * u, 1.5 * u, 6 + power * 2, beat * 0.4);
  star(ctx, from, (5 + (beat % 2) + heat * 2) * u, u, ['#4fe3ff', '#ffffff']);
  // Glühender Brandkreis unter dem Ziel
  const foot = { x: to.x, y: to.y + 6 * u };
  const far = (12 + power * 2 + heat * 4) * u;
  pool(ctx, '#0a2036', foot, far, far * 0.42, u);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + beat * 0.09;
    box(ctx, i % 2 ? '#4fe3ff' : '#c8f7ff', foot.x + Math.cos(angle) * far, foot.y + Math.sin(angle) * far * 0.42, 2 * u);
  }
}

// Wo Lichtsäulen aus dem Brandkreis schießen: Versatz zur Mitte und Höhe, hinten zuerst.
const COLUMNS = [[-6, -3, 24], [7, -3, 22], [-12, 1, 17], [12, 1, 16], [-4, 4, 20], [6, 4, 14], [0, -4, 28], [-9, 3, 13]];

/** Um das Ziel schießen Lichtsäulen auf, mit der Ausbaustufe und der Zeit immer mehr. */
function columns(ctx, { to, u, beat, power, heat }) {
  const count = Math.min(COLUMNS.length, 4 + power + Math.round(heat * 2));
  for (const [i, [x, y, high]] of COLUMNS.slice(0, count).entries()) {
    const age = (beat + i * 5) % 12;
    const height = high * (1 + heat * 0.35) * [0.4, 0.9, 1, 1, 0.95, 0.8, 0.5, 0.2][age];
    if (!height) continue;
    const at = { x: to.x + x * u, y: to.y + (6 + y) * u };
    const thin = age > 4;
    box(ctx, '#4fe3ff', at.x, at.y - (height / 2) * u, (thin ? 1 : 3) * u, height * u);
    if (!thin) box(ctx, '#ffffff', at.x, at.y - (height / 2 - 2) * u, u, (height - 4) * u);
    box(ctx, '#c8f7ff', at.x, at.y, 5 * u, u);
  }
  star(ctx, to, (8 + heat * 4 + (beat % 3)) * u, u, ['#4fe3ff', '#ffffff']);
}

const SWARM = 38;

/** Wo eine Drohne des Schwarms in Bild beat ist: { x, y, phase, behind (hinter dem Ziel) }, null, wenn sie im Nest steckt. */
function swarmAt(from, to, u, beat, i, count) {
  const angle = (i / count) * Math.PI * 2 + beat * 0.32;
  const wide = beat < 20 ? 18 : Math.max(0, 18 - (beat - 20) * 9);
  const orbit = { x: to.x + Math.cos(angle) * wide * u, y: to.y + (Math.sin(angle) * wide * 0.5 - (beat < 22 ? 9 : 2)) * u };
  const out = (beat - i * 0.6) / 7;
  const back = (beat - 26 - i * 0.6) / 7;
  if (out <= 0 || back >= 1) return null;
  // Auf dem Weg gehört sie zu draw, over kennt den Turm nicht.
  if (out < 1) return from ? { ...fly(from, orbit, out, i), phase: 'out', behind: true } : null;
  if (back > 0) return from ? { ...fly(orbit, from, back, i + 1), phase: 'back', behind: true } : null;
  return { ...orbit, phase: beat < 20 ? 'ring' : 'dive', behind: Math.sin(angle) < 0 };
}

/** Im Bogen von a nach b, abwechselnd links und rechts herum. */
function fly(a, b, share, i) {
  const p = mix(a, b, share);
  const bow = Math.sin(share * Math.PI) * (i % 2 ? 0.28 : -0.28);
  return { x: p.x - (b.y - a.y) * bow, y: p.y + (b.x - a.x) * bow };
}

function swarm(ctx, { from, to, u, beat, power }, over) {
  const count = 5 + power * 2;
  for (let i = 0; i < count; i++) {
    const p = swarmAt(from, to, u, beat, i, count);
    if (!p || p.behind === over) continue;
    if (p.phase === 'out' || p.phase === 'back') {
      // Glühende Triebwerksspur
      for (let k = 3; k > 0; k--) {
        const trail = swarmAt(from, to, u, beat - k * 0.7, i, count);
        if (trail?.phase === p.phase) box(ctx, k > 1 ? '#8a2a22' : '#ff6a4a', trail.x, trail.y, (4 - k) * u);
      }
    }
    // Reihum schießen sie kurze rote Stiche nach innen.
    if (p.phase === 'ring' && (beat + i * 2) % 5 < 2) {
      ray(ctx, '#7a1f1c', p, to, 3 * u);
      ray(ctx, '#ff4040', p, to, u + 1);
      star(ctx, { x: to.x + ((i * 5) % 9 - 4) * u, y: to.y + ((i * 3) % 7 - 3) * u }, 4 * u, u, ['#ff4040', '#ffd0a0']);
    }
    drone(ctx, p.x, p.y, u, beat + i);
  }
}

/** Zum Schluss stürzt sich der ganze Schwarm auf das Ziel: rote Funkenwelle. */
function sting(ctx, { to, u, beat, power }) {
  const age = beat - 21;
  if (age < 0 || age > 6) return;
  // Jede Drohne schlägt an einer anderen Stelle ein.
  for (let i = 0; i < 5 + power * 2; i++) {
    const late = age - (i % 3);
    if (late < 0 || late > 2) continue;
    const at = { x: to.x + Math.cos(i * 2.4) * (3 + i) * u, y: to.y + Math.sin(i * 2.4) * (2 + i * 0.6) * u };
    pool(ctx, '#ff4040', at, (6 - late * 1.5) * u, (5 - late * 1.3) * u, u);
    pool(ctx, late ? '#ffb08a' : '#ffffff', at, (3.5 - late) * u, (3 - late) * u, u);
  }
  const far = (7 + age * (4 + power)) * u;
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    box(ctx, age < 3 ? '#ffd0a0' : '#ff4040', to.x + Math.cos(angle) * far, to.y + Math.sin(angle) * far * 0.6, (age < 4 ? 3 : 2) * u);
  }
}

const HIT = 13;
/** Die Granaten einer Salve: Versatz des Einschlags und wie viele Bilder später er kommt. */
const SALVO = [[0, 0, 0], [-11, -4, 3], [10, 5, 6]];

/** Schwere Salve: Mündungsblitz, Pulverdampf, Granaten mit Schatten im hohen Bogen. Unten bleibt ein glühender Krater. */
function barrage(ctx, { from, to, u, beat, power }) {
  for (const [n, [x, y, late]] of SALVO.slice(0, power + 1).entries()) {
    const age = beat - late;
    const mouth = { x: from.x + (power ? (n - power / 2) * 9 * u : 0), y: from.y };
    const hit = { x: to.x + x * u, y: to.y + y * u };
    if (age < 0) continue;
    if (age > HIT) {
      const foot = { x: hit.x, y: hit.y + 5 * u };
      const wide = Math.min(1, (age - HIT) / 2) * (n ? 8 : 11) * u;
      pool(ctx, '#4a4038', foot, wide + 2 * u, wide * 0.45 + u, u);
      pool(ctx, '#0b090d', foot, wide, wide * 0.42, u);
      for (let i = 0; i < 5; i++) box(ctx, (beat + i) % 3 ? '#ff7a1a' : '#8a3010', foot.x + Math.cos(i * 1.3) * wide * 0.6, foot.y + Math.sin(i * 1.3) * wide * 0.25, 2 * u);
    }
    if (age < 10) {
      // Dampf quillt aus dem Rohr und zieht nach oben weg.
      for (let k = 0; k < 4; k++) {
        const puff = Math.max(0, (3 + age * 0.5 - k * 0.6) * (age > 6 ? (10 - age) / 4 : 1)) * u;
        if (puff > u) pool(ctx, k % 2 ? '#6a7080' : '#8f97a8', { x: mouth.x + (k - 1.5) * (2 + age * 0.9) * u, y: mouth.y - (2 + age * 1.5 + (k % 2) * 3) * u }, puff, puff * 0.8, u);
      }
    }
    if (age < 3) star(ctx, { x: mouth.x, y: mouth.y - 3 * u }, (14 - age * 4) * u, u, ['#ff7a1a', '#ffe45c', '#ffffff']);
    if (age > 0 && age < HIT) {
      const at = (share) => { const p = mix(mouth, hit, Math.max(0, share)); return { x: p.x, y: p.y - lob(mouth, hit, Math.max(0, share)) }; };
      const share = age / HIT;
      const ground = mix({ x: mouth.x, y: mouth.y + 14 * u }, { x: hit.x, y: hit.y + 5 * u }, share);
      if (share > 0.3) pool(ctx, '#05070d', ground, 3 * u, 1.5 * u, u);
      for (let k = 6; k > 0; k--) if (share > k * 0.03) box(ctx, k > 3 ? '#5a5260' : '#ff9a2e', at(share - k * 0.03).x, at(share - k * 0.03).y, (k > 3 ? 3 : 4) * u);
      const p = at(share);
      box(ctx, LINE, p.x, p.y, 7 * u);
      box(ctx, '#ff7a1a', p.x, p.y, 5 * u);
      box(ctx, '#ffe45c', p.x - u, p.y - u, 2 * u);
    }
  }
}

function blasts(ctx, { to, u, beat, power }) {
  for (const [n, [x, y, late]] of SALVO.slice(0, power + 1).entries()) boom(ctx, { x: to.x + x * u, y: to.y + y * u }, beat - late - HIT, u, n ? 8 : 11 + power);
}

/** Ein Dorn, der schräg aus dem Boden steht. lean: so weit ist die Spitze versetzt. */
function spine(ctx, foot, u, height, width, lean) {
  for (let h = 0; h < height; h += 2) {
    const share = h / height;
    const w = Math.max(1, (1 - share) * width);
    const x = foot.x + lean * share * share * u;
    box(ctx, LINE, x, foot.y - h * u, (w + 2) * u, 2 * u + 1);
    box(ctx, '#4b2d7d', x, foot.y - h * u, w * u, 2 * u + 1);
    box(ctx, share > 0.7 ? '#f0e4ff' : '#a878ff', x - w * 0.2 * u, foot.y - h * u, Math.max(1, w * 0.45) * u, 2 * u + 1);
  }
}

// Dornenkranz: Versatz zur Mitte, Höhe, Neigung, Verzögerung in Bildern. Hinten zuerst.
const CROWN = [[-9, -4, 0.6, -7, 1], [9, -4, 0.6, 7, 1], [0, -2, 1, 0, 0], [-15, 1, 0.5, -10, 2], [15, 1, 0.5, 10, 2], [-6, 5, 0.45, -5, 3], [7, 5, 0.45, 5, 3]];
const RISE = [0.45, 1.1, 1, 1, 1, 1, 0.95, 0.9, 0.6, 0.25];

/** Der Schlag aus dem Versteck, am Boden: Ein Riss läuft zum Ziel, darunter öffnet sich ein Schlund. */
function rift(ctx, { from, to, u, beat, power }) {
  const foot = { x: to.x, y: to.y + 6 * u };
  const age = beat - 13;
  if (age < 5) {
    const start = { x: from.x, y: from.y + 10 * u };
    const crooked = (t) => Math.sin(t * 19) * 3 * u * Math.min(1, (1 - t) * 5);
    const reach = Math.min(1, beat / 8);
    ray(ctx, LINE, start, foot, 5 * u, 0, reach, crooked);
    ray(ctx, age < 0 ? '#8d5fd6' : '#4b2d7d', start, foot, 2 * u, 0, reach, crooked);
    if (reach < 1) star(ctx, mix(start, foot, reach), 7 * u, u, ['#a878ff', '#f0e4ff']);
  }
  // Das Auge des Turms flammt auf.
  if (beat < 13) star(ctx, from, (4 + (beat % 4) * 2) * u, u, ['#ffd34d', '#fff0a0']);
  if (beat > 5) {
    const wide = Math.min(1, (beat - 5) / 7) * (age > 9 ? Math.max(0, 1 - (age - 9) / 8) : 1) * (20 + power * 3) * u;
    if (wide > u) {
      pool(ctx, '#8d5fd6', foot, wide + u, wide * 0.42 + u, u);
      pool(ctx, '#0b0714', foot, wide, wide * 0.42, u);
      if (age < 0) for (let i = 0; i < 6; i++) box(ctx, '#ffd34d', foot.x + Math.cos(i * 1.05 + beat * 0.5) * wide * 0.7, foot.y + Math.sin(i * 1.05 + beat * 0.5) * wide * 0.28, 2 * u);
    }
  }
}

/** Danach bricht über den Streunern ein Kranz aus Dornen heraus. */
function eruption(ctx, { to, u, beat, power }) {
  const foot = { x: to.x, y: to.y + 6 * u };
  const age = beat - 13;
  if (age < 0) return;
  for (const [x, y, size, lean, late] of CROWN) {
    const height = (42 + power * 6) * size * (RISE[age - late] ?? 0);
    if (height > 0) spine(ctx, { x: foot.x + x * u, y: foot.y + y * u }, u, height, 12 * Math.sqrt(size), lean);
  }
  if (age < 3) star(ctx, { x: to.x, y: to.y - 4 * u }, (23 - age * 6) * u, 2 * u, ['#a878ff', '#ffffff']);
  // Druckwelle am Boden und Splitter
  if (age < 7) {
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const far = (16 + age * 5) * u;
      box(ctx, age < 3 ? '#f0e4ff' : '#8d5fd6', foot.x + Math.cos(angle) * far, foot.y + Math.sin(angle) * far * 0.42, (age < 4 ? 3 : 2) * u);
    }
  }
  for (let i = 0; i < 12 && age < 15; i++) {
    const side = ((i * 7) % 12) - 5.5;
    const fly = age * (2.2 + ((i * 5) % 7) * 0.3) - age * age * 0.24;
    if (fly > -2) box(ctx, i % 3 ? '#a878ff' : '#f0e4ff', foot.x + side * (1 + age * 0.35) * u, foot.y - (8 + fly * 2) * u, 2 * u);
  }
}

/** Der zweite Schlag: Hinter dem Ziel glühen Augen auf, dann reißen drei Krallen quer hindurch. */
export function claws(ctx, { to, u, beat, power }) {
  const age = beat - 13;
  if (age > -9 && age < 6) {
    const back = { x: to.x, y: to.y - 12 * u };
    pool(ctx, '#0b0714', back, 9 * u, 8 * u, u);
    for (const side of [-1, 1]) box(ctx, '#ffd34d', back.x + side * 4 * u, back.y, 3 * u, (age < -5 ? 1 : 2) * u);
  }
  if (age < 0 || age > 9) return;
  const long = 14 + power * 2;
  for (const row of [-1, 0, 1]) {
    // Jede Kralle zieht von rechts oben nach links unten, die Spur verblasst hinter ihr.
    const head = Math.min(1, (age + 1) / 3);
    const tail = Math.max(0, (age - 3) / 6);
    const a = { x: to.x + (long + row * 5) * u, y: to.y + (-long + row * 6) * u };
    const b = { x: to.x + (-long + row * 5) * u, y: to.y + (long * 0.6 + row * 6) * u };
    const curve = (t) => Math.sin(t * Math.PI) * 5 * u;
    ray(ctx, LINE, a, b, 5 * u, tail, head, curve);
    ray(ctx, '#a878ff', a, b, 3 * u, tail, head, curve);
    if (age < 5) ray(ctx, '#ffffff', a, b, u, tail, head, curve);
  }
  if (age < 4) ring(ctx, '#f0e4ff', to, (6 + age * 5) * u, 2 * u, 9, age);
}

export const TOWER = {
  // Ein stehender Strahl. Er bleibt am Ziel und wird mit jeder Kachel dicker, darunter brennen Lichtsäulen.
  aurora: { cycle: 24, draw: lance, over: columns },
  // Der Schwarm strömt aus, kreist um das Ziel, sticht zu und stürzt sich am Ende gemeinsam darauf.
  ferron: {
    cycle: SWARM,
    draw: (ctx, shot) => swarm(ctx, shot, false),
    over(ctx, shot) {
      swarm(ctx, shot, true);
      sting(ctx, shot);
    },
  },
  // Riss, Schlund und Dornenkranz. Beim zweiten Mal reißen Krallen von hinten.
  vanta: {
    cycle: 32, impact: 13,
    draw: (ctx, shot) => shot.again || rift(ctx, shot),
    over: (ctx, shot) => (shot.again ? claws(ctx, shot) : eruption(ctx, shot)),
  },
  // Schwere Granaten, mit jeder Ausbaustufe eine mehr.
  kael: { cycle: 32, impact: HIT, draw: barrage, over: blasts },
};
