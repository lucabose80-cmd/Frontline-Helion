import { STEPS_PER_TILE } from './crowd.js';

// Feste Kampf-Vorführung für den Test-Modus: kein Protokoll, keine Folgen.
// Kreaturen kommen von oben, Wachen stellen sich an den Rand und schießen.

export const DEMO_STEPS = 130;
const COUNT = 6;
const MARCH = 40; // Schritte bis beide Seiten stehen

/**
 * Was in Schritt t zu sehen ist, in Grafik-Pixeln des Baufelds (width breit).
 * guards: [{ x, y, moving }], beasts: dazu n (Nummer im Rudel), shots: [{ from, to, own }], bursts: [{ x, y, age }]
 */
export function demoFrame(t, width) {
  const guards = [];
  const beasts = [];
  const shots = [];
  const bursts = [];
  const march = Math.min(1, t / MARCH);
  for (let i = 0; i < COUNT; i++) {
    const x = Math.round(((i + 0.5) * width) / COUNT);
    const guard = { x, y: Math.round((4 - 2.6 * march) * STEPS_PER_TILE), moving: t < MARCH };
    const beast = {
      n: i,
      x: x + (i % 2 ? 6 : -6),
      y: Math.round((-3 + 3 * march) * STEPS_PER_TILE) - (i % 3) * 5,
      moving: t < MARCH,
    };
    // Reihum fällt eine Kreatur, am Ende auch zwei Wachen.
    const dies = MARCH + 14 + ((i * 5) % COUNT) * 11;
    const guardDies = i === 1 ? 72 : i === 4 ? 96 : Infinity;
    if (t < guardDies) guards.push(guard);
    else if (t < guardDies + 8) bursts.push({ x: guard.x, y: guard.y - 5, age: t - guardDies });
    if (t < dies) beasts.push(beast);
    else if (t < dies + 8) bursts.push({ x: beast.x, y: beast.y - 3, age: t - dies });
    if (t >= MARCH && t < dies && t < guardDies) {
      const phase = (t + i * 3) % 9;
      if (phase < 2) shots.push({ from: { x: guard.x, y: guard.y - 6 }, to: { x: beast.x, y: beast.y - 3 }, own: true });
      if (phase === 5) shots.push({ from: { x: beast.x, y: beast.y - 3 }, to: { x: guard.x, y: guard.y - 5 }, own: false });
    }
  }
  return { guards, beasts, shots, bursts };
}
