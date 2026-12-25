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
function glows(r, g, b) {
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  return max > 215 && (max - min > 70 || min === 255);
}

/** image als doppelt so großes Canvas, je Bild nur einmal gerechnet. */
export function fine(image) {
  if (!cache.has(image)) cache.set(image, refine(image));
  return cache.get(image);
}

function refine(image) {
  const { width: w, height: h } = image;
  const { data } = image.getContext('2d').getImageData(0, 0, w, h);
  const src = new Uint32Array(data.buffer);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
  // Kontur, Schatten und leer: dort fängt eine Kante an.
  const dark = Uint8Array.from(src, (v) => (v >>> 24 < 100 || (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255) < 70 ? 1 : 0));
  const edge = (x, y) => x < 0 || y < 0 || x >= w || y >= h || dark[y * w + x] === 1;
  const out = document.createElement('canvas');
  out.width = w * 2;
  out.height = h * 2;
  const ctx = out.getContext('2d');
  const result = ctx.createImageData(w * 2, h * 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [e, up, right, left, down] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
      // Ecken von Schrägen werden halbiert (Scale2x).
      const four = [
        left === up && left !== down && up !== right ? up : e,
        up === right && up !== left && right !== down ? right : e,
        down === left && down !== right && left !== up ? left : e,
        right === down && right !== up && down !== left ? down : e,
      ];
      const flat = e === up && e === right && e === left && e === down;
      four.forEach((v, n) => {
        const [i, j] = [x * 2 + (n & 1), y * 2 + (n >> 1)];
        const alpha = v >>> 24;
        if (!alpha) return;
        let rgb = [v & 255, (v >> 8) & 255, (v >> 16) & 255];
        if (alpha > 99 && rgb[0] + rgb[1] + rgb[2] >= 70 && !glows(...rgb)) {
          let light = 1.05 - (j / (h * 2)) * 0.2;
          if (n < 2 && edge(x, y - 1)) light += 0.32;
          else if (!(n & 1) && edge(x - 1, y)) light += 0.18;
          if (n > 1 && edge(x, y + 1)) light -= 0.24;
          else if (n & 1 && edge(x + 1, y)) light -= 0.18;
          if (flat) light += (grain(i >> 1, j) - 0.5) * 0.12;
          rgb = rgb.map((c) => Math.min(255, c * light));
        }
        result.data.set([...rgb, alpha], (j * w * 2 + i) * 4);
      });
    }
  }
  ctx.putImageData(result, 0, 0);
  return out;
}
