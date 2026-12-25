import { figureSprite, paintFigure } from './sprites.js';

// Wachen: eigene Figuren mit Rüstung und Waffe (figureArt.js), auf Streife und im Kampf.

/** Höhe der Waffe über den Füßen, in Grafik-Pixeln. */
export const WAIST = 7;

/**
 * Eine Wache mit den Füßen bei p. u: Größe eines Grafik-Pixels, civil: ohne Wachstube kämpfen nur
 * Bewohner. beat: Schritt für den Gang, ohne beat bestimmt pose das Bild.
 */
export function paintGuard(ctx, faction, pose, left, p, u, civil = false) {
  paintFigure(ctx, figureSprite(faction, pose, left, civil ? 'resident' : 'guard'), p.x, p.y, u);
}
