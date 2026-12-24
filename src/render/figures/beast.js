import { BEASTS, beastPixels } from './beastArt.js';

// Jede Kreatur auf der Karte läuft über diese eine Stelle: am Nest, auf Patrouille und im Kampf.

/** Jedes Nest brütet eine der beiden Arten. leader: der Anführer einer Horde. */
const BROODS = [
  { kinds: ['hetzer', 'stecher', 'speier', 'panzer'], leader: 'sichel' },
  { kinds: ['reisser', 'schwinge', 'giftkroete', 'rammbock'], leader: 'alpha' },
];
/** Tier n im Rudel ist diese Form. Die ersten vier sind alle verschieden, danach überwiegen die schnellen. */
const LINEUP = [0, 1, 2, 3, 0, 1, 0, 2, 0, 3, 1, 0, 0, 2];
const HORDE = 2; // Nummer in WAVES

/** Welche Art ein Nest brütet: aus seinem Schlüssel, auch dem eines Angriffs auf die Hauptbasis. */
export function broodOf(nest) {
  let sum = 0;
  for (const c of nest.replace('home/', '')) sum = (Math.imul(sum, 31) + c.charCodeAt(0)) >>> 0;
  return (sum ^ (sum >>> 7)) % BROODS.length;
}

/** Form von Tier n eines Rudels. Nur eine Horde hat einen Anführer (n = 0). */
export function beastKind(brood, n, wave) {
  const { kinds, leader } = BROODS[brood];
  return wave === HORDE && !n ? leader : kinds[LINEUP[n % LINEUP.length]];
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
