import { deltaY } from './ring.js';

export const TRAVEL_SECONDS_PER_TILE = 45;

function distances(world, from, blocked) {
  const links = new Map(world.nodes.map((n) => [n.key, []]));
  for (const { a, b, length } of world.edges) {
    links.get(a).push([b, length]);
    links.get(b).push([a, length]);
  }
  // Feste Reihenfolge nach Segment und Nummer: Bei Gleichstand gewinnt der kleinere Schlüssel.
  const order = world.nodes
    .map((n) => n.key)
    .sort((a, b) => {
      const [sa, na] = a.split(':').map(Number);
      const [sb, nb] = b.split(':').map(Number);
      return sa - sb || na - nb;
    });
  const dist = new Map([[from, 0]]);
  const previous = new Map();
  const done = new Set();
  for (;;) {
    let current = null;
    for (const key of order) {
      if (!done.has(key) && dist.has(key) && (current === null || dist.get(key) < dist.get(current))) current = key;
    }
    if (current === null) return { dist, previous };
    done.add(current);
    for (const [next, length] of links.get(current)) {
      const total = dist.get(current) + length;
      if (!done.has(next) && !blocked.has(next) && (!dist.has(next) || total < dist.get(next))) {
        dist.set(next, total);
        previous.set(next, current);
      }
    }
  }
}

/** Kürzester Weg auf den Straßen: { length, nodes } oder null. */
export function shortestPath(world, from, to, blocked = new Set()) {
  const { dist, previous } = distances(world, from, blocked);
  if (!dist.has(to)) return null;
  const nodes = [to];
  while (nodes[0] !== from) nodes.unshift(previous.get(nodes[0]));
  return { length: dist.get(to), nodes };
}

/** Weg in Kacheln zu einem Punkt: über die Straße bis zum günstigsten Knoten, dann querfeldein. */
export function distanceTo(world, from, x, y) {
  const { dist } = distances(world, from, new Set());
  let best = Infinity;
  for (const node of world.nodes) {
    if (!dist.has(node.key)) continue;
    const off = Math.abs(node.x - x) + Math.abs(deltaY(world, node.y, y));
    best = Math.min(best, dist.get(node.key) + off);
  }
  return Math.round(best);
}
