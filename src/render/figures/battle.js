import { STEPS_PER_TILE } from './crowd.js';

// Feste Kampf-Vorführung für den Test-Modus: kein Protokoll, keine Folgen, keine Türme.
// Kreaturen kommen von oben und gehen in den Nahkampf, die Wachen greifen mit dem Angriff ihrer Fraktion an.

export const DEMO_STEPS = 220;
const COUNT = 6;
const MARCH = 40; // Schritte bis beide Seiten stehen
const GAP = 44; // Grafik-Pixel zwischen den Reihen, wenn geschossen wird
const BITE = 16; // so nah kommen die Kreaturen

/**
 * Was in Schritt t zu sehen ist, in Grafik-Pixeln des Baufelds (width breit, Kampf um die Höhe middle).
 * guards: [{ n, x, y, moving, target (Kreatur oder null) }], beasts: [{ n, x, y, moving, biting }],
 * bursts: [{ x, y, age }]
 */
export function demoFrame(t, width, middle = 0) {
  const beasts = [];
  const bursts = [];
  const march = Math.min(1, t / MARCH);
  const line = middle + STEPS_PER_TILE;
  for (let n = 0; n < COUNT; n++) {
    // Reihum fällt eine Kreatur.
    const dies = MARCH + 40 + ((n * 5) % COUNT) * 24;
    const near = Math.min(GAP - BITE, Math.max(0, t - MARCH - 20) / 3);
    const beast = {
      n,
      x: Math.round(((n + 0.5) * width) / COUNT) + (n % 2 ? 5 : -5),
      y: Math.round(line - GAP - (1 - march) * 3 * STEPS_PER_TILE - (n % 3) * 4 + near),
      moving: t < MARCH || (near > 0 && near < GAP - BITE),
      biting: near >= GAP - BITE,
    };
    if (t < dies) beasts.push(beast);
    else if (t < dies + 8) bursts.push({ x: beast.x, y: beast.y - 6, age: t - dies });
  }
  const guards = Array.from({ length: COUNT }, (_, n) => {
    const x = Math.round(((n + 0.5) * width) / COUNT);
    const target = t < MARCH ? null : (beasts.reduce((a, b) => (!a || Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), null) ?? null);
    return { n, x, y: Math.round(line + (1 - march) * 2 * STEPS_PER_TILE), moving: t < MARCH, target };
  });
  return { guards, beasts, bursts };
}
