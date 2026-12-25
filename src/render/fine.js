// Veredelt ein fertiges Pixelbild: doppelt so feine Pixel, Kantenlicht von links oben, Schatten rechts
// unten und etwas Körnung. So passen alle Bauten zusammen, ohne dass jedes neu gezeichnet werden muss.
// Leuchtendes bleibt unberührt. Schaden (decay.js) kommt vorher, damit auch Risse und Löcher Kanten bekommen.

const cache = new WeakMap();

const grain = (x, y) => {
  let v = Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
};

/** Kräftige helle Farben und reines Weiß leuchten. */
export function glows(r, g, b) {
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  return max > 215 && (max - min > 70 || min === 255);
}

let plain = false;
/** Nur für den Vergleich im Test-Modus: Bauten ohne Veredelung, Fundament und Mauer. */
export const setPlainBuildings = (on) => {
  plain = on;
};
export const isPlainBuildings = () => plain;

/** image als doppelt so großes Canvas, je Bild nur einmal gerechnet. */
export function fine(image) {
  // Schon fein gezeichnet (Türme der Basis).
  if (plain || image.fineArt) return image;
  if (!cache.has(image)) cache.set(image, refine(image));
  return cache.get(image);
}

function refine(image) {
  const { width: w, height: h } = image;
  // Ein Rand ringsum erspart die Abfragen am Bildrand. Farben als 0xAABBGGRR.
  const wide = w + 2;
  const src = new Uint32Array(wide * (h + 2));
  const read = new Uint32Array(image.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  for (let y = 0; y < h; y++) src.set(read.subarray(y * w, (y + 1) * w), (y + 1) * wide + 1);
  // Kontur, Schatten und leer: dort fängt eine Kante an.
  const dark = Uint8Array.from(src, (v) => (v >>> 24 < 100 || (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255) < 70 ? 1 : 0));
  const out = document.createElement('canvas');
  out.width = w * 2;
  out.height = h * 2;
  const ctx = out.getContext('2d');
  const result = ctx.createImageData(w * 2, h * 2);
  const pixels = new Uint32Array(result.data.buffer);
  for (let y = 0; y < h; y++) {
    const fall = 1.05 - (y / h) * 0.2;
    for (let x = 0; x < w; x++) {
      const at = (y + 1) * wide + x + 1;
      const e = src[at];
      const [up, right, left, down] = [src[at - wide], src[at + 1], src[at - 1], src[at + wide]];
      const flat = e === up && e === right && e === left && e === down;
      if (flat && !e) continue;
      for (let n = 0; n < 4; n++) {
        // Ecken von Schrägen werden halbiert (Scale2x).
        let v = e;
        if (!flat) {
          if (n === 0 && left === up && left !== down && up !== right) v = up;
          else if (n === 1 && up === right && up !== left && right !== down) v = right;
          else if (n === 2 && down === left && down !== right && left !== up) v = left;
          else if (n === 3 && right === down && right !== up && down !== left) v = down;
        }
        const [r, g, b, alpha] = [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24];
        const to = (y * 2 + (n >> 1)) * w * 2 + x * 2 + (n & 1);
        if (alpha < 100 || r + g + b < 70 || glows(r, g, b)) {
          pixels[to] = v;
          continue;
        }
        let light = fall;
        if (n < 2 && dark[at - wide]) light += 0.32;
        else if (!(n & 1) && dark[at - 1]) light += 0.18;
        if (n > 1 && dark[at + wide]) light -= 0.24;
        else if (n & 1 && dark[at + 1]) light -= 0.18;
        if (flat) light += (grain(x, y * 2 + (n >> 1)) - 0.5) * 0.12;
        pixels[to] = ((alpha << 24) | (Math.min(255, b * light) << 16) | (Math.min(255, g * light) << 8) | Math.min(255, r * light)) >>> 0;
      }
    }
  }
  ctx.putImageData(result, 0, 0);
  return out;
}
