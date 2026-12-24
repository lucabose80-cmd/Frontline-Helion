import { beastSprite } from './sprites.js';

// Jede Kreatur auf der Karte läuft über diese eine Stelle: am Nest, auf Patrouille und im Kampf.

/** So breit ist eine Kreatur in Pixeln, überall gleich. */
export const beastWidth = (tile) => Math.max(14, tile * 1.1);

/** Der Anführer (n = 0) einer Horde (Welle 2) ist größer. */
export const beastSize = (wave, n) => (wave === 2 && !n ? 1.6 : 1);

/**
 * Kreatur Nummer n ihres Rudels, Mitte bei at. pose: 'walk', 'eat', 'sleep' oder 'look', left: Blickrichtung,
 * size: Vielfaches der üblichen Größe. Gibt Breite und Höhe zurück.
 */
export function drawBeast(ctx, at, tile, frame, { n = 0, pose = 'walk', size = 1 } = {}) {
  const step = frame + n;
  const sprite = beastSprite(pose === 'sleep' ? 'sleep' : pose === 'walk' && (step >> 1) % 2 ? 'walkB' : 'walkA');
  const width = beastWidth(tile) * size;
  const height = (width * sprite.height) / sprite.width;
  ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2, width, height);
  return { width, height };
}
