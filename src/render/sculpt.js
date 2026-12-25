// Werkzeug für große Kreaturen und Nester: Formen mit Volumen, Licht von oben links, wenige klare
// Stufen je Farbe und dunkle Kontur. Gezeichnet wird in ein Pixelraster wie bei grid() in siteArt.js.

export const LINE = '#0a0e17';

const unit = (x, y, z) => {
  const len = Math.sqrt(x * x + y * y + z * z);
  return [x / len, y / len, z / len];
};
const SUN = unit(-0.55, -0.68, 0.5);

/** Feste Körnung je Bildpunkt, 0 bis unter 1. */
export const noise = (x, y, seed = 0) => {
  let v = Math.imul(x + 17 + seed, 73856093) ^ Math.imul(y + 31, 19349663);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
};

/**
 * size: Kantenlänge. Alle Formen liegen in der Reihenfolge ihres Aufrufs übereinander. ramp: Farben von
 * dunkel nach hell. Was in part() steht, hebt sich mit dunkler Kante von dem darunter ab.
 */
export function sculptor(size) {
  const cells = Array(size * size).fill(null);
  const body = new Uint8Array(size * size); // 1 gehört zum Körper und bekommt die Kontur
  let layer = null;
  const put = (x, y, color) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = y * size + x;
    if (layer) layer.set(i, color);
    else {
      cells[i] = color;
      body[i] = 1;
    }
  };

  /** Alle Bildpunkte im Kasten. */
  const scan = (x0, y0, x1, y1, fn) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(size - 1, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(size - 1, Math.ceil(x1)); x++) fn(x, y, x + 0.5, y + 0.5);
    }
  };

  const tone = (ramp, n, x, y, rough, bias) => {
    const lit = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
    const t = (lit + 0.3) / 1.28 + bias + (noise(x >> 1, y >> 1) - 0.5) * rough;
    return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(t * ramp.length)))];
  };

  /** Eiförmiger Körper. angle in Grad, rough: wie narbig die Haut ist, bias: heller oder dunkler. */
  const blob = (ramp, cx, cy, rx, ry, { angle = 0, rough = 0.1, bias = 0 } = {}) => {
    const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const reach = Math.max(rx, ry) + 1;
    scan(cx - reach, cy - reach, cx + reach, cy + reach, (x, y, px, py) => {
      const [dx, dy] = [px - cx, py - cy];
      const [u, v] = [(dx * cos + dy * sin) / rx, (dy * cos - dx * sin) / ry];
      const d = u * u + v * v;
      if (d > 1) return;
      const n = unit(u * cos - v * sin, u * sin + v * cos, Math.sqrt(1 - d) + 0.05);
      put(x, y, tone(ramp, n, x, y, rough, bias));
    });
  };

  /** Runder Strang durch Punkte [x, y, Dicke]: Beine, Hörner, Klauen, Rippen. */
  const limb = (ramp, points, { rough = 0.08, bias = 0 } = {}) => {
    const best = new Map();
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay, ar], [bx, by, br]] = [points[i - 1], points[i]];
      const [ex, ey] = [bx - ax, by - ay];
      const len = ex * ex + ey * ey || 1;
      const reach = Math.max(ar, br) + 1;
      scan(Math.min(ax, bx) - reach, Math.min(ay, by) - reach, Math.max(ax, bx) + reach, Math.max(ay, by) + reach, (x, y, px, py) => {
        const t = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / len));
        const r = ar + (br - ar) * t;
        const [dx, dy] = [px - ax - ex * t, py - ay - ey * t];
        const d = Math.sqrt(dx * dx + dy * dy) / Math.max(r, 0.5);
        const key = y * size + x;
        if (d <= 1 && (!best.has(key) || best.get(key)[0] > d)) best.set(key, [d, dx / Math.max(r, 0.5), dy / Math.max(r, 0.5), x, y]);
      });
    }
    for (const [d, nx, ny, x, y] of best.values()) put(x, y, tone(ramp, unit(nx, ny, Math.sqrt(1 - d * d) + 0.05), x, y, rough, bias));
  };

  /** Flaches Vieleck. */
  const poly = (color, points) => {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, px, py) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[j];
        if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
      }
      if (inside) put(x, y, color);
    });
  };

  /** Linienzug, w breit. */
  const line = (color, points, w = 1) => {
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
      for (let k = 0; k <= n; k++) {
        const [x, y] = [Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n)];
        for (let j = 0; j < w; j++) for (let l = 0; l < w; l++) put(x + l, y + j, color);
      }
    }
  };

  const rect = (color, x, y, w = 1, h = 1) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(Math.round(x) + i, Math.round(y) + j, color);
  };

  /** Alles aus draw() als eigenes Teil, rim: Farbe der Kante gegen das darunter. */
  const part = (draw, rim = LINE) => {
    const outer = layer;
    layer = new Map();
    draw();
    const own = layer;
    layer = outer;
    for (const i of own.keys()) {
      const x = i % size;
      for (const n of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size]) {
        if (n >= 0 && body[n] && !own.has(n)) cells[n] = rim;
      }
    }
    for (const [i, color] of own) put(i % size, Math.floor(i / size), color);
  };

  /** Boden darunter (Schatten, Schleim): halb durchsichtig erlaubt, ohne Kontur. */
  const ground = (color, x, y) => {
    if (x >= 0 && y >= 0 && x < size && y < size && !body[y * size + x]) cells[y * size + x] = color;
  };

  /** Ausgefranster Fleck auf dem Boden, nach außen lichter und gesprenkelt: so wächst ein Bau aus dem Land. */
  const creep = (colors, cx, cy, rx, ry, seed = 0) => {
    const spokes = 11;
    const reach = (angle) => {
      const at = ((angle / (Math.PI * 2) + 1) % 1) * spokes;
      const k = Math.floor(at);
      const [a, b] = [noise(k % spokes, 3, seed), noise((k + 1) % spokes, 3, seed)];
      return 0.78 + (a + (b - a) * (at - k)) * 0.34;
    };
    scan(cx - rx * 1.2, cy - ry * 1.2, cx + rx * 1.2, cy + ry * 1.2, (x, y, px, py) => {
      const [u, v] = [(px - cx) / rx, (py - cy) / ry];
      const d = Math.sqrt(u * u + v * v) / reach(Math.atan2(v, u));
      if (d > 1.12) return;
      const grain = noise(x, y, seed);
      if (d > 0.96) {
        if (grain > 0.5 + (d - 0.96) * 2.5) ground(colors[2], x, y);
      } else if (d > 0.78) ground(colors[grain > 0.82 ? 1 : 2], x, y);
      else ground(colors[grain > 0.9 ? 1 : 0], x, y);
    });
  };

  /** Kontur ringsum und ins Raster g schreiben. */
  const into = (g) => {
    const edge = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        if (body[i]) continue;
        if ((x > 0 && body[i - 1]) || (x < size - 1 && body[i + 1]) || (y > 0 && body[i - size]) || (y < size - 1 && body[i + size])) edge.push(i);
      }
    }
    for (const i of edge) cells[i] = LINE;
    cells.forEach((color, i) => color && g.set(color, i % size, Math.floor(i / size)));
  };

  return { size, blob, limb, poly, line, rect, part, ground, creep, into, dot: (color, x, y) => put(Math.round(x), Math.round(y), color) };
}
