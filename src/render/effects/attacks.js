import { bolt, box, mix, ray, ring, star, toward } from './strokes.js';
import { TOWER } from './towerAttacks.js';
import * as ferron from './weapons/ferron.js';
import * as kael from './weapons/kael.js';
import * as vanta from './weapons/vanta.js';

// Wie jede Fraktion angreift: Straßenturm, Geschütz im Außenposten und Wachen, je mit eigenem Bild.
// Nur Anzeige, die Stärke rechnet game/raiders.js. Harte Pixel, keine weichen Verläufe.
//
// Jeder Angriff ist { cycle (Bilder zu 1/10 s), draw(ctx, shot) }. shot: { from, to (Bildschirm), u
// (Grafik-Pixel), type (Art des Geschützes: plasma oder turret), beat (0 bis cycle - 1), power (Ausbaustufe 0 bis 2), heat (0 bis 1, je länger er
// schon auf dasselbe Rudel schießt), again (Vantas zweiter Schlag) }. impact: das Bild, in dem ein einzelner Schlag trifft.
// over(ctx, shot): was über den Streunern liegt, bekommt kein from.
// Die Straßentürme stehen in towerAttacks.js.

// Das Geschütz greift in derselben Art an wie der Straßenturm, aber mit eigenem Bild. Ferron, Vanta und
// Kael stehen mit ihren Straßentürmen in weapons/, gezeichnet in der Feinheit der Türme.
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
  ferron: ferron.turret,
  vanta: vanta.turret,
  kael: kael.turret,
};

const GUARD = {
  // Lichtgewehr im Anschlag: Es lädt kurz auf, dann fliegt ein einzelner heller Bolzen gerade ins Ziel.
  aurora: {
    cycle: 12,
    aims: (beat) => beat < 9,
    draw(ctx, { from, to, u, beat }) {
      // Das Gewehr hält die Figur selbst, hier nur, was aus der Mündung kommt.
      const mouth = toward(from, to, 2 * u);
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
  return [2, 1, 0][beat % 3];
};
