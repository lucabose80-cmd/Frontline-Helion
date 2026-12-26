import { figureSprite } from '../figures/sprites.js';
import { worker } from './site.js';
import { canvasOf, clamp, dust, hash, lerp, LINE, line, oval, rect, shadow, span, sparks } from './kit.js';

// Räumen je Fraktion. Der Fels ist das Bild vom Boden selbst, in Brocken zerlegt; beim Wasser blendet der
// Boden selbst über den See. So klebt nichts auf der Karte.

/** Zerlegt ein Felsbild in Brocken: { image, x, y (Mitte im Bild) }, oberste zuerst. */
export function pieces(rock) {
  const { width: w, height: h } = rock;
  const data = rock.getContext('2d').getImageData(0, 0, w, h).data;
  const seeds = [[0.34, 0.3], [0.62, 0.28], [0.3, 0.55], [0.55, 0.5], [0.74, 0.55], [0.38, 0.78], [0.66, 0.76]].map(([x, y]) => [x * w, y * h]);
  const owner = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 100) continue;
      let best = 0;
      seeds.forEach(([sx, sy], n) => {
        const d = Math.hypot(x - sx, y - sy) + hash(x >> 2, y >> 2) * 3;
        if (d < Math.hypot(x - seeds[best][0], y - seeds[best][1]) + hash(x >> 2, y >> 2) * 3) best = n;
      });
      owner[y * w + x] = best;
    }
  }
  const parts = seeds.map(([sx, sy], n) => {
    const image = canvasOf(w, h);
    const ctx = image.getContext('2d');
    const out = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) if (owner[i] === n) out.data.set(data.subarray(i * 4, i * 4 + 4), i * 4);
    ctx.putImageData(out, 0, 0);
    return { image, x: sx, y: sy };
  });
  const cracks = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const a = owner[y * w + x];
      if (a >= 0 && ((owner[y * w + x + 1] >= 0 && owner[y * w + x + 1] !== a) || (owner[(y + 1) * w + x] >= 0 && owner[(y + 1) * w + x] !== a))) cracks.push([x, y]);
    }
  }
  return { parts, cracks };
}

const poseAt = (frame) => ((frame >> 2) % 2 ? 'build0' : 'build1');

/** Fels weg. X, Y: Ecke des Felsbilds (48 × 48), share 0 bis 1. */
const ROCK = {
  // Ein Schneidstrahl zieht die Risse, dann heben die Stücke ab und lösen sich in Licht auf.
  aurora(ctx, { X, Y, broken, share, frame }) {
    const { parts, cracks } = broken;
    const cut = span(share, 0.02, 0.35);
    parts.forEach((p, n) => {
      const t = span(share, 0.38 + n * 0.07, 0.56 + n * 0.07);
      if (t >= 1) return;
      const up = t * t * 30;
      ctx.globalAlpha = 1 - t * t;
      if (t > 0) shadow(ctx, X + p.x, Y + p.y + 8, 5, 2, 0.3 * (1 - t));
      ctx.globalAlpha = 1 - t * t;
      ctx.drawImage(p.image, X, Y - Math.round(up));
      ctx.globalAlpha = 1;
      if (t > 0) {
        rect(ctx, '#4fe3ff', X + p.x - 6, Y + p.y - up + 4, 12, 1);
        for (let i = 0; i < 6; i++) rect(ctx, i % 2 ? '#ffffff' : '#4fe3ff', X + p.x + (hash(n, i) - 0.5) * 14, Y + p.y - up - hash(i, n) * 14 * t, 2, 2);
      }
    });
    if (share < 0.38) {
      const lit = Math.floor(cracks.length * cut);
      for (const [x, y] of cracks.slice(0, lit)) rect(ctx, '#4fe3ff', X + x, Y + y);
      const tip = cracks[Math.min(cracks.length - 1, lit)];
      if (tip && cut < 1) {
        line(ctx, '#4fe3ff', X - 6, Y - 4, X + tip[0], Y + tip[1]);
        line(ctx, '#c8f7ff', X - 6, Y - 5, X + tip[0], Y + tip[1] - 1);
        sparks(ctx, X + tip[0], Y + tip[1], frame, 3, ['#ffffff', '#8ff0ff'], 7, 8);
      }
    }
    if (share < 1) {
      // Schneidprojektor auf Stativ
      line(ctx, LINE, X - 6, Y - 4, X - 11, Y + 38, 3);
      line(ctx, '#9fb4cc', X - 6, Y - 4, X - 11, Y + 38);
      line(ctx, '#9fb4cc', X - 6, Y - 4, X - 1, Y + 36);
      oval(ctx, LINE, X - 6, Y - 5, 5, 4);
      oval(ctx, '#eef6ff', X - 6, Y - 5, 3, 2);
      rect(ctx, '#4fe3ff', X - 3, Y - 5, 3, 2);
    }
    worker(ctx, 'aurora', share < 1 ? poseAt(frame) : 'idle', X + 52, Y + 44, true);
  },
  // Drohnen fräsen und tragen Brocken für Brocken davon.
  ferron(ctx, { X, Y, broken, share, frame }) {
    const { parts } = broken;
    const gone = parts.map((_, n) => span(share, 0.14 + n * 0.11, 0.34 + n * 0.11));
    parts.forEach((p, n) => {
      if (gone[n] > 0) return;
      const shake = share < 0.9 && Math.floor(share * parts.length * 2) % 7 === n ? (frame % 2) - 0.5 : 0;
      ctx.drawImage(p.image, Math.round(X + shake * 2), Y);
    });
    parts.forEach((p, n) => {
      const t = gone[n];
      if (t <= 0 || t >= 1) return;
      const at = { x: X + p.x + t * t * 48, y: Y + p.y - Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * 20 - t * 10 };
      shadow(ctx, at.x, Y + p.y + 8, 5, 2, 0.3);
      ctx.globalAlpha = 1 - span(t, 0.75, 1);
      line(ctx, '#4d5566', at.x, at.y - 9, at.x, at.y - 3);
      ctx.drawImage(p.image, Math.round(at.x - p.x), Math.round(at.y - p.y));
      ctx.drawImage(figureSprite('ferron', 'walk' + ((frame >> 1) % 4), false, 'builder'), Math.round(at.x) - 14, Math.round(at.y) - 28);
      ctx.globalAlpha = 1;
    });
    if (share < 0.9) {
      const next = parts[Math.min(parts.length - 1, gone.filter((t) => t > 0).length)];
      const bob = frame % 4 < 2 ? 0 : 2;
      shadow(ctx, X + 4, Y + 42, 6, 2, 0.3);
      ctx.drawImage(figureSprite('ferron', bob ? 'build1' : 'build0', false, 'builder'), Math.round(X + next.x) - 24, Math.round(Y + next.y) - 22 + bob);
      sparks(ctx, X + next.x - 2, Y + next.y + 1, frame, 5, ['#ffe45c', '#ff7a3c', '#ffffff'], 8, 10);
      dust(ctx, X + next.x, Y + next.y + 4, (frame % 10) / 10, '#7d879f', 6);
    }
  },
  // Schattenranken ziehen die Stücke in eine dunkle Lache.
  vanta(ctx, { X, Y, broken, share, frame }) {
    const { parts } = broken;
    const pool = Math.min(span(share, 0, 0.15), 1 - span(share, 0.86, 1));
    const [cx, cy] = [X + 24, Y + 36];
    ctx.globalAlpha = 0.9;
    oval(ctx, '#3a2a63', cx, cy, 23 * pool, 9 * pool);
    oval(ctx, '#0b0814', cx, cy, 20 * pool, 7 * pool);
    ctx.globalAlpha = 1;
    // Von vorn nach hinten sinken, die hinteren zuletzt zeichnen wir zuerst.
    const order = [...parts.keys()];
    order.forEach((n) => {
      const p = parts[n];
      const t = span(share, 0.18 + (6 - n) * 0.085, 0.42 + (6 - n) * 0.085);
      if (t >= 1) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(X - 8, Y - 8, 64, cy - Y + 12);
      ctx.clip();
      const down = t * (cy - (Y + p.y) + 16);
      ctx.drawImage(p.image, Math.round(X + (24 - p.x) * t * 0.5), Math.round(Y + down));
      ctx.restore();
      if (t > 0) {
        // Ranke, die nach dem Stück greift
        for (let i = 0; i <= 14; i++) {
          const s = i / 14;
          const x = lerp(cx + (p.x - 24) * 1.2, X + p.x + (24 - p.x) * t * 0.5, s) + Math.sin(s * 6 + frame * 0.6 + n) * 3;
          const y = lerp(cy, Y + p.y + down, s);
          if (y < cy + 3) rect(ctx, i % 4 ? '#6a4fb0' : '#e9dcff', x, y, i < 7 ? 3 : 2, 2);
        }
      }
    });
    for (let i = 0; i < 8; i++) {
      const rise = ((frame + i * 6) % 18) / 18;
      ctx.globalAlpha = 0.6 * (1 - rise) * pool;
      oval(ctx, i % 2 ? '#2a1d47' : '#6a4fb0', cx + (hash(i, 8) - 0.5) * 36, cy - rise * 18, 3, 3);
    }
    ctx.globalAlpha = 1;
    worker(ctx, 'vanta', share < 0.9 ? poseAt(frame) : 'idle', X - 6, Y + 44, false);
  },
  // Sprengladung, dann schiebt eine kleine Raupe den Schutt weg.
  kael(ctx, { X, Y, broken, share, frame }) {
    const { parts, cracks } = broken;
    const blast = span(share, 0.4, 0.55);
    const push = span(share, 0.62, 0.95);
    const blade = lerp(X - 14, X + 52, push);
    if (share < 0.4) {
      ctx.drawImage(parts[0].image, X, Y);
      parts.slice(1).forEach((p) => ctx.drawImage(p.image, X, Y));
      for (const [x, y] of cracks.slice(0, Math.floor(cracks.length * span(share, 0.05, 0.3)))) rect(ctx, '#161a14', X + x, Y + y);
      if (share > 0.26) {
        rect(ctx, LINE, X + 19, Y + 25, 11, 8);
        rect(ctx, '#7f8d46', X + 20, Y + 26, 9, 6);
        rect(ctx, frame % 4 < 2 ? '#ff4040' : '#5a1616', X + 23, Y + 27, 3, 3);
      }
      worker(ctx, 'kael', poseAt(frame), X + 48, Y + 42, true);
    } else {
      parts.forEach((p, n) => {
        const dx = (p.x - 24) * blast * 1.1;
        const dy = (p.y - 30) * blast * 0.4 - Math.sin(blast * Math.PI) * (10 + hash(n, 2) * 10) + blast * (36 - p.y) * 0.7;
        // Die Raupe nimmt mit, was vor ihrem Schild liegt.
        const x = Math.max(X + p.x + dx, blade + 6 + hash(n, 3) * 8);
        const scale = lerp(1, 0.6, blast);
        ctx.globalAlpha = 1 - span(share, 0.9, 1);
        ctx.drawImage(p.image, Math.round(x - p.x * scale), Math.round(Y + p.y + dy - p.y * scale), 48 * scale, 48 * scale);
        ctx.globalAlpha = 1;
      });
      if (share < 0.55) {
        oval(ctx, '#ff9a2e', X + 24, Y + 28, 14 * (1 - blast), 10 * (1 - blast));
        oval(ctx, '#fff6b0', X + 24, Y + 28, 8 * (1 - blast), 6 * (1 - blast));
        sparks(ctx, X + 24, Y + 28, frame, 6, ['#ffe45c', '#ff9a2e'], 14, 22);
      }
      dust(ctx, X + 24, Y + 36, span(share, 0.43, 0.75), '#9a927f', 22);
      worker(ctx, 'kael', 'idle', X + 52, Y + 46, true);
    }
    if (share > 0.56 && share < 0.99) {
      const x = Math.round(blade);
      const y = Y + 38;
      ctx.globalAlpha = Math.min(span(share, 0.56, 0.63), 1 - span(share, 0.94, 0.99));
      shadow(ctx, x - 9, y + 2, 16, 4);
      rect(ctx, LINE, x - 26, y - 6, 24, 9);
      for (let i = 0; i < 6; i++) rect(ctx, (i + Math.floor(push * 30)) % 2 ? '#3a3f33' : '#5a6150', x - 25 + i * 4, y - 3, 3, 5);
      rect(ctx, LINE, x - 24, y - 16, 20, 11);
      rect(ctx, '#7f8d46', x - 23, y - 15, 18, 9);
      rect(ctx, '#a9b96a', x - 23, y - 15, 18, 2);
      rect(ctx, LINE, x - 21, y - 24, 11, 9);
      rect(ctx, '#ff9a2e', x - 20, y - 23, 9, 3);
      rect(ctx, '#2d332c', x - 20, y - 20, 9, 5);
      rect(ctx, LINE, x - 2, y - 13, 6, 16);
      rect(ctx, '#ffb84a', x - 1, y - 12, 4, 14);
      rect(ctx, '#c97a1e', x - 1, y - 4, 4, 2);
      ctx.globalAlpha = 1;
      dust(ctx, x + 4, y, (frame % 8) / 8, '#9a927f', 6);
    }
  },
};

/** Wann ein Pixel (x, y, in der Kachel samt Ufer, 0 bis 1) zu Land wird, und die Farbe der Kante. */
const FRONT = {
  // Kristallplatten, vom Ufer zur Mitte gelegt
  aurora: {
    at: (x, y) => {
      const [a, b] = [Math.floor(x * 6), Math.floor(y * 6)];
      return 1 - Math.max(Math.abs(a - 2.5), Math.abs(b - 2.5)) / 3 + hash(a, b) * 0.22;
    },
    edge: '#8ff0ff',
  },
  // Schlacke-Klumpen wachsen dort, wo eine Drohne abgeworfen hat.
  ferron: {
    at: (x, y) => Math.min(...DROPS.map(([dx, dy], n) => n * 0.13 + Math.hypot(x - dx, y - dy) * 1.5)) + hash(Math.floor(x * 20), Math.floor(y * 20)) * 0.08,
    edge: '#c96a2a',
  },
  // Spirale aus Nebel
  vanta: {
    at: (x, y) => Math.hypot(x - 0.5, y - 0.5) * 1.1 + (((Math.atan2(y - 0.5, x - 0.5) / (Math.PI * 2) + 1) % 1) * 0.35),
    edge: '#8d5fd6',
  },
  // Schutt wird von links hineingeschoben.
  kael: { at: (x, y) => x * 0.85 + hash(Math.floor(x * 14), Math.floor(y * 14)) * 0.18, edge: '#8a7f68' },
};
const DROPS = [[0.3, 0.3], [0.72, 0.62], [0.35, 0.72], [0.68, 0.28], [0.5, 0.5]];

/** Wasser zuschütten. wet, dry: dasselbe Bodenstück mit und ohne See; X, Y: Ecke der Kachel (32 × 32). */
export function paintFill(ctx, faction, { wet, dry, X, Y, share, frame }) {
  const { at, edge } = FRONT[faction];
  const work = span(share, 0.08, 0.92);
  // Nur die Kachel und ihr Saum, dort unterscheiden sich die beiden Bilder.
  const x0 = X - 16;
  const y0 = Y - 16;
  const mask = canvasOf(64, 64);
  const m = mask.getContext('2d');
  m.drawImage(dry, x0, y0, 64, 64, 0, 0, 64, 64);
  const img = m.getImageData(0, 0, 64, 64);
  const lake = canvasOf(64, 64);
  lake.getContext('2d').drawImage(wet, x0, y0, 64, 64, 0, 0, 64, 64);
  const before = lake.getContext('2d').getImageData(0, 0, 64, 64).data;
  const limit = work * 1.45 - 0.05;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const t = at(clamp((x - 10) / 44), clamp((y - 10) / 44));
      const i = (y * 64 + x) * 4;
      // Nur wo wirklich See ist oder sein Ufer: außen herum ändert sich nichts.
      if (share >= 1 || [0, 1, 2].every((k) => img.data[i + k] === before[i + k])) continue;
      if (t > limit) img.data[i + 3] = 0;
      else if (t > limit - 0.07 && work > 0 && work < 1) img.data.set([1, 3, 5].map((k) => parseInt(edge.slice(k, k + 2), 16)).concat(255), i);
    }
  }
  m.putImageData(img, 0, 0);
  ctx.drawImage(wet, 0, 0);
  ctx.drawImage(mask, x0, y0);
  const busy = share < 0.95;
  if (faction === 'aurora') {
    for (const [px, py] of [[X - 14, Y - 8], [X + 46, Y + 24]]) {
      shadow(ctx, px, py + 20, 6, 2);
      line(ctx, LINE, px, py, px, py + 19, 4);
      line(ctx, '#b7c9de', px, py, px, py + 19, 2);
      oval(ctx, LINE, px, py - 2, 4, 4);
      oval(ctx, '#4fe3ff', px, py - 2, 2, 2);
      if (busy) {
        const x = X + 4 + hash(Math.floor(frame / 3), px) * 24;
        const y = Y + 4 + hash(px, Math.floor(frame / 3)) * 24;
        line(ctx, '#4fe3ff', px, py - 2, x, y);
        sparks(ctx, x, y, frame, px & 7, ['#ffffff', '#8ff0ff'], 5, 6);
      }
    }
    worker(ctx, 'aurora', busy ? poseAt(frame) : 'idle', X - 14, Y + 42, false);
  }
  if (faction === 'ferron') {
    DROPS.forEach(([dx, dy], n) => {
      const hit = 0.08 + ((n * 0.13 + 0.02) / 1.45) * 0.84;
      const t = span(share, hit - 0.14, hit);
      const off = span(share, hit, hit + 0.16);
      if (t <= 0 || off >= 1) return;
      const goal = { x: X - 6 + dx * 44, y: Y - 6 + dy * 44 };
      const drone = { x: goal.x + (1 - t) * 34 + off * 34, y: goal.y - 24 - off * 8 };
      shadow(ctx, drone.x, goal.y, 5, 2, 0.3);
      ctx.drawImage(figureSprite('ferron', 'walk' + ((frame >> 1) % 4), off === 0, 'builder'), Math.round(drone.x) - 14, Math.round(drone.y) - 20);
      const fall = span(t, 0.65, 1);
      if (t < 1) {
        const y = lerp(drone.y + 4, goal.y, fall * fall);
        oval(ctx, LINE, drone.x, y, 6, 5);
        oval(ctx, '#6f5c42', drone.x, y, 4, 3);
        rect(ctx, '#d0b890', drone.x - 2, y - 2, 3, 1);
      } else sparks(ctx, goal.x, goal.y, frame, n, ['#cfefff', '#5fb8e8', '#ff7a3c'], 9, 13);
    });
  }
  if (faction === 'vanta') {
    if (busy) {
      for (let i = 0; i < 22; i++) {
        const turn = (i / 22) * Math.PI * 4 + frame * 0.22;
        const far = 5 + (i / 22) * 22;
        ctx.globalAlpha = 0.5;
        oval(ctx, i % 3 ? '#1c1430' : '#4f3a80', X + 16 + Math.cos(turn) * far, Y + 16 + Math.sin(turn) * far * 0.75, 5, 4);
        ctx.globalAlpha = 1;
        if (i % 5 === 0) rect(ctx, '#e9dcff', X + 16 + Math.cos(turn) * far, Y + 16 + Math.sin(turn) * far * 0.75, 2, 2);
      }
    }
    worker(ctx, 'vanta', busy ? poseAt(frame) : 'idle', X - 10, Y + 42, false);
    worker(ctx, 'vanta', busy ? poseAt(frame + 4) : 'idle', X + 42, Y - 2, true);
  }
  if (faction === 'kael') {
    const x = Math.round(lerp(X - 14, X + 22, work));
    if (busy) {
      // Kipper mit Schutt, fährt mit der Kante mit
      const y = Y + 24;
      shadow(ctx, x - 12, y + 2, 18, 5);
      for (const wx of [x - 25, x - 14, x - 4]) {
        oval(ctx, LINE, wx, y - 2, 4, 4);
        oval(ctx, '#5a6150', wx, y - 2, 2, 2);
      }
      rect(ctx, LINE, x - 29, y - 14, 14, 11);
      rect(ctx, '#7f8d46', x - 28, y - 13, 12, 9);
      rect(ctx, '#ff9a2e', x - 27, y - 12, 6, 3);
      for (let i = 0; i < 12; i++) {
        rect(ctx, LINE, x - 15 + i, y - 8 - i, 2, 7);
        rect(ctx, i % 4 ? '#c97a1e' : '#ffb84a', x - 15 + i, y - 7 - i, 1, 5);
      }
      for (let i = 0; i < 9; i++) {
        const fall = ((frame * 2 + i * 5) % 18) / 18;
        const px = x - 2 + fall * 8 + hash(i, 1) * 5;
        const py = y - 20 + fall * fall * 24;
        rect(ctx, LINE, px - 1, py - 1, 5, 4);
        rect(ctx, i % 2 ? '#8a7f68' : '#6b6252', px, py, 3, 2);
      }
      dust(ctx, x + 8, y + 2, (frame % 9) / 9, '#9a927f', 8);
    }
    worker(ctx, 'kael', busy ? poseAt(frame) : 'idle', X + 34, Y + 46, true);
  }
}

export function paintRock(ctx, faction, job) {
  ROCK[faction](ctx, job);
}
