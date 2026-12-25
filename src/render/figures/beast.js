import { WAVES } from '../../game/balance.js';
import { BROODS as RULES, broodOf } from '../../game/nests.js';
import { BEASTS, beastPixels } from './beastArt.js';

// Jede Kreatur auf der Karte läuft über diese eine Stelle: am Nest, auf Patrouille und im Kampf.

/** Jedes Nest brütet eine der beiden Arten. leader: der Anführer einer Horde. */
const BROODS = [
  { kinds: ['hetzer', 'stecher', 'speier', 'panzer'], leader: 'sichel' },
  { kinds: ['reisser', 'schwinge', 'giftkroete', 'rammbock'], leader: 'alpha' },
];
/** Tier n im Rudel ist diese Form. Die ersten vier sind alle verschieden, danach überwiegen die schnellen. */
const LINEUP = [0, 1, 2, 3, 0, 1, 0, 2, 0, 3, 1, 0, 0, 2];

export { broodOf };

/** Nummer des ersten gewöhnlichen Tiers dieser Welle: Vor ihnen laufen in einer Horde Anführer und besondere Gegner. */
export const firstPlain = (wave) => (WAVES[wave]?.elite ? 1 + WAVES[wave].elite : 0);

/** Form von Tier n eines Rudels. Eine Horde führt der Anführer an (n = 0), dahinter kommen die besonderen Gegner. */
export function beastKind(brood, n, wave) {
  const { kinds, leader } = BROODS[brood];
  const plain = n - firstPlain(wave);
  if (plain >= 0) return kinds[LINEUP[plain % LINEUP.length]];
  const { elite } = RULES[brood];
  const special = elite[(n - 1) % elite.length];
  // Ohne eigenes Bild sehen sie aus wie der Anführer.
  return n && BEASTS[special] ? special : leader;
}

const cache = new Map();

/** Einmal vorgezeichnet. pose wie in beastArt.js, left: gespiegelt. */
export function beastSprite(kind, pose, left = false) {
  const key = `${kind}/${pose}/${left}`;
  if (!cache.has(key)) {
    const { size } = BEASTS[kind];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    beastPixels(kind, pose).forEach((color, i) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(left ? size - 1 - (i % size) : i % size, Math.floor(i / size), 1, 1);
    });
    cache.set(key, canvas);
  }
  return cache.get(key);
}

/** Bild einer Pose im Schritt step. Fressen heißt zubeißen und wieder aufschauen, Flügel schlagen immer. */
export function beastPose(kind, pose, step) {
  const odd = (step >> 1) % 2;
  if (pose === 'walk' || (pose === 'look' && BEASTS[kind].flies)) return odd ? 'walkB' : 'walkA';
  if (pose === 'eat') return odd ? 'eat' : 'look';
  return pose;
}

const GRID = 24; // Raster der gewöhnlichen Tiere
const WIDTH = 1.3; // Kacheln

/**
 * Kreatur Nummer n ihres Rudels, Mitte bei at. brood: siehe broodOf, wave: Nummer in WAVES, pose: 'walk',
 * 'eat', 'sleep' oder 'look', left: Blickrichtung, grow: wie weit sie geschlüpft ist. Ein Grafik-Pixel ist
 * wie bei den Nestern eine ganze Zahl Gerätepixel. Gibt Breite und Höhe zurück.
 */
export function drawBeast(ctx, at, tile, frame, { brood = 0, n = 0, wave, pose = 'walk', left = false, grow = 1 } = {}) {
  const kind = beastKind(brood, n, wave);
  const image = beastSprite(kind, beastPose(kind, pose, frame + n), left);
  const ratio = ctx.getTransform().a || 1;
  const unit = (Math.max(1, Math.round((Math.max(14, tile * WIDTH) * ratio) / GRID)) / ratio) * (0.35 + 0.65 * grow);
  const size = image.width * unit;
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, snap(at.x - size / 2), snap(at.y - size / 2), size, size);
  return { width: size, height: size };
}
