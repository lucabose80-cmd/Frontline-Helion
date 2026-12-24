import { FACTIONS } from './figures/sprites.js';

// Wappen je Fraktion, 11 × 11. Schon der Umriss ist verschieden, damit man sie auf dem Ring klein und
// ohne Farbe auseinanderhält. o Kontur, a Farbe der Fraktion, w hell, d dunkel.
const ROWS = {
  // Strahlender Stern
  aurora: ['.....o.....', '....oao....', '....oao....', '...oawao...', '.ooawwwaoo.', 'oaawwwwwaao', '.ooawwwaoo.', '...oawao...', '....oao....', '....oao....', '.....o.....'],
  // Wabe mit Auge
  ferron: ['...ooooo...', '..oaaaaao..', '.oaaaaaaao.', 'oaaaddaaaao', 'oaadwwdaaao', 'oaadwwdaaao', 'oaadwwdaaao', 'oaaaddaaaao', '.oaaaaaaao.', '..oaaaaao..', '...ooooo...'],
  // Mondsichel
  vanta: ['...ooooo...', '..oaaaao...', '.oaaaoo....', 'oaaao......', 'oaaao..o...', 'oaaao.owo..', 'oaaao..o...', 'oaaaao...oo', '.oaaaaoooao', '..oaaaaaao.', '...oooooo..'],
  // Zwei Winkel wie ein Rangabzeichen
  kael: ['.....o.....', '....oao....', '...oaaao...', '..oaaoaao..', '.oaao.oaao.', 'oaao.o.oaao', 'oao.owo.oao', 'oo.owwwo.oo', '..owwowwo..', '.owwo.owwo.', '.ooo...ooo.'],
};
export const EMBLEM_SIZE = 11;
const DARK = { aurora: '#1c6f86', ferron: '#7a3a10', vanta: '#3d2f63', kael: '#7a2f1f' };

/** Zellen eines Wappens (Farbe oder null). */
export function emblemPixels(look) {
  const colors = { o: '#0a0e17', a: FACTIONS[look].accent, w: '#ffffff', d: DARK[look] };
  return ROWS[look].flatMap((row) => [...row].map((c) => colors[c] ?? null));
}

const cache = new Map();
export function emblemSprite(look) {
  if (!cache.has(look)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = EMBLEM_SIZE;
    const ctx = canvas.getContext('2d');
    emblemPixels(look).forEach((color, i) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(i % EMBLEM_SIZE, Math.floor(i / EMBLEM_SIZE), 1, 1);
    });
    cache.set(look, canvas);
  }
  return cache.get(look);
}

/** Wappen mit Mitte (x, y), etwa width CSS-Pixel breit. own: heller Rahmen für die eigene Basis. */
export function drawEmblem(ctx, look, x, y, width, own = false) {
  const ratio = ctx.getTransform().a || 1;
  const step = Math.max(1, Math.round((width * ratio) / EMBLEM_SIZE)) / ratio;
  const size = step * EMBLEM_SIZE;
  const [left, top] = [x - size / 2, y - size / 2].map((v) => Math.round(v * ratio) / ratio);
  const plate = (color, grow) => {
    ctx.fillStyle = color;
    ctx.fillRect(left - grow * step, top - grow * step, size + 2 * grow * step, size + 2 * grow * step);
  };
  if (own) plate('#ffffff', 2);
  plate('#0a0e17', 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(emblemSprite(look), left, top, size, size);
}
