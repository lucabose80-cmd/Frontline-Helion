import { figureSprite } from './sprites.js';

// Wachen: überall dieselben Figuren, auf Streife und im Kampf. An ihrer Ausrüstung erkennt man sie neben
// den Bewohnern.

/** Mitte der Figur über ihren Füßen, in Grafik-Pixeln. */
export const WAIST = 4.5;

/** Ausrüstung in Grafik-Pixeln um die Mitte: [x (nach vorn), y, Breite, Höhe, Farbe]. */
const GEAR = {
  // Lichtklinge, aufrecht getragen.
  aurora: [[4, -4, 1, 6, '#4fe3ff'], [4, 2, 1, 2, '#9fb4cc']],
  // Lichtbogen-Zange unter der Drohne.
  ferron: [[3, 1, 2, 1, '#6f604c'], [5, 0, 1, 1, '#ff4040'], [5, 2, 1, 1, '#ff4040']],
  // Kurze Klinge.
  vanta: [[4, 0, 1, 4, '#b18cff'], [4, 3, 1, 1, '#ffffff']],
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
