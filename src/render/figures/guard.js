import { figureSprite } from './sprites.js';

// Wachen: überall dieselben Figuren, auf Streife und im Kampf. An ihrer Ausrüstung erkennt man sie neben
// den Bewohnern.

/** Mitte der Figur über ihren Füßen, in Grafik-Pixeln. */
export const WAIST = 4.5;

/** Ausrüstung in Grafik-Pixeln um die Mitte: [x (nach vorn), y, Breite, Höhe, Farbe]. */
const GEAR = {
  // Lichtgewehr, auf Streife schräg nach unten gehalten.
  aurora: [[1, 0, 3, 2, '#04060b'], [1, 0, 2, 1, '#dbe4f0'], [3, 1, 2, 2, '#9fb4cc'], [5, 2, 2, 1, '#9fb4cc'], [7, 3, 1, 1, '#4fe3ff']],
  // Zwei Läufe unter der Drohne.
  ferron: [[3, 1, 2, 1, '#6f604c'], [5, 0, 1, 1, '#ff4040'], [5, 2, 1, 1, '#ff4040']],
  // Kurze Klinge, nach unten gehalten.
  vanta: [[3, 1, 1, 1, '#6d5a94'], [4, 2, 1, 1, '#b18cff'], [5, 3, 1, 1, '#b18cff'], [6, 4, 1, 1, '#ffffff']],
  // Hoher Schild aus Stahl mit orangem Streifen.
  kael: [
    [3, -4, 4, 9, '#04060b'],
    [4, -5, 2, 11, '#04060b'],
    [4, -4, 2, 9, '#a3adbb'],
    [3, -3, 1, 7, '#7b8499'],
    [6, -3, 1, 7, '#dfe6f0'],
    [4, -1, 2, 2, '#ff9a2e'],
  ],
};

/**
 * Eine Wache mit den Füßen bei p. u: Größe eines Grafik-Pixels, bare: ohne Ausrüstung, weil ihr Angriff
 * sie zeigt.
 */
export function paintGuard(ctx, faction, pose, left, p, u, bare = false) {
  const sprite = figureSprite(faction, pose, left);
  ctx.drawImage(sprite, p.x - (sprite.width * u) / 2, p.y - sprite.height * u, sprite.width * u, sprite.height * u);
  if (bare) return;
  for (const [x, y, w, h, color] of GEAR[faction]) {
    ctx.fillStyle = color;
    ctx.fillRect(p.x + (left ? -x - w : x) * u, p.y + (y - WAIST) * u, w * u, h * u);
  }
}
