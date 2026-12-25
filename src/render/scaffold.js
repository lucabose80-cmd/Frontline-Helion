import { BUILDINGS, jobSeconds } from '../game/buildings.js';
import { outpostsOf } from '../game/places.js';
import { homePlot } from '../game/sight.js';
import { box, drone, pool, ray, star } from './effects/strokes.js';

// Baustellen je Fraktion: Aurora baut mit Lichtprojektoren, Ferron lässt Drohnen schweißen, bei Vanta wächst
// das Gebäude aus dunklem Nebel, Kael stellt ein Stahlgerüst mit Kran auf. Das Gerüst liegt auf der Karte,
// alles Bewegte auf der Ebene darüber (constructionMovers).

const LINE = '#0a0e17';
const NEAR = 12; // Kachelgröße, ab der Gebäude nah gezeichnet werden (wie in drawWorld)

/** Fertiger Anteil eines Auftrags, 0 bis 1. KI-Basen bringen ihre eigene Dauer mit. */
export function buildShare(building, now) {
  if (building.buildEnd === null) return 1;
  const total = building.buildMs ?? jobSeconds(building) * 1000;
  return Math.min(1, Math.max(0, 1 - (building.buildEnd - now) / total));
}

/** rect(color, x, y, w, h) in Grafik-Pixeln ab der linken oberen Ecke der Baustelle. */
const FRAME = {
  aurora(rect, W, H) {
    for (const x of [0, W - 4]) {
      for (const y of H > 16 ? [-3, H - 9] : [-3]) {
        rect(LINE, x - 1, y - 1, 6, 11);
        rect('#eef6ff', x, y + 3, 2, 6);
        rect('#9fb4cc', x + 2, y + 3, 2, 6);
        rect('#4fe3ff', x, y, 4, 3);
        rect('#ffffff', x + 1, y, 1, 2);
      }
    }
  },
  ferron(rect, W, H) {
    for (const x of [0, W - 3]) {
      rect(LINE, x - 1, -5, 5, H + 5);
      rect('#8595ad', x, -4, 3, H + 3);
      rect('#dbe4f0', x, -4, 1, H + 3);
      for (let y = 2; y < H - 2; y += 6) rect('#55637d', x, y, 3, 1);
      rect('#ff4040', x, -4, 3, 2);
    }
    rect(LINE, 0, -2, W, 3);
    rect('#8595ad', 0, -1, W, 1);
  },
  vanta(rect, W, H) {
    for (let x = 0; x < W; x += 5) {
      const high = 4 + ((x * 7) % 5);
      for (let y = 0; y < high; y++) {
        const w = Math.max(1, Math.round(4 * (1 - y / high)));
        rect(LINE, x, H - y - 1, w + 1, 1);
        rect(y > high - 3 ? '#b18cff' : '#4f427a', x, H - y - 1, w, 1);
      }
    }
  },
  kael(rect, W, H) {
    const steps = Math.max(1, Math.round(W / 16));
    for (let i = 0; i <= steps; i++) {
      const x = Math.min(W - 3, Math.round((i * W) / steps));
      rect(LINE, x - 1, -3, 4, H + 3);
      rect('#77808f', x, -2, 2, H + 1);
      rect('#a3adbb', x, -2, 1, H + 1);
    }
    for (let y = 1; y < H - 3; y += 10) {
      rect(LINE, -1, y - 1, W + 2, 4);
      for (let x = -1; x < W + 1; x += 6) rect((x / 6) & 1 ? '#8a6a3a' : '#a07c48', x, y, 5, 2);
    }
    for (let x = 0; x < W; x += 2) rect((x >> 1) % 2 ? '#26220f' : '#ff9a2e', x, H - 2, 2, 2);
  },
};

/** Das Gerüst um eine Baustelle auf ihren Kacheln, s: Kachelgröße. */
export function drawScaffold(ctx, look, { x, y, w, h }, s) {
  const u = s / 16;
  FRAME[look]((color, px, py, pw, ph) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * s + px * u, y * s + py * u, pw * u, ph * u);
  }, w * 16, h * 16);
}

/** Was sich an der Kante bewegt, bis zu der schon gebaut ist. site: { left, right, top, edge } am Bildschirm. */
const WORK = {
  // Zwei Strahlen aus den Projektoren zeichnen die nächste Schicht.
  aurora(ctx, { left, right, top, edge }, u, frame) {
    const swing = Math.abs(((frame * 2) % 40) - 20) / 20;
    const p = { x: left + (right - left) * swing, y: edge };
    for (const x of [left + 2 * u, right - 2 * u]) ray(ctx, '#4fe3ff', { x, y: top - 2 * u }, p, u);
    box(ctx, '#4fe3ff', (left + right) / 2, edge, right - left, u);
    box(ctx, '#ffffff', p.x, edge, 8 * u, u);
    star(ctx, p, (3 + (frame % 3)) * u, u, ['#4fe3ff', '#ffffff']);
  },
  ferron(ctx, { left, right, top, edge }, u, frame) {
    const count = right - left > 40 * u ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const span = (right - left) / count;
      const p = { x: left + span * (i + 0.5) + Math.sin(frame * 0.12 + i * 2) * span * 0.35, y: Math.max(top - 6 * u, edge - 12 * u) + Math.sin(frame * 0.3 + i) * 2 * u };
      if ((frame + i * 5) % 9 < 5) {
        ray(ctx, '#ff4040', p, { x: p.x, y: edge }, u);
        star(ctx, { x: p.x, y: edge }, (2 + (frame % 2) * 2) * u, u, ['#ff8a5a', '#ffffff']);
        box(ctx, '#ffd0a0', p.x + ((frame * 3) % 7 - 3) * u, edge + (frame % 4) * u, u);
      }
      drone(ctx, p.x, p.y, u, frame + i);
    }
  },
  vanta(ctx, { left, right, edge }, u, frame) {
    for (let i = 0; i < Math.round((right - left) / (5 * u)); i++) {
      const x = left + (i * 5 + 2 + Math.sin(frame * 0.1 + i) * 2) * u;
      const rise = ((frame + i * 7) % 20) / 20;
      const r = (4.5 - rise * 3) * u;
      pool(ctx, i % 3 ? '#1b1230' : '#3d2f63', { x, y: edge - rise * 9 * u }, r, r * 0.8, u);
      if ((frame + i * 5) % 11 < 2) box(ctx, '#b18cff', x, edge - rise * 9 * u, 1.5 * u);
    }
  },
  // Der Kran schwenkt und senkt ein Bauteil ab, unten sprühen Schweißfunken.
  kael(ctx, { left, right, top, edge }, u, frame) {
    const t = (frame % 80) / 80;
    const swing = t < 0.5 ? t * 2 : 2 - t * 2;
    const mast = left - u;
    const head = top - 14 * u;
    box(ctx, LINE, mast, (head + edge) / 2, 5 * u, edge - head);
    box(ctx, '#ff9a2e', mast, (head + edge) / 2, 3 * u, edge - head);
    const reach = right - left;
    box(ctx, LINE, mast + reach / 2, head, reach + 6 * u, 4 * u);
    box(ctx, '#ffb84a', mast + reach / 2, head, reach + 5 * u, 2 * u);
    const hook = mast + reach * (0.25 + swing * 0.7);
    const low = head + (edge - head) * (0.4 + 0.45 * Math.sin(t * Math.PI));
    box(ctx, '#a3adbb', hook, (head + low) / 2, u, low - head);
    box(ctx, LINE, hook, low, 8 * u, 5 * u);
    box(ctx, '#77808f', hook, low, 6 * u, 3 * u);
    if (frame % 10 < 6) star(ctx, { x: left + reach * ((Math.floor(frame / 10) * 0.37) % 1), y: edge }, (2 + (frame % 3)) * u, u, ['#ffe45c', '#ffffff']);
  },
};

/** Eine Baustelle von w × h Kacheln mit Mitte (x, y), share: schon fertig. */
const workMover = (faction, { x, y, w, h, share, seed }) => ({
  x,
  y,
  paint(ctx, at, { tile }, frame) {
    const [left, top] = [at.x - (w * tile) / 2, at.y - (h * tile) / 2];
    const bottom = top + h * tile;
    WORK[faction](ctx, { left, right: left + w * tile, top, edge: bottom - h * tile * share }, tile / 16, frame + seed * 7);
  },
});

/** Stationen und Straßentürme im Bau, sobald der Trupp angekommen ist. */
const outsideWorks = ({ state, now, faction }) =>
  state.works.flatMap((work) => {
    const begin = work.start + (work.march ?? 0) * 1000;
    if ((work.kind !== 'station' && work.kind !== 'tower') || now < begin) return [];
    const share = Math.min(1, (now - begin) / Math.max(1, work.buildEnd - begin));
    if (work.kind === 'tower') return [workMover(faction, { x: work.x, y: work.y, w: 1.2, h: 1.2, share, seed: 1 })];
    const station = state.stations.find((s) => s.id === work.station);
    return station ? [workMover(faction, { x: station.x + 1.5, y: station.y + 1.5, w: 2.6, h: 2.4, share, seed: station.id })] : [];
  });

/** Arbeit an allen Baustellen der Basis und draußen. */
export function constructionMovers(scene) {
  const { state, world, camera, now, faction, replay } = scene;
  if (camera.tile < NEAR || replay) return [];
  const inside = [{ ...state.base, ...homePlot(state, world) }, ...outpostsOf(state)].flatMap((place) =>
    place.buildings.filter((b) => b.buildEnd !== null).map((b) => {
      const { w, h } = BUILDINGS[b.type];
      return workMover(faction, { x: place.x + b.x + w / 2, y: place.y + b.y + h / 2, w, h, share: buildShare(b, now), seed: b.id });
    }),
  );
  // Wo geräumt wird, arbeitet jede Fraktion wie auf ihren Baustellen: Lichtstrahlen, Drohnen, Nebel, Kran.
  const places = new Map([[0, { ...state.base, ...homePlot(state, world) }], ...outpostsOf(state).map((o) => [o.id, o])]);
  const cleared = (state.clearing ?? []).flatMap((job) => {
    const place = places.get(job.place);
    const begin = job.start + job.march * 1000;
    if (now < begin) return [];
    const share = Math.min(1, (now - begin) / Math.max(1, job.buildEnd - begin));
    return job.tiles.slice(0, job.together ? undefined : 1).map(({ i }) =>
      workMover(faction, { x: place.x + (i % place.w) + 0.5, y: place.y + Math.floor(i / place.w) + 0.5, w: 1, h: 1, share, seed: i }),
    );
  });
  return [...inside, ...cleared, ...outsideWorks(scene)];
}
