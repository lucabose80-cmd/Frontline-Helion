import { BUILDINGS } from './buildings.js';
import { flood } from './paths.js';
import { deltaY, TERRAIN_TYPES, wrapY } from './ring.js';
import { roadTiles } from './roads.js';
import { homePlot } from './sight.js';

// Wo alle laufen können, die nicht fliegen: um Wasser herum. Auf dem eigenen Baufeld gilt dessen Boden, sonst der
// der Welt. Wo eine eigene Straße über Wasser führt, ist es wie Land.

const WATER = TERRAIN_TYPES.indexOf('water');
const STEPS = [[0, -1], [-1, 0], [1, 0], [0, 1]];

const maps = new WeakMap();

/** Karte der Wasserkacheln { wet, shore } (je Weltkachel 1 oder 0, shore: Land dicht am Wasser). Ohne state nur die Welt. */
export function wetness(state, world) {
  const own = state?.base.tiles ?? world;
  const known = maps.get(own);
  // Außenposten haben eigenen Boden: Dort kann Wasser zugeschüttet sein.
  const posts = state?.outposts ?? [];
  if (known?.world === world && known.roads === state?.roads && known.posts.length === posts.length && posts.every((o, n) => known.posts[n] === o.tiles)) {
    return known;
  }
  const wet = world.terrain.map((t) => (t === WATER ? 1 : 0));
  if (state) {
    const { w, tiles } = state.base;
    const plot = homePlot(state, world);
    tiles.forEach(({ t }, i) => {
      wet[wrapY(world, plot.y + Math.floor(i / w)) * world.w + plot.x + (i % w)] = t === 'water' ? 1 : 0;
    });
    for (const o of posts) {
      o.tiles?.forEach(({ t }, i) => {
        wet[wrapY(world, o.y + Math.floor(i / o.w)) * world.w + o.x + (i % o.w)] = t === 'water' ? 1 : 0;
      });
    }
    for (const i of roadTiles(world, state.roads ?? {})) wet[i] = 0;
  }
  const shore = new Uint8Array(wet.length);
  wet.forEach((here, i) => {
    if (!here) return;
    const x = i % world.w;
    const y = (i - x) / world.w;
    for (const [dx, dy] of STEPS) if (x + dx >= 0 && x + dx < world.w) shore[wrapY(world, y + dy) * world.w + x + dx] = 1;
  });
  const found = { world, roads: state?.roads, posts: posts.map((o) => o.tiles), wet, shore };
  maps.set(own, found);
  return found;
}

/**
 * Wege zu den Startkacheln, für alle, die nicht schwimmen: um Wasser herum und möglichst nicht dicht daran.
 * Gibt eine Funktion zurück: Weltkachel → Kacheln von dort bis zum Ziel. Geht es nur durchs Wasser, dann eben so.
 */
export function dryWays(world, starts, { wet, shore }, blocked = () => false) {
  const all = [...starts];
  const dry = all.filter((i) => !wet[i]);
  const goals = new Set(dry.length ? dry : all);
  const { previous } = flood(world, goals, (i) => 2 * shore[i], { blocked: (i) => wet[i] || blocked(i) });
  let any = null;
  return (from) => {
    let before = previous;
    if (before[from] < 0 && !goals.has(from)) before = (any ??= flood(world, all, null, { blocked })).previous;
    const tiles = [from];
    while (before[tiles.at(-1)] >= 0) tiles.push(before[tiles.at(-1)]);
    return tiles;
  };
}

/**
 * Kürzester Weg auf dem Baufeld von der Weltkachel from (am Rand) bis neben das Gebäude: Weltkacheln ohne from,
 * um Wasser und andere Gebäude herum. null, wenn es keinen gibt.
 */
export function wayInside(state, world, from, building) {
  const { base } = state;
  const plot = homePlot(state, world);
  const { w, h } = base;
  const [fx, fy] = [(from % world.w) - plot.x, deltaY(world, plot.y, Math.floor(from / world.w))];
  if (fx < 0 || fx >= w || fy < 0 || fy >= h) return null;
  const closed = new Uint8Array(w * h);
  base.tiles.forEach(({ t }, i) => {
    if (t === 'water') closed[i] = 1;
  });
  for (const b of base.buildings) {
    const size = BUILDINGS[b.type];
    for (let y = b.y; y < b.y + size.h; y++) for (let x = b.x; x < b.x + size.w; x++) closed[y * w + x] = 1;
  }
  const size = BUILDINGS[building.type];
  const beside = (x, y) => {
    const dx = Math.max(building.x - x, x - building.x - size.w + 1, 0);
    const dy = Math.max(building.y - y, y - building.y - size.h + 1, 0);
    return dx + dy <= 1;
  };
  const before = new Map([[fy * w + fx, -1]]);
  const queue = [fy * w + fx];
  for (const i of queue) {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (beside(x, y)) {
      const out = [];
      for (let j = i; before.get(j) >= 0; j = before.get(j)) out.unshift(wrapY(world, plot.y + Math.floor(j / w)) * world.w + plot.x + (j % w));
      return out;
    }
    for (const [dx, dy] of STEPS) {
      const [nx, ny] = [x + dx, y + dy];
      const j = ny * w + nx;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h || closed[j] || before.has(j)) continue;
      before.set(j, i);
      queue.push(j);
    }
  }
  return null;
}
