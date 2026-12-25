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
  // Nach dem Gelände, nicht nach dem Objekt: Die Oberfläche reicht Kopien der Welt herum, und jedes Neurechnen kostet.
  if (known?.terrain === world.terrain && known.roads === state?.roads && known.posts.length === posts.length && posts.every((o, n) => known.posts[n] === o.tiles)) {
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
  const found = { terrain: world.terrain, roads: state?.roads, posts: posts.map((o) => o.tiles), wet, shore };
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

const AROUND = 4; // so weit ums Baufeld herum darf der Weg hinein ausholen

/** Weltkacheln am und ums Baufeld, von denen aus man trockenen Fußes zu einem der Gebäude kommt. */
export function openGround(state, world, buildings) {
  const { base } = state;
  const plot = homePlot(state, world);
  const { wet } = wetness(state, world);
  const tile = (x, y) => wrapY(world, plot.y + y) * world.w + plot.x + x;
  const inside = (x, y) => x >= -AROUND && x < base.w + AROUND && y >= -AROUND && y < base.h + AROUND && plot.x + x >= 0 && plot.x + x < world.w;
  const taken = new Set();
  for (const b of base.buildings) {
    const size = BUILDINGS[b.type];
    for (let y = b.y; y < b.y + size.h; y++) for (let x = b.x; x < b.x + size.w; x++) taken.add(tile(x, y));
  }
  const open = new Set();
  const queue = [];
  const add = (x, y) => {
    if (!inside(x, y)) return;
    const i = tile(x, y);
    if (wet[i] || taken.has(i) || open.has(i)) return;
    open.add(i);
    queue.push([x, y]);
  };
  for (const b of buildings) {
    const size = BUILDINGS[b.type];
    for (let x = b.x; x < b.x + size.w; x++) [b.y - 1, b.y + size.h].forEach((y) => add(x, y));
    for (let y = b.y; y < b.y + size.h; y++) [b.x - 1, b.x + size.w].forEach((x) => add(x, y));
  }
  for (const [x, y] of queue) for (const [dx, dy] of STEPS) add(x + dx, y + dy);
  return open;
}

/**
 * Kürzester Weg von der Weltkachel from (am Rand) bis neben das Gebäude: Weltkacheln ohne from, um Wasser und
 * andere Gebäude herum. Liegt Wasser quer, führt er auch ein Stück außen um das Baufeld. null, wenn es keinen gibt.
 */
export function wayInside(state, world, from, building) {
  const { base } = state;
  const plot = homePlot(state, world);
  const { w, h } = base;
  const [fx, fy] = [(from % world.w) - plot.x, deltaY(world, plot.y, Math.floor(from / world.w))];
  if (fx < 0 || fx >= w || fy < 0 || fy >= h) return null;
  const { wet } = wetness(state, world);
  const tile = (x, y) => wrapY(world, plot.y + y) * world.w + plot.x + x;
  const wide = w + 2 * AROUND;
  const key = (x, y) => (y + AROUND) * wide + x + AROUND;
  const taken = new Set();
  for (const b of base.buildings) {
    const size = BUILDINGS[b.type];
    for (let y = b.y; y < b.y + size.h; y++) for (let x = b.x; x < b.x + size.w; x++) taken.add(key(x, y));
  }
  const size = BUILDINGS[building.type];
  const beside = (x, y) => {
    const dx = Math.max(building.x - x, x - building.x - size.w + 1, 0);
    const dy = Math.max(building.y - y, y - building.y - size.h + 1, 0);
    return dx + dy <= 1;
  };
  const before = new Map([[key(fx, fy), null]]);
  const queue = [[fx, fy]];
  for (const [x, y] of queue) {
    if (beside(x, y)) {
      const out = [];
      for (let at = [x, y]; before.get(key(...at)); at = before.get(key(...at))) out.unshift(tile(...at));
      return out;
    }
    for (const [dx, dy] of STEPS) {
      const [nx, ny] = [x + dx, y + dy];
      if (nx < -AROUND || nx >= w + AROUND || ny < -AROUND || ny >= h + AROUND) continue;
      if (plot.x + nx < 0 || plot.x + nx >= world.w) continue;
      const next = key(nx, ny);
      if (wet[tile(nx, ny)] || taken.has(next) || before.has(next)) continue;
      before.set(next, [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

const NEAR = 12; // Kacheln rund um Start und Ziel, in denen nearWay sucht

/**
 * Weg auf kurze Strecke, um Wasser herum: Weltkacheln von from bis to. Sucht nur in der Nähe und ist damit
 * billig genug fürs Zeichnen. null, wenn es dort keinen trockenen gibt.
 */
export function nearWay(world, from, to, { wet }) {
  const { w } = world;
  const [fx, fy] = [from % w, Math.floor(from / w)];
  const [tx, ty] = [(to % w) - fx, deltaY(world, fy, Math.floor(to / w))];
  const [left, right] = [Math.max(-fx, Math.min(0, tx) - NEAR), Math.min(w - 1 - fx, Math.max(0, tx) + NEAR)];
  const [top, bottom] = [Math.min(0, ty) - NEAR, Math.max(0, ty) + NEAR];
  const at = (dx, dy) => wrapY(world, fy + dy) * w + fx + dx;
  // Vom Ziel aus suchen, dann steht der Weg in Laufrichtung da.
  const before = new Map([[to, -1]]);
  const queue = [[tx, ty]];
  for (const [x, y] of queue) {
    const tile = at(x, y);
    if (tile === from) {
      const tiles = [from];
      while (before.get(tiles.at(-1)) >= 0) tiles.push(before.get(tiles.at(-1)));
      return tiles;
    }
    for (const [sx, sy] of STEPS) {
      const [nx, ny] = [x + sx, y + sy];
      if (nx < left || nx > right || ny < top || ny > bottom) continue;
      const next = at(nx, ny);
      if (before.has(next) || (wet[next] && next !== from)) continue;
      before.set(next, tile);
      queue.push([nx, ny]);
    }
  }
  return null;
}
