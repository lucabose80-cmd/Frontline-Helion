// Schaden und Unterversorgung als Filter über jedes fertige Pixelbild. Kein Bauwerk, keine Ausbaustufe und
// keine Fraktion braucht ein eigenes Schadensbild. stage: 0 heil, 1 angeschlagen, 2 beschädigt, 3 schwer
// beschädigt (condition.js). dim: 0 versorgt, 1 knapp, 2 kaum noch.
const LINE = [10, 14, 23];
// Gut gemischt, sonst werden aus Flecken große gleichmäßige Flächen.
function hash(a, b, c = 0) {
  let v = Math.imul(a + 17, 73856093) ^ Math.imul(b + 31, 19349663) ^ Math.imul(c + 7, 83492791);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  v = Math.imul(v ^ (v >>> 12), 0x297a2d39);
  return ((v ^ (v >>> 15)) >>> 0) / 4294967296;
}

const VARIANTS = 4;
const cache = new WeakMap();

/** Je Bild, Stufe und Muster nur einmal gerechnet. */
function remember(image, key, make) {
  let known = cache.get(image);
  if (!known) cache.set(image, (known = new Map()));
  if (!known.has(key)) known.set(key, make());
  return known.get(key);
}

/** image als Canvas mit Schaden und Unterversorgung, unverändert, wenn beides fehlt. seed: feste Nummer der Stelle. */
export function decay(image, { stage = 0, dim = 0, seed = 0 } = {}) {
  if (!stage && !dim) return image;
  const variant = seed % VARIANTS;
  return remember(image, `${stage}/${dim}/${variant}`, () => filter(image, stage, dim, variant + 3, false));
}

/** flat: Straße, dort bricht keine Ecke weg. */
function filter(image, stage, dim, seed, flat) {
  const { width: w, height: h } = image;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.fineArt = image.fineArt;
  out.up = image.up;
  // Große, fein gezeichnete Bilder: weniger, dafür gröbere Risse und Löcher, sonst sieht es aus wie Rauschen.
  const coarse = image.fineArt && w >= 64 ? 2 : 1;
  const ctx = out.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  const p = data.data;
  const orig = p.slice();
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && orig[(y * w + x) * 4 + 3] > 200;
  const line = (x, y) => {
    const i = (y * w + x) * 4;
    return orig[i] + orig[i + 1] + orig[i + 2] < 70;
  };
  const put = (x, y, [r, g, b], a = 255) => p.set([r, g, b, a], (y * w + x) * 4);
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
  const area = bw * bh;

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!orig[i + 3]) continue;
    let c = [p[i], p[i + 1], p[i + 2]];
    const [max, min] = [Math.max(...c), Math.min(...c)];
    // Kräftige helle Farben sind Lichter.
    const glow = max >= 190 && max - min >= 60;
    const off = dim === 2 || stage === 3 || ((dim === 1 || stage === 2) && hash(x >> 2, y >> 2, seed) < 0.55);
    if (glow && off) c = orig[i + 3] < 200 ? [0, 0, 0] : [38, 48, 66];
    if (orig[i + 3] < 200 && off) {
      p[i + 3] = 0;
      continue;
    }
    if (dim && !(glow && !off)) {
      const grey = (c[0] * 3 + c[1] * 5 + c[2] * 2) / 10;
      const [mix, dark] = dim === 2 ? [0.75, 0.62] : [0.35, 0.85];
      c = c.map((v, n) => (v * (1 - mix) + grey * [0.92, 1, 1.15][n] * mix) * dark);
    }
    if (stage && solid(x, y) && !line(x, y)) {
      const soot = hash(x >> 1, y >> 1, seed + 5);
      if (soot < [0, 0.1, 0.17, 0.28][stage]) c = c.map((v, n) => v * 0.45 + [16, 13, 16][n]);
      if (stage === 3) c = c.map((v) => v * 0.8);
    }
    p.set(c, i);
  }
  if (!stage) {
    ctx.putImageData(data, 0, 0);
    return out;
  }

  // Risse: gezackte Linien von oben nach unten.
  const cracks = Math.max(1, Math.round((bw / (14 * coarse)) * [0, 0.7, 1.2, 1.6][stage]));
  for (let n = 0; n < cracks; n++) {
    let x = Math.round(x0 + (bw * (n + 0.3 + 0.4 * hash(n, 3, seed))) / cracks);
    const from = Math.round(y0 + bh * 0.15 * hash(n, 7, seed));
    const to = from + bh * [0, 0.65, 0.8, 0.95][stage];
    for (let y = from; y < to && y <= y1; y++) {
      const r = hash(n, y, seed);
      x += r < 0.33 ? -1 : r > 0.67 ? 1 : 0;
      if (solid(x, y)) put(x, y, LINE);
      if (stage > 1 && r > 0.67 && solid(x + 1, y)) put(x + 1, y, LINE);
    }
  }
  // Löcher mit angesengtem Rand, bei schweren Schäden glüht es darin.
  const holes = stage < 2 ? 0 : Math.max(1, Math.round((area / (260 * coarse * coarse)) * (stage - 1)));
  for (let n = 0; n < holes; n++) {
    const cx = Math.round(x0 + bw * (0.18 + 0.64 * hash(n, 11, seed)));
    const cy = Math.round(y0 + bh * (0.25 + 0.55 * hash(n, 13, seed)));
    const r = coarse * (Math.min(bw, bh) > 20 ? 2 + (stage === 3) : 1.5);
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (!solid(x, y)) continue;
      const d = Math.hypot(x - cx, y - cy) + hash(x, y, seed) * 0.9;
      if (d < r) put(x, y, stage === 3 && !flat && hash(x, y, 9) < 0.2 ? [255, 122, 26] : LINE);
      else if (d < r + 1) put(x, y, [84, 60, 52]);
    }
  }
  // Schwer beschädigt: Eine Ecke oben ist weggebrochen, unten liegen Trümmer.
  if (stage === 3 && !flat) {
    const right = hash(1, 1, seed) < 0.5;
    for (let y = y0; y < y0 + bh * 0.45; y++) for (let x = x0; x <= x1; x++) {
      const side = right ? x1 - x : x - x0;
      const edge = bw * 0.42 - (y - y0) * (bw / bh) * 0.95 + 2 * hash(x >> 1, y >> 1, seed);
      if (side < edge - 1) p[(y * w + x) * 4 + 3] = 0;
      else if (side < edge && solid(x, y)) put(x, y, LINE);
    }
    for (let n = 0; n < bw / 4; n++) {
      const x = Math.round(x0 + bw * hash(n, 21, seed));
      const y = Math.min(h - 2, y1 - (n % 2));
      put(x, y, [96, 104, 122]);
      put(Math.min(w - 1, x + 1), y, [66, 74, 92]);
      put(x, y + 1, LINE);
      put(Math.min(w - 1, x + 1), y + 1, LINE);
    }
  }
  ctx.putImageData(data, 0, 0);
  return out;
}

/** Straßenkachel: erst fehlende Platten, dann ein Loch. Ganz zerrissen zeichnet sie roadBreak.js. */
export function decayRoad(image, stage, tile) {
  if (!stage) return image;
  const variant = tile % VARIANTS;
  return remember(image, `road/${stage}/${variant}`, () => crater(image, stage, variant + 3));
}

function crater(image, stage, seed) {
  const out = filter(image, stage, 0, seed, true);
  const ctx = out.getContext('2d');
  if (stage === 1) {
    // Einzelne Platten sind ausgebrochen.
    for (let n = 0; n < 5; n++) {
      const [x, y] = [Math.floor(14 * hash(n, 1, seed)), Math.floor(4 + 8 * hash(n, 2, seed))];
      ctx.fillStyle = '#2a2a35';
      ctx.fillRect(x, y, 2 + (n % 2), 2);
    }
    return out;
  }
  const r = 3;
  const [cx, cy] = [6 + 4 * hash(seed, 1), 6 + 4 * hash(seed, 2)];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 1.6 * hash(x >> 1, y >> 1, seed);
    if (d > r + 1) continue;
    ctx.fillStyle = d > r ? '#6b5a4a' : d > r - 1.5 ? '#3a3038' : '#0a0e17';
    ctx.fillRect(x, y, 1, 1);
  }
  return out;
}

const BOLT = ['.kkkkkkk.', 'kkkkyykkk', 'kkkyykkkk', 'kkyyyyykk', 'kkkkyykkk', 'kkkyykkkk', '.kkykkkk.'];

/** Blitz mit Mitte (x, y) für schlechte Versorgung: gelb knapp, rot kaum noch. */
export function drawBolt(ctx, x, y, dim, u = 2) {
  if (!dim) return;
  const [left, top] = [Math.round(x - 4.5 * u), Math.round(y - 3.5 * u)];
  BOLT.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    ctx.fillStyle = c === 'k' ? '#0a0e17' : dim === 2 ? '#ff5a5a' : '#ffe45c';
    ctx.fillRect(left + i * u, top + j * u, u, u);
  }));
}
