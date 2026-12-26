import { box, mix, pool, ray, ring, star } from './strokes.js';
import * as ferron from './weapons/ferron.js';
import * as kael from './weapons/kael.js';
import * as vanta from './weapons/vanta.js';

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

export const TOWER = {
  // Ein stehender Strahl. Er bleibt am Ziel und wird mit jeder Kachel dicker, darunter brennen Lichtsäulen.
  aurora: { cycle: 24, draw: lance, over: columns },
  // Der Schwarm strömt aus, kreist um das Ziel, sticht zu und stürzt sich am Ende gemeinsam darauf.
  ferron: ferron.tower,
  // Ranken aus den Krallen und ein Dornenkranz. Beim zweiten Mal reißen Krallen von hinten.
  vanta: vanta.tower,
  // Kanonenfeuer aus dem Doppelrohr, wie beim großen Turm.
  kael: kael.tower,
};
