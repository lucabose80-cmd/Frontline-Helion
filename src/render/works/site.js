import { figureSprite } from '../figures/sprites.js';
import { canvasOf, clamp, dust, hash, lerp, LINE, line, oval, rect, shadow, span, sparks } from './kit.js';

// Baustellen je Fraktion, jede mit eigener Form, eigener Bewegung und eigener Art, wie das Gebäude entsteht:
// Aurora druckt es aus Licht Zeile für Zeile, Ferrons Drohnen setzen Wabe auf Wabe, bei Vanta verdichtet
// sich Schatten, Kael hebt Panzerplatten mit dem Kran ein. Alles leitet sich vom fertigen Gebäudebild ab,
// deshalb passt es zu jedem Gebäude.

/** Figur mit den Füßen bei (x, y), 1 Bildpunkt = 1 feiner Pixel. */
export function worker(ctx, faction, pose, x, y, left = false) {
  shadow(ctx, x, y, 6, 2);
  ctx.drawImage(figureSprite(faction, pose, left, 'builder'), Math.round(x) - 14, Math.round(y) - 26);
}

const pixelsOf = (image) => image.getContext('2d').getImageData(0, 0, image.width, image.height).data;

/** Liegt (x, y) im Umriss des Gebäudes, und am Rand davon? */
function shapeOf(data, w, h) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 100;
  return { solid, edge: (x, y) => solid(x, y) && !(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1)) };
}

const rgba = (hex, a = 255) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(a);

/** Baut aus dem fertigen Bild das halbfertige: paint(x, y, solid, edge) gibt null (Original), [r,g,b,a] oder 0 (leer). */
function compose(image, paint) {
  const { width: w, height: h } = image;
  const data = pixelsOf(image);
  const shape = shapeOf(data, w, h);
  const out = canvasOf(w, h);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!shape.solid(x, y)) continue;
      const i = (y * w + x) * 4;
      const c = paint(x, y, shape);
      if (c === 0) continue;
      img.data.set(c ?? data.subarray(i, i + 4), i);
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

// ---------------------------------------------------------------- Aurora: Lichtdrucker

const aurora = {
  body(image, share, frame) {
    const H = image.height;
    const front = Math.round(H * (1 - share));
    return compose(image, (x, y, s) => {
      if (y >= front + 3) return null;
      if (y >= front) return rgba(y === front ? '#ffffff' : '#8ff0ff');
      // Lichtentwurf: Umriss hell, dazwischen ein Raster, das langsam nach oben läuft.
      if (s.edge(x, y)) return rgba('#4fe3ff', 235);
      if ((y + Math.floor(frame / 2)) % 6 === 0 || x % 10 === 0) return rgba('#2a9fc4', 120);
      return rgba('#10405a', 60);
    });
  },
  back() {},
  front(ctx, { X, Y, W, H, share, frame }) {
    const edge = Y + H * (1 - share);
    const bottom = Y + H + 2;
    // Zwei Lichtmasten auf Standfüßen
    for (const x of [X - 7, X + W + 6]) {
      shadow(ctx, x + 2, bottom, 9, 3);
      rect(ctx, LINE, x - 6, bottom - 6, 13, 6);
      rect(ctx, '#9fb4cc', x - 5, bottom - 5, 11, 3);
      rect(ctx, '#eef6ff', x - 5, bottom - 5, 11, 1);
      rect(ctx, LINE, x - 3, Y - 12, 7, bottom - 6 - (Y - 12));
      rect(ctx, '#b7c9de', x - 2, Y - 11, 5, bottom - 5 - (Y - 11));
      rect(ctx, '#eef6ff', x - 2, Y - 11, 2, bottom - 5 - (Y - 11));
      for (let y = Y - 6; y < bottom - 8; y += 9) rect(ctx, '#2a9fc4', x - 1, y, 3, 3);
      oval(ctx, LINE, x, Y - 14, 5, 5);
      oval(ctx, '#4fe3ff', x, Y - 14, 3, 3);
      rect(ctx, '#ffffff', x - 1, Y - 16, 2, 2);
    }
    if (share >= 1) return;
    // Lichtschiene zwischen den Masten, darauf der Druckkopf
    const [left, right] = [X - 4, X + W + 4];
    ctx.globalAlpha = 0.35;
    rect(ctx, '#4fe3ff', left, edge - 2, right - left, 5);
    ctx.globalAlpha = 1;
    rect(ctx, '#c8f7ff', left, edge, right - left, 1);
    const t = Math.abs(((frame / 14) % 2) - 1);
    const head = lerp(X + 6, X + W - 6, t);
    ctx.globalAlpha = 0.5;
    for (const x of [X - 7, X + W + 6]) line(ctx, '#4fe3ff', x, Y - 14, head, edge - 4);
    ctx.globalAlpha = 1;
    rect(ctx, LINE, head - 6, edge - 8, 13, 8);
    rect(ctx, '#eef6ff', head - 5, edge - 7, 11, 4);
    rect(ctx, '#6f86a3', head - 5, edge - 4, 11, 2);
    rect(ctx, '#4fe3ff', head - 2, edge - 3, 5, 3);
    rect(ctx, '#ffffff', head - 1, edge, 3, 2);
    for (let i = 0; i < 7; i++) {
      const age = (frame * 2 + i * 5) % 16;
      rect(ctx, age < 6 ? '#ffffff' : '#4fe3ff', head + (hash(i, 9) - 0.5) * 18, edge - age, 1, age < 8 ? 2 : 1);
    }
  },
  crew(ctx, { X, Y, W, H, share, frame }) {
    const pose = share >= 1 ? 'idle' : (frame >> 2) % 2 ? 'build0' : 'build1';
    worker(ctx, 'aurora', pose, X - 18, Y + H + 6, false);
    worker(ctx, 'aurora', pose, X + W + 17, Y + H + 9, true);
  },
  finish(ctx, { X, Y, W, H }, t) {
    for (let i = 0; i < 24; i++) {
      const x = X + hash(i, 1) * W;
      const y = Y + H - hash(i, 2) * H - t * 26;
      ctx.globalAlpha = 1 - t;
      rect(ctx, '#c8f7ff', x, y, 1, 4);
    }
    ctx.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------- Ferron: Wabe auf Wabe

const HEX = { w: 12, h: 10 };
/** Wabenzelle eines Pixels: Mitte und Abstand zum Rand. */
function cellOf(x, y) {
  let best = null;
  const row = Math.floor(y / HEX.h);
  for (let r = row - 1; r <= row + 1; r++) {
    const off = (r & 1) * (HEX.w / 2);
    const col = Math.floor((x - off) / HEX.w);
    for (let c = col - 1; c <= col + 1; c++) {
      const [cx, cy] = [off + c * HEX.w + HEX.w / 2, r * HEX.h + HEX.h / 2];
      const d = Math.max(Math.abs(x - cx), Math.abs(x - cx) * 0.5 + Math.abs(y - cy) * 0.9);
      if (!best || d < best.d) best = { c, r, cx, cy, d, gap: 0 };
    }
  }
  return best;
}

/** Zellen des Gebäudes in Bau-Reihenfolge: unten zuerst, etwas durcheinander. */
function cells(image) {
  const s = shapeOf(pixelsOf(image), image.width, image.height);
  const found = new Map();
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (!s.solid(x, y)) continue;
      const c = cellOf(x, y);
      found.set(`${c.c}/${c.r}`, c);
    }
  }
  return [...found.values()].sort((a, b) => b.cy + hash(b.c, b.r) * 14 - (a.cy + hash(a.c, a.r) * 14));
}

const ferron = {
  body(image, share) {
    const list = cells(image);
    const done = share * list.length;
    const order = new Map(list.map((c, i) => [`${c.c}/${c.r}`, i]));
    return compose(image, (x, y, s) => {
      const c = cellOf(x, y);
      const n = order.get(`${c.c}/${c.r}`);
      const rim = c.d > HEX.w / 2 - 1.1;
      if (n < done - 1.5) return null;
      if (n < done) {
        // Frisch gesetzt: die Wabe glüht noch.
        return rim ? rgba('#ffe45c') : rgba(n < done - 0.8 ? '#ff7a3c' : '#ffb454');
      }
      if (rim || s.edge(x, y)) return rgba('#a8742c', 215);
      return rgba('#3a2a16', 90);
    });
  },
  back(ctx, { X, Y, W, H, share }) {
    // Plattenstapel, der kleiner wird
    const x = X - 24;
    const n = Math.ceil((1 - share) * 6);
    shadow(ctx, x + 8, Y + H + 3, 12, 4);
    for (let i = 0; i < n; i++) {
      const y = Y + H - i * 4;
      rect(ctx, LINE, x - 1, y - 4, 18, 6);
      rect(ctx, '#8d97a8', x, y - 3, 16, 4);
      rect(ctx, '#d0b890', x, y - 3, 16, 1);
      rect(ctx, '#4d5566', x + 4 + (i % 2) * 6, y - 1, 3, 1);
    }
  },
  front(ctx, { X, Y, W, H, share, frame, image }) {
    if (share >= 1) return;
    const list = cells(image);
    const done = share * list.length;
    const source = { x: X - 16, y: Y + H - 22 };
    // Drei Drohnen: eine holt eine Platte, eine setzt, eine schweißt.
    for (let k = 0; k < 3; k++) {
      const n = Math.min(list.length - 1, Math.floor(done) + k);
      const target = { x: X + list[n].cx, y: Y + list[n].cy - 10 };
      const phase = k === 0 ? 1 : (frame / 16 + k * 0.5) % 1;
      const go = k === 0 ? 1 : phase < 0.5 ? phase * 2 : 2 - phase * 2;
      const carrying = k !== 0 && phase < 0.5;
      const at = k === 0 ? { x: target.x + (frame % 8 < 4 ? 9 : 8), y: target.y } : { x: lerp(source.x + k * 3, target.x, go), y: lerp(source.y, target.y, go) - Math.sin(go * Math.PI) * 10 };
      const bob = Math.sin(frame * 0.5 + k * 2) * 1.5;
      shadow(ctx, at.x, Math.min(Y + H + 5, at.y + 24), 6, 2, 0.35);
      if (carrying) {
        rect(ctx, LINE, at.x - 6, at.y + bob + 1, 13, 7);
        rect(ctx, '#d0b890', at.x - 5, at.y + bob + 2, 11, 4);
        rect(ctx, '#6f5c42', at.x - 5, at.y + bob + 5, 11, 1);
      }
      const flip = k === 0 || (k !== 0 && phase >= 0.5);
      ctx.drawImage(figureSprite('ferron', k === 0 && frame % 8 < 4 ? 'build1' : 'build0', flip, 'builder'), Math.round(at.x) - 14, Math.round(at.y + bob) - 20);
      if (k === 0) sparks(ctx, X + list[n].cx, Y + list[n].cy, frame, 4, ['#ffffff', '#ffe45c', '#ff7a3c'], 9, 11);
    }
  },
  crew() {},
  finish(ctx, { X, Y, W, H }, t) {
    // Ein Glühen läuft über die Nähte, dann kühlt das Metall ab.
    for (let i = 0; i < 18; i++) sparks(ctx, X + hash(i, 4) * W, Y + hash(i, 5) * H, Math.floor(t * 12), i, ['#ffe45c', '#ff7a3c'], 2, 6);
    dust(ctx, X + W / 2, Y + H, t, '#c98a50', 24);
  },
};

// ---------------------------------------------------------------- Vanta: Schatten verdichtet sich

const noise = (x, y, k) => {
  const [a, b] = [Math.floor(x / k), Math.floor(y / k)];
  const [u, v] = [x / k - a, y / k - b];
  return lerp(lerp(hash(a, b), hash(a + 1, b), u), lerp(hash(a, b + 1), hash(a + 1, b + 1), u), v);
};

const vanta = {
  body(image, share, frame) {
    const [w, h] = [image.width, image.height];
    return compose(image, (x, y, s) => {
      const far = Math.hypot((x - w / 2) / w, (y - h * 0.62) / h) * 1.2;
      const at = clamp(far * 0.7 + noise(x, y, 7) * 0.5 - 0.02);
      if (at < share * 1.08 - 0.05) return null;
      if (at < share * 1.08) return rgba(at < share * 1.08 - 0.02 ? '#b18cff' : '#e9dcff');
      if (share >= 1) return null;
      // Der Schatten, aus dem es kommt: brodelt dunkel, mit violettem Saum.
      const swirl = noise(x + frame * 0.9, y + frame * 1.6, 5);
      if (s.edge(x, y)) return rgba('#8d5fd6', 190);
      return swirl > 0.62 ? rgba('#3a2f54', 215) : swirl > 0.45 ? rgba('#1c1430', 225) : rgba('#0c0916', 200);
    });
  },
  back(ctx, { X, Y, W, H, share, frame }) {
    // Lache aus Schatten unter der Baustelle
    const grow = share < 1 ? Math.min(1, share * 6) : 0;
    if (!grow) return;
    ctx.globalAlpha = 0.75;
    oval(ctx, '#0b0814', X + W / 2, Y + H - 6, (W / 2 + 10) * grow, 14 * grow);
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 16; i++) {
      const turn = (i / 16) * Math.PI * 2 + frame * 0.05;
      rect(ctx, '#6a4fb0', X + W / 2 + Math.cos(turn) * (W / 2 + 6) * grow, Y + H - 6 + Math.sin(turn) * 12 * grow, 3, 1);
    }
    ctx.globalAlpha = 1;
  },
  front(ctx, { X, Y, W, H, share, frame }) {
    if (share >= 1) return;
    // Drei schwebende Splitter weben violette Fäden in den Schatten.
    const posts = [[X - 10, Y + 14], [X + W + 10, Y + 20], [X + W / 2, Y - 14]];
    posts.forEach(([x, y0], k) => {
      const y = y0 + Math.sin(frame * 0.25 + k * 2.1) * 3;
      shadow(ctx, x, k === 2 ? Y - 1 : Y + H + 3, 5, 2, 0.3);
      for (let j = 0; j < 2; j++) {
        const tx = X + W * (0.2 + 0.6 * hash(k, j, Math.floor((frame + k * 3) / 9)));
        const ty = Y + H * (0.25 + 0.6 * hash(j, k, Math.floor((frame + k * 3) / 9) + 5));
        const bow = Math.sin(frame * 0.4 + k + j * 3) * 7;
        for (let i = 0; i <= 26; i++) {
          const t = i / 26;
          const px = lerp(x, tx, t) + Math.sin(t * Math.PI) * bow;
          const py = lerp(y, ty, t) - Math.sin(t * Math.PI) * 6;
          rect(ctx, (i + frame) % 6 < 2 ? '#e9dcff' : '#8d5fd6', px, py, 1, 1);
        }
        rect(ctx, '#e9dcff', tx - 1, ty - 1, 3, 3);
      }
      for (let i = -7; i <= 7; i++) {
        const half = Math.round(4 * (1 - Math.abs(i) / 8));
        rect(ctx, LINE, x - half - 1, y + i, half * 2 + 3, 1);
        rect(ctx, '#5a4880', x - half, y + i, half, 1);
        rect(ctx, '#3a2f54', x, y + i, half + 1, 1);
      }
      rect(ctx, '#ffd34d', x - 1, y - 1, 2, 3);
    });
    // Schwaden, die am Rand aufsteigen
    for (let i = 0; i < 9; i++) {
      const rise = ((frame + i * 7) % 22) / 22;
      ctx.globalAlpha = 0.55 * (1 - rise);
      oval(ctx, i % 3 ? '#2a1d47' : '#4f3a80', X + (i / 8) * W + Math.sin(frame * 0.15 + i) * 4, Y + H - rise * 20, 4 + rise * 3, 3 + rise * 2);
    }
    ctx.globalAlpha = 1;
  },
  crew(ctx, { X, Y, W, H, share, frame }) {
    const pose = share >= 1 ? 'idle' : (frame >> 2) % 2 ? 'build0' : 'build1';
    worker(ctx, 'vanta', pose, X - 16, Y + H + 7, false);
    worker(ctx, 'vanta', pose, X + W + 15, Y + H + 4, true);
  },
  finish(ctx, { X, Y, W, H }, t) {
    // Der Schatten zieht sich ringförmig zurück.
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < 40; i++) {
      const turn = (i / 40) * Math.PI * 2;
      const far = 16 + t * 34;
      rect(ctx, i % 2 ? '#8d5fd6' : '#e9dcff', X + W / 2 + Math.cos(turn) * far, Y + H / 2 + Math.sin(turn) * far * 0.6, 3, 2);
    }
    ctx.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------- Kael: Panzerplatten am Kran

const PLATE = { w: 16, h: 12 };
/** Platten von unten nach oben, je Reihe im Wechsel von links und rechts. */
function plates(image) {
  const s = shapeOf(pixelsOf(image), image.width, image.height);
  const list = [];
  for (let row = 0; row * PLATE.h < image.height; row++) {
    const y = image.height - (row + 1) * PLATE.h;
    const cols = [...Array(Math.ceil(image.width / PLATE.w)).keys()];
    for (const col of row % 2 ? cols.reverse() : cols) {
      const x = col * PLATE.w;
      let filled = false;
      for (let j = 0; j < PLATE.h && !filled; j++) for (let i = 0; i < PLATE.w && !filled; i++) filled = s.solid(x + i, y + j);
      if (filled) list.push({ x, y: Math.max(0, y), w: PLATE.w, h: y < 0 ? PLATE.h + y : PLATE.h });
    }
  }
  return list;
}
const inside = (p, x, y) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;

/** Stand des Krans: wie viele Platten sitzen und wie weit die nächste ist. */
const lift = (image, share) => {
  const list = plates(image);
  const at = share * list.length;
  const done = Math.min(list.length, Math.floor(at));
  return { list, done, t: at - done };
};

const kael = {
  body(image, share) {
    const { list, done } = lift(image, share);
    return compose(image, (x, y, s) => {
      const n = list.findIndex((p) => inside(p, x, y));
      if (n < done - 1) return null;
      if (n === done - 1) {
        // Zuletzt gesetzt: helle Schweißnaht rundum
        const p = list[n];
        if (share < 1 && (y === p.y || x === p.x || x === p.x + p.w - 1)) return rgba('#ffe45c');
        return null;
      }
      // Stahlskelett: Stützen, Riegel und Streben
      if (x % 16 < 2) return rgba('#8d97a8');
      if (y % 12 < 2) return rgba('#77808f');
      if ((x % 16) - 2 === Math.floor(((y % 12) * 14) / 12)) return rgba('#5a6274');
      if (s.edge(x, y)) return rgba('#a3adbb', 200);
      return rgba('#161a14', 110);
    });
  },
  back(ctx, { X, Y, W, H, share, image }) {
    // Stapel der Platten, die noch fehlen
    const { list, done } = lift(image, share);
    const n = Math.min(5, list.length - done);
    const x = X + W + 10;
    if (n) shadow(ctx, x + 9, Y + H + 4, 13, 4);
    for (let i = 0; i < n; i++) {
      const y = Y + H - i * 4;
      rect(ctx, LINE, x - 1, y - 4, 20, 6);
      rect(ctx, '#7f8d46', x, y - 3, 18, 4);
      rect(ctx, '#a9b96a', x, y - 3, 18, 1);
      rect(ctx, '#ff9a2e', x + 2, y - 1, 2, 1);
    }
  },
  front(ctx, { X, Y, W, H, share, frame, image }) {
    // Turmkran links: Gittermast, Ausleger, Laufkatze, Seil
    const mast = X - 12;
    const top = Y - 30;
    const foot = Y + H + 4;
    shadow(ctx, mast + 4, foot, 14, 4);
    rect(ctx, LINE, mast - 10, foot - 7, 21, 8);
    rect(ctx, '#5a6274', mast - 9, foot - 6, 19, 6);
    for (let x = mast - 9; x < mast + 9; x += 6) rect(ctx, '#ff9a2e', x, foot - 3, 3, 3);
    rect(ctx, LINE, mast - 5, top, 11, foot - 7 - top);
    rect(ctx, '#ffb84a', mast - 4, top + 1, 2, foot - 8 - top);
    rect(ctx, '#c97a1e', mast + 3, top + 1, 2, foot - 8 - top);
    for (let y = top + 2; y < foot - 14; y += 8) {
      line(ctx, '#ff9a2e', mast - 3, y, mast + 2, y + 7);
      line(ctx, '#c97a1e', mast + 2, y, mast - 3, y + 7);
    }
    const reach = mast + W + 14;
    rect(ctx, LINE, mast - 16, top - 4, reach - mast + 18, 7);
    rect(ctx, '#ffb84a', mast - 15, top - 3, reach - mast + 16, 2);
    rect(ctx, '#c97a1e', mast - 15, top + 1, reach - mast + 16, 1);
    for (let x = mast; x < reach; x += 7) line(ctx, '#ff9a2e', x, top - 1, x + 4, top + 1);
    rect(ctx, LINE, mast - 18, top - 2, 10, 11);
    rect(ctx, '#77808f', mast - 17, top - 1, 8, 9);
    rect(ctx, LINE, mast - 4, top - 14, 9, 10);
    rect(ctx, '#7f8d46', mast - 3, top - 13, 7, 8);
    rect(ctx, '#ff9a2e', mast - 1, top - 11, 4, 3);
    const { list, done, t } = lift(image, share);
    const next = list[done];
    const stack = { x: X + W + 19, y: Y + H - 22 };
    let hook = { x: X + W / 2, y: top + 12 };
    if (next && share < 1) {
      const goal = { x: X + next.x + next.w / 2, y: Y + next.y };
      // Anheben, herüberfahren, absenken
      const high = top + 12;
      if (t < 0.25) hook = { x: stack.x, y: lerp(stack.y, high, t / 0.25) };
      else if (t < 0.65) hook = { x: lerp(stack.x, goal.x, span(t, 0.25, 0.65)), y: high };
      else hook = { x: goal.x, y: lerp(high, goal.y, span(t, 0.65, 0.95)) };
      const sway = Math.sin(frame * 0.5) * (t < 0.65 ? 1.5 : 0);
      const px = hook.x - next.w / 2 + sway;
      line(ctx, LINE, hook.x, top + 2, hook.x + sway, hook.y - 5);
      line(ctx, '#a3adbb', hook.x, hook.y - 6, px + 1, hook.y);
      line(ctx, '#a3adbb', hook.x, hook.y - 6, px + next.w - 2, hook.y);
      rect(ctx, LINE, px - 1, hook.y - 1, next.w + 2, next.h + 2);
      ctx.drawImage(image, next.x, next.y, next.w, next.h, Math.round(px), Math.round(hook.y), next.w, next.h);
      if (t > 0.92) sparks(ctx, goal.x, goal.y + next.h, frame, 8, ['#ffffff', '#ffe45c'], 10, 12);
    } else line(ctx, LINE, hook.x, top + 2, hook.x, hook.y);
    rect(ctx, LINE, hook.x - 4, top - 1, 9, 6);
    rect(ctx, '#a3adbb', hook.x - 3, top, 7, 3);
  },
  crew(ctx, { X, Y, W, H, share, frame }) {
    const pose = share >= 1 ? 'idle' : (frame >> 2) % 2 ? 'build0' : 'build1';
    worker(ctx, 'kael', pose, X + 6, Y + H + 11, false);
    worker(ctx, 'kael', pose, X + W - 4, Y + H + 12, true);
    if (share < 1 && frame % 8 < 4) sparks(ctx, X + 16, Y + H + 2, frame, 2, ['#ffe45c', '#ffffff'], 5, 7);
  },
  finish(ctx, { X, Y, W, H }, t) {
    // Das Gebäude setzt sich: Staub unten an beiden Seiten.
    dust(ctx, X + 6, Y + H, t, '#9a927f', 14);
    dust(ctx, X + W - 6, Y + H, t, '#9a927f', 14);
  },
};

export const SITES = { aurora, ferron, vanta, kael };

/** Ausgehobenes Bett mit Eckpflöcken, damit die Baustelle im Boden sitzt. */
function bed(ctx, accent, { X, Y, W, H }) {
  // Aufgewühlte Erde, zum Rand hin ausgefranst.
  for (let y = 6; y < H - 1; y += 2) {
    for (let x = 0; x < W; x += 2) {
      const rim = Math.min(x, W - x, y - 6, H - y) / 10;
      if (hash(x, y, 7) > rim + 0.25) continue;
      ctx.globalAlpha = 0.25 + hash(y, x, 3) * 0.2;
      rect(ctx, '#000000', X + x, Y + y, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  for (let x = X + 2; x < X + W - 2; x += 5) {
    rect(ctx, '#6b5a48', x, Y + H - 2 + Math.round(hash(x, 1) * 2), 3, 2);
    rect(ctx, '#3d332b', x + 1, Y + 5 + Math.round(hash(x, 2) * 2), 3, 2);
  }
  for (const [x, y] of [[X, Y + 4], [X + W - 2, Y + 4], [X, Y + H - 2], [X + W - 2, Y + H - 2]]) {
    rect(ctx, LINE, x - 1, y - 6, 4, 8);
    rect(ctx, '#8d7a58', x, y - 5, 2, 6);
    rect(ctx, accent, x, y - 5, 2, 2);
  }
}

/**
 * Eine Baustelle. site: { faction, image (fertiges Bild, 32 Pixel je Kachel), X, Y, share 0 bis 1,
 * done (0 bis 1 nach dem Fertigwerden), frame, accent }.
 */
export function paintSite(ctx, site) {
  const kit = SITES[site.faction];
  const { image, X, Y, share, frame, done = 0 } = site;
  const at = { ...site, W: image.width, H: image.height };
  if (share < 1) bed(ctx, site.accent, at);
  if (done < 0.5) kit.back(ctx, at);
  shadow(ctx, X + at.W / 2 + 4, Y + at.H - 3, (at.W / 2) * Math.min(1, share * 2), 6, 0.35);
  ctx.drawImage(share < 1 ? kit.body(image, share, frame) : image, X, Y);
  // Gerät bleibt kurz stehen und wird dann abgeräumt.
  if (done < 0.5) kit.front(ctx, at);
  kit.crew(ctx, at);
  if (done > 0 && done < 1) kit.finish(ctx, at, done);
}
