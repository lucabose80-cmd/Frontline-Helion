import { BROODS as RULES, broodOf } from '../../game/nests.js';
import { bigOnes } from '../../game/pack.js';
import { BEASTS, beastPixels, DEATH } from './beastArt.js';
import { fine } from '../fine.js';

// Jede Kreatur auf der Karte läuft über diese eine Stelle: am Nest, auf Patrouille und im Kampf.

/** Jedes Nest brütet eine der beiden Arten. leader: der Anführer einer Horde. */
const BROODS = [
  { kinds: ['hetzer', 'stecher', 'speier', 'panzer'], leader: 'sichel' },
  { kinds: ['reisser', 'schwinge', 'giftkroete', 'rammbock'], leader: 'alpha' },
];
/** Tier n im Rudel ist diese Form. Die ersten vier sind alle verschieden, danach überwiegen die schnellen. */
const LINEUP = [0, 1, 2, 3, 0, 1, 0, 2, 0, 3, 1, 0, 0, 2];

export { broodOf };

/** Form von Tier n eines Rudels. Eine Horde führt der Anführer an (n = 0), dahinter kommen die besonderen Gegner. */
export function beastKind(brood, n, wave) {
  const { kinds, leader } = BROODS[brood];
  const plain = n - bigOnes(wave);
  if (plain >= 0) return kinds[LINEUP[plain % LINEUP.length]];
  const { elite } = RULES[brood];
  const special = elite[(n - 1) % elite.length];
  // Ohne eigenes Bild sehen sie aus wie der Anführer.
  return n && BEASTS[special] ? special : leader;
}

/** Nur Flieger kommen über Wasser. */
export const canFly = (brood, n, wave) => Boolean(BEASTS[beastKind(brood, n, wave)].flies);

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
  // Veredelt wie die Bauten und Nester: Ein Bildpunkt ist dann so groß wie bei den Figuren.
  return fine(cache.get(key));
}

/** Bild einer Pose im Schritt step. Fressen heißt zubeißen und wieder aufschauen, Flügel schlagen immer. */
export function beastPose(kind, pose, step) {
  const odd = (step >> 1) % 2;
  if (pose === 'walk' || (pose === 'look' && BEASTS[kind].flies)) return odd ? 'walkB' : 'walkA';
  if (pose === 'eat') return odd ? 'eat' : 'look';
  return pose;
}

/** Leuchtender Ring am Boden unter einem Anführer, damit man ihn auch im Gedränge und weit weg findet. */
function crownRing(ctx, at, size, unit, frame) {
  const [rx, ry] = [size * 0.46, size * 0.15];
  const y = at.y + size * 0.4;
  const dot = Math.max(unit, 1.5);
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    // Ein heller Bogen läuft um den Ring.
    const lit = (i + frame) % 14 < 5;
    ctx.fillStyle = lit ? '#fff6c2' : '#ffb21f';
    ctx.fillRect(at.x + Math.cos(angle) * rx - dot, y + Math.sin(angle) * ry - dot / 2, dot * 2, dot);
  }
}

const GRID = 48; // feine Pixel der gewöhnlichen Tiere
const WIDTH = 1.4; // Kacheln, etwa doppelt so groß wie eine Figur

/**
 * Kreatur Nummer n ihres Rudels, Mitte bei at. brood: siehe broodOf, wave: Nummer in WAVES, pose: 'walk',
 * 'eat', 'sleep' oder 'look', left: Blickrichtung, grow: wie weit sie geschlüpft ist. Ein Grafik-Pixel ist
 * wie bei den Nestern eine ganze Zahl Gerätepixel. hit: eben getroffen, blitzt weiß auf. dying: 0 bis 1, wie
 * weit es gestorben ist, bei 1 ist nichts mehr da. Gibt Breite und Höhe zurück.
 */
export function drawBeast(ctx, at, tile, frame, { brood = 0, n = 0, wave, pose = 'walk', left = false, grow = 1, hit = false, dying = 0 } = {}) {
  const kind = beastKind(brood, n, wave);
  const dead = dying > 0 && DEATH[Math.min(DEATH.length - 1, Math.floor(dying * DEATH.length))];
  const image = beastSprite(kind, dead || (hit ? 'hit' : beastPose(kind, pose, frame + n)), left);
  const ratio = ctx.getTransform().a || 1;
  const unit = (Math.max(1, Math.round((Math.max(14, tile * WIDTH) * ratio) / GRID)) / ratio) * (0.35 + 0.65 * grow);
  // Feine Pixel, auch wenn die Veredelung im Test-Modus aus ist.
  const size = BEASTS[kind].size * 2 * unit;
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  if (kind === BROODS[brood].leader && !dead) crownRing(ctx, at, size, unit, frame);
  const alpha = ctx.globalAlpha;
  // Erst im letzten Drittel verblassen, vorher soll man es fallen sehen.
  if (dead) ctx.globalAlpha = alpha * Math.max(0, Math.min(1, (1 - dying) * 3));
  ctx.drawImage(image, snap(at.x - size / 2), snap(at.y - size / 2), size, size);
  ctx.globalAlpha = alpha;
  return { width: size, height: size };
}
