import { BUILDINGS } from '../../game/buildings.js';

// Figuren laufen auf den Kanten zwischen den Kacheln. Knoten sind die Kachelecken,
// Index = y * (w + 1) + x. So bleibt auch zwischen dicht stehenden Gebäuden eine Gasse.

const SOLID = ['water', 'rock'];

/** Belegung je Kachel: Gebäude-id oder 0. */
function occupancy(base) {
  const taken = new Array(base.w * base.h).fill(0);
  for (const b of base.buildings) {
    const { w, h } = BUILDINGS[b.type];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) taken[(b.y + dy) * base.w + b.x + dx] = b.id;
    }
  }
  return taken;
}

/** Nachbarn je Kachelecke und die vom Kern aus erreichbaren Ecken. */
export function buildGraph(base) {
  const taken = occupancy(base);
  const cols = base.w + 1;
  const count = cols * (base.h + 1);
  const next = Array.from({ length: count }, () => []);
  const inside = (x, y) => x >= 0 && y >= 0 && x < base.w && y < base.h;

  // Gesperrt, wenn beide Seiten zum selben Gebäude gehören, beide Wasser oder beide Fels sind.
  function blocked(ax, ay, bx, by) {
    if (!inside(ax, ay) || !inside(bx, by)) return false;
    const a = ay * base.w + ax;
    const b = by * base.w + bx;
    if (taken[a] && taken[a] === taken[b]) return true;
    return base.tiles[a].t === base.tiles[b].t && SOLID.includes(base.tiles[a].t);
  }
  const link = (a, b) => {
    next[a].push(b);
    next[b].push(a);
  };

  for (let y = 0; y <= base.h; y++) {
    for (let x = 0; x <= base.w; x++) {
      const node = y * cols + x;
      if (x < base.w && !blocked(x, y - 1, x, y)) link(node, node + 1);
      if (y < base.h && !blocked(x - 1, y, x, y)) link(node, node + cols);
    }
  }

  const graph = { w: base.w, h: base.h, cols, next, reachable: [], open: new Array(count).fill(false) };
  // Im Außenposten beginnt es am Leitstand.
  const core = base.buildings.find((b) => b.type === 'core') ?? base.buildings[0];
  const start = core.y * cols + core.x;
  graph.open[start] = true;
  graph.reachable.push(start);
  for (let i = 0; i < graph.reachable.length; i++) {
    for (const n of next[graph.reachable[i]]) {
      if (graph.open[n]) continue;
      graph.open[n] = true;
      graph.reachable.push(n);
    }
  }
  return graph;
}

export const nodeXY = (graph, node) => ({ x: node % graph.cols, y: Math.floor(node / graph.cols) });

/** Kürzester Weg (Breitensuche) als Knotenliste ohne den Start, [] wenn es keinen gibt. */
export function findPath(graph, from, to) {
  if (from === to) return [];
  const before = new Map([[from, -1]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    for (const n of graph.next[queue[i]]) {
      if (before.has(n)) continue;
      before.set(n, queue[i]);
      if (n === to) {
        const path = [];
        for (let node = to; node !== from; node = before.get(node)) path.push(node);
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return [];
}

/** Bis zu drei erreichbare Ecken an verschiedenen Seiten eines Gebäudes, vorne zuerst. */
export function workSpots(building, graph) {
  const { w, h } = BUILDINGS[building.type];
  const { x, y } = building;
  const at = (px, py) => py * graph.cols + px;
  // Je Seite die Ecken von der Mitte nach außen.
  const along = (n) => [...Array(n + 1).keys()].sort((a, b) => Math.abs(a - n / 2) - Math.abs(b - n / 2) || a - b);
  const sides = [
    along(w).map((i) => at(x + i, y + h)),
    along(h).reverse().map((i) => at(x, y + i)),
    along(h).map((i) => at(x + w, y + i)),
    along(w).map((i) => at(x + i, y)),
  ];
  const spots = [];
  for (const side of sides) {
    const spot = side.find((n) => graph.open[n] && !spots.includes(n));
    if (spot !== undefined) spots.push(spot);
    if (spots.length === 3) break;
  }
  return spots;
}
