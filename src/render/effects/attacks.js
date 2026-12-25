import { bolt, boom, box, drone, LINE, lob, mix, ray, ring, star, toward } from './strokes.js';
import { claws, TOWER } from './towerAttacks.js';

// Wie jede Fraktion angreift: Straßenturm, Geschütz im Außenposten und Wachen, je mit eigenem Bild.
// Nur Anzeige, die Stärke rechnet game/raiders.js. Harte Pixel, keine weichen Verläufe.
//
// Jeder Angriff ist { cycle (Bilder zu 1/10 s), draw(ctx, shot) }. shot: { from, to (Bildschirm), u
// (Grafik-Pixel), beat (0 bis cycle - 1), power (Ausbaustufe 0 bis 2), heat (0 bis 1, je länger er
// schon auf dasselbe Rudel schießt), again (Vantas zweiter Schlag) }. impact: das Bild, in dem ein einzelner Schlag trifft.
// over(ctx, shot): was über den Streunern liegt, bekommt kein from.
// Die Straßentürme stehen in towerAttacks.js.

/** Ein Dorn fährt unter at aus dem Boden, blitzt violett auf und versinkt wieder. age: 0 bis 9. */
function thorn(ctx, at, u, age, size) {
  const height = size * ([0.5, 1, 1, 1, 0.9, 0.7, 0.5, 0.3, 0.15][age] ?? 0);
  const foot = at.y + 6 * u;
  for (let h = 0; h < height; h += 2) {
    const w = Math.max(1, (1 - h / height) * size * 0.32);
    box(ctx, '#0b0714', at.x, foot - h * u, (w + 2) * u, 2 * u + 1);
    box(ctx, '#8d5fd6', at.x + w * 0.2 * u, foot - h * u, w * 0.6 * u, 2 * u + 1);
  }
  if (age > 0 && age < 4) star(ctx, { x: at.x, y: at.y - 3 * u }, (size * 0.75 - age * 2) * u, u, ['#8d5fd6', '#f0e4ff']);
  ring(ctx, '#3d2f63', { x: at.x, y: foot }, (4 + age * 2) * u, 3 * u, 7, 0.5);
}

// Das Geschütz greift in derselben Art an wie der Straßenturm, aber mit eigenem Bild.
const TURRET = {
  // Drei dünne Strahlen, die sich am Ziel treffen und mit der Zeit zusammenwachsen.
  aurora: {
    cycle: 24,
    draw(ctx, { from, to, u, beat, power, heat }) {
      const wide = (1 + power * 0.4 + heat * 1.6) * u;
      const spread = (3 - heat * 1.5) * u;
      for (const side of [-1, 0, 1]) {
        const shift = (t) => side * spread * Math.sin(t * Math.PI) + Math.sin(t * 9 - beat) * side * u;
        ray(ctx, '#4fe3ff', from, to, wide * 1.5, 0, 1, shift);
        ray(ctx, '#ffffff', from, to, Math.max(1, wide * 0.6), 0, 1, shift);
      }
      // Lichtknoten laufen nach vorn.
      for (let i = 0; i < 3; i++) star(ctx, mix(from, to, ((beat + i * 8) % 24) / 24), 3 * u, u, ['#c8f7ff', '#ffffff']);
      star(ctx, from, 4 * u, u, ['#4fe3ff', '#ffffff']);
      star(ctx, to, (6 + heat * 4 + (beat % 3)) * u, u, ['#4fe3ff', '#ffffff']);
    },
  },
  // Stoßdrohnen fliegen in einer Kette durchs Ziel und in weitem Bogen zurück.
  ferron: {
    cycle: 24,
    draw(ctx, { from, to, u, beat, power }) {
      const count = 4 + power;
      const side = Math.hypot(to.x - from.x, to.y - from.y) * 0.35;
      for (let i = 0; i < count; i++) {
        const share = ((beat + (i * 24) / count) % 24) / 24;
        const out = share < 0.5;
        const p = mix(from, to, out ? share * 2 : 2 - share * 2);
        const wide = Math.sin(share * Math.PI * 2) * side * 0.5;
        const [x, y] = [p.x + wide, p.y - Math.abs(wide) * 0.6];
        if (share > 0.42 && share < 0.58) {
          ray(ctx, '#ff4040', { x, y }, to, 2 * u);
          ring(ctx, '#ffd0a0', to, (share - 0.4) * 50 * u, 2 * u, 6, i);
        }
        if (out) box(ctx, '#ff6a4a', x - (to.x > from.x ? 5 : -5) * u, y, 3 * u, 2 * u);
        drone(ctx, x, y, u, beat + i);
      }
    },
  },
  // Dornen brechen nacheinander aus dem Boden, der letzte und größte unter dem Ziel.
  vanta: {
    cycle: 26, impact: 13,
    over: (ctx, shot) => shot.again && claws(ctx, shot),
    draw(ctx, { from, to, u, beat, power, again }) {
      if (again) return;
      if (beat < 5) box(ctx, '#ffd34d', from.x, from.y, 5 * u, (beat > 2 ? 2 : 1) * u);
      for (let i = 1; i <= 4; i++) {
        const age = beat - 4 - i * 2;
        if (age >= 0 && age < 9) thorn(ctx, mix(from, to, i / 4), u, age, i === 4 ? 18 + power * 4 : 6 + i * 2);
      }
    },
  },
  // Zwei Rohre feuern kurz nacheinander Granaten, Hülsen fliegen heraus.
  kael: {
    cycle: 24, impact: 9,
    draw(ctx, { from, to, u, beat, power }) {
      for (const [i, side] of [-1, 1].entries()) {
        const age = beat - i * 4;
        const mouth = { x: from.x + side * 3 * u, y: from.y };
        const hit = { x: to.x + side * 5 * u, y: to.y + side * 2 * u };
        if (age < 0) continue;
        if (age < 3) {
          star(ctx, mouth, (7 - age * 2) * u, u, ['#ff7a1a', '#ffe45c', '#ffffff']);
          ring(ctx, '#7b8499', { x: mouth.x, y: mouth.y - age * 2 * u }, (2 + age) * u, 3 * u, 4, age);
        }
        if (age < 6) box(ctx, '#ffd34d', mouth.x + side * (4 + age * 2) * u, mouth.y + (age * age - 5) * u * 0.7, 3 * u, 2 * u);
        if (age < 9) {
          for (let k = 2; k >= 0; k--) {
            const share = Math.max(0, (age - k * 0.7) / 9);
            const p = mix(mouth, hit, share);
            box(ctx, k ? '#8a93a3' : '#ff9a2e', p.x, p.y - lob(mouth, hit, share) * 0.6, (k ? 3 - k : 4) * u);
          }
        } else if (age < 15) boom(ctx, hit, age - 9, u, 6 + power * 2);
      }
    },
  },
};

const GUARD = {
  // Lichtgewehr im Anschlag: Es lädt kurz auf, dann fliegt ein einzelner heller Bolzen gerade ins Ziel.
  aurora: {
    cycle: 12,
    bare: true,
    aims: (beat) => beat < 9,
    draw(ctx, { from, to, u, beat }) {
      const mouth = toward(from, to, 5 * u);
      ray(ctx, LINE, toward(from, to, -3 * u), mouth, 3 * u);
      ray(ctx, '#9fb4cc', toward(from, to, -2 * u), mouth, u);
      box(ctx, '#dbe4f0', from.x, from.y, 2 * u);
      if (beat < 4) box(ctx, beat % 2 ? '#ffffff' : '#4fe3ff', mouth.x, mouth.y, (1 + beat) * u);
      if (beat === 4) star(ctx, mouth, 6 * u, u, ['#4fe3ff', '#ffffff']);
      bolt(ctx, mouth, to, (beat - 4) / 3, 8 * u, 3 * u, ['#4fe3ff', '#ffffff']);
      if (beat >= 7 && beat < 10) {
        star(ctx, to, (9 - (beat - 7) * 2) * u, u, ['#4fe3ff', '#ffffff']);
        ring(ctx, '#c8f7ff', to, (3 + (beat - 7) * 3) * u, 2 * u, 6, 0.5);
      }
    },
  },
  // Die Drohne feuert ihre beiden Läufe abwechselnd ab: kurze rote Schüsse, dicht hintereinander.
  ferron: {
    cycle: 8,
    draw(ctx, { from, to, u, beat }) {
      for (const [i, side] of [-1, 1].entries()) {
        const age = (beat - i * 4 + 8) % 8;
        const mouth = { x: from.x + (to.x < from.x ? -2 : 2) * u, y: from.y + side * 1.5 * u };
        const hit = { x: to.x + side * 2 * u, y: to.y + side * 1.5 * u };
        if (age === 0) star(ctx, mouth, 3 * u, u, ['#ff6a4a', '#ffd0a0']);
        bolt(ctx, mouth, hit, age / 3, 4 * u, 2 * u, ['#ff4040', '#ffd0a0']);
        if (age === 3 || age === 4) ring(ctx, '#ff6a4a', hit, (age - 1) * u, 2 * u, 5, i);
      }
    },
  },
  // Verschwindet in Rauch und schlägt neben dem Ziel mit der Klinge zu (place in drawBattle).
  vanta: {
    cycle: 20, impact: 11,
    place: (beat) => (beat < 6 ? 'home' : beat < 8 ? 'gone' : beat < 15 ? 'foe' : beat < 17 ? 'gone' : 'home'),
    draw(ctx, { from, to, u, beat }) {
      if (beat >= 6 && beat < 9) ring(ctx, '#3d2f63', from, (beat - 4) * 2 * u, 3 * u, 6, beat);
      if (beat >= 9 && beat < 14) {
        const turn = (beat - 9) * 0.7 - 1.4;
        for (let i = 0; i < 6; i++) {
          const angle = turn + i * 0.22;
          box(ctx, i > 3 ? '#ffffff' : '#b18cff', to.x + Math.cos(angle) * 9 * u, to.y + Math.sin(angle) * 9 * u, 2 * u);
        }
      }
      if (beat >= 15 && beat < 18) ring(ctx, '#3d2f63', to, (beat - 13) * 2 * u, 3 * u, 6, beat);
    },
  },
  // Hinter ihrem Schild (figures/guard.js): Feuerstoß aus drei Kugeln über den Rand, danach laden sie nach.
  kael: {
    cycle: 13,
    aims: (beat) => beat < 9,
    draw(ctx, { from, to, u, beat }) {
      const side = to.x < from.x ? -1 : 1;
      const at = { x: from.x + side * u, y: from.y - u };
      // Treffer prallen am Schild ab.
      if (beat > 8 && beat < 11) star(ctx, { x: at.x + side * 3 * u, y: at.y + 2 * u }, 4 * u, u, ['#a6e34a', '#ffffff']);
      for (let i = 0; i < 3; i++) {
        const age = beat - i * 2;
        const mouth = { x: at.x, y: at.y - 6 * u };
        if (age === 0) star(ctx, mouth, 4 * u, u, ['#ff9a2e', '#ffffff']);
        else if (age > 0 && age < 4) {
          const p = mix(mouth, to, age / 4);
          box(ctx, '#ffe45c', p.x, p.y, 3 * u, 2 * u);
        } else if (age === 4) ring(ctx, '#ff9a2e', to, 4 * u, 2 * u, 5, i);
      }
    },
  },
};

export const ATTACKS = { tower: TOWER, turret: TURRET, guard: GUARD };

/** Rückstoß in Grafik-Pixeln, weg vom Ziel. */
export const recoil = (look, kind, beat) => {
  if (look !== 'kael') return 0;
  if (kind === 'tower') return [3, 3, 2, 1][beat] ?? 0;
  return [2, 1, 0, 0, 2, 1][beat] ?? 0;
};
