import { wetness } from '../game/dry.js';
import { wrapY } from '../game/ring.js';

// Wie weit ein Tier neben dem Weg laufen kann, ohne nass zu werden.

const WIDEST = 5; // Kacheln
const cache = new WeakMap();

/** Je Wegkachel und Seite (0: side < 0, 1: side > 0) die trockene Breite in Kacheln. */
function limitsOf(state, world, tiles) {
  const { wet } = wetness(state, world);
  const known = cache.get(tiles);
  if (known?.wet === wet) return known.limits;
  const { w } = world;
  const step = (a, b) => {
    const dy = Math.floor(b / w) - Math.floor(a / w);
    return [(b % w) - (a % w), Math.abs(dy) > 1 ? -Math.sign(dy) : dy];
  };
  const raw = [-1, 1].map((sign) =>
    tiles.map((i, k) => {
      if (wet[i]) return 0;
      // An einer Ecke gelten beide Richtungen und die Diagonale dazwischen.
      const ways = [k && step(tiles[k - 1], i), k < tiles.length - 1 && step(i, tiles[k + 1])].filter(Boolean).map(([dx, dy]) => [-dy * sign, dx * sign]);
      if (ways.length === 2) ways.push([Math.sign(ways[0][0] + ways[1][0]), Math.sign(ways[0][1] + ways[1][1])]);
      const [x, y] = [i % w, Math.floor(i / w)];
      let r = 1;
      const dry = ([dx, dy]) => x + dx * r >= 0 && x + dx * r < w && !wet[wrapY(world, y + dy * r) * w + x + dx * r];
      while (r <= WIDEST && ways.every(dry)) r++;
      return r - 0.7;
    }),
  );
  // Die Nachbarn zählen mit, damit niemand eine Ecke des Sees schneidet.
  const limits = raw.map((list) => list.map((v, k) => Math.min(v, list[k - 1] ?? v, list[k + 1] ?? v)));
  cache.set(tiles, { wet, limits });
  return limits;
}

/** side, höchstens so weit, wie es bei Kachel at des Wegs trocken ist. */
export function drySide(state, world, tiles, at, side) {
  const limit = limitsOf(state, world, tiles)[side > 0 ? 1 : 0];
  const d = Math.min(tiles.length - 1, Math.max(0, at));
  const k = Math.floor(d);
  const most = limit[k] + ((limit[k + 1] ?? limit[k]) - limit[k]) * (d - k);
  return Math.sign(side) * Math.min(Math.abs(side), most);
}

/** Abstand der Stelle (x, y) zum nächsten Wasser in Kacheln, höchstens most. */
export function toWater(state, world, x, y, most) {
  const { wet } = wetness(state, world);
  let near = most;
  for (let row = Math.floor(y - most); row <= y + most; row++) {
    for (let column = Math.max(0, Math.floor(x - most)); column <= Math.min(world.w - 1, x + most); column++) {
      if (!wet[wrapY(world, row) * world.w + column]) continue;
      near = Math.min(near, Math.hypot(Math.max(column - x, x - column - 1, 0), Math.max(row - y, y - row - 1, 0)));
    }
  }
  return near;
}

/** p oder, wenn es dort nass ist, die nächste trockene Stelle auf dem Weg zu ground hin. */
export function onLand(state, world, p, ground) {
  const { wet } = wetness(state, world);
  for (let k = 0; k <= 8; k++) {
    const [x, y] = [p.x + ((ground.x - p.x) * k) / 8, p.y + ((ground.y - p.y) * k) / 8];
    if (!wet[wrapY(world, Math.floor(y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(x)))]) return { x, y };
  }
  return ground;
}

/** Wie weit man gerade von from nach to kommt, ohne nass zu werden: Anteil des Wegs, höchstens share. */
export function dryReach(state, world, from, to, share) {
  const { wet } = wetness(state, world);
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * share * 4);
  for (let k = 1; k <= steps; k++) {
    const d = (share * k) / steps;
    const [x, y] = [from.x + (to.x - from.x) * d, from.y + (to.y - from.y) * d];
    if (wet[wrapY(world, Math.floor(y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(x)))]) return (share * (k - 1)) / steps;
  }
  return share;
}
