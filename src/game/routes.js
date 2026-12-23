import { deltaY } from './ring.js';

export const TRAVEL_SECONDS_PER_TILE = 45;
/** Aufschlag auf die Reisezeit je Sperre, durch die man muss, weil es keinen freien Weg gibt. */
export const BARRIER_SURCHARGE = 0.5;

const cache = new WeakMap();

/** Nachbarn und feste Reihenfolge, einmal je Welt. */
function graph(world) {
  let found = cache.get(world);
  if (found) return found;
  const links = new Map(world.nodes.map((n) => [n.key, []]));
  for (const { a, b, length, across } of world.edges) {
    links.get(a).push([b, length, across, true]);
    links.get(b).push([a, length, across, false]);
  }
  // Feste Reihenfolge nach Segment und Nummer: Bei Gleichstand gewinnt der kleinere Schlüssel.
  const order = world.nodes
    .map((n) => n.key)
    .sort((a, b) => {
      const [sa, na] = a.split(':').map(Number);
      const [sb, nb] = b.split(':').map(Number);
      return sa - sb || na - nb;
    });
  found = { links, order, nodes: new Map(world.nodes.map((n) => [n.key, n])) };
  cache.set(world, found);
  return found;
}

export function nodeOf(world, key) {
  return graph(world).nodes.get(key);
}

export function neighbours(world, key) {
  return graph(world).links.get(key).map(([next]) => next);
}

/** Weg querfeldein von einem Knoten zu einer Stelle. */
function offRoad(world, node, x, y) {
  return Math.abs(node.x - x) + Math.abs(deltaY(world, node.y, y));
}

/** Kürzeste Entfernungen von mehreren Startknoten (Map Schlüssel → Vorsprung). */
export function distances(world, sources, blocked = new Set()) {
  const { links, order } = graph(world);
  const dist = new Map(sources);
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

function trace(previous, to) {
  const nodes = [to];
  while (previous.has(nodes[0])) nodes.unshift(previous.get(nodes[0]));
  return nodes;
}

/** Kürzester Weg auf den Straßen: { length, nodes } oder null. */
export function shortestPath(world, from, to, blocked = new Set()) {
  const { dist, previous } = distances(world, [[from, 0]], blocked);
  return dist.has(to) ? { length: dist.get(to), nodes: trace(previous, to) } : null;
}

/** Der günstigste Knoten, um von den Entfernungen aus zur Stelle (x, y) zu kommen. */
export function nearest(world, dist, x, y) {
  let best = null;
  let length = Infinity;
  for (const node of world.nodes) {
    if (!dist.has(node.key)) continue;
    const total = dist.get(node.key) + offRoad(world, node, x, y);
    if (total < length) {
      length = total;
      best = node.key;
    }
  }
  return { node: best, length };
}

/** Weg zu einem Punkt: über die Straße bis zum günstigsten Knoten, dann querfeldein. */
export function pathToPoint(world, sources, x, y) {
  const { dist, previous } = distances(world, sources);
  const { node, length } = nearest(world, dist, x, y);
  return { length: Math.round(length), nodes: trace(previous, node) };
}

export function distanceTo(world, from, x, y) {
  return pathToPoint(world, [[from, 0]], x, y).length;
}

/**
 * Weg für Fremde an Sperren vorbei. Gibt es keinen freien Weg, geht es mit Aufschlag hindurch:
 * { length, nodes, cost (Kacheln samt Aufschlag), forced }.
 */
export function travelPath(world, from, to, barriers = new Set()) {
  const free = shortestPath(world, from, to, barriers);
  if (free) return { ...free, cost: free.length, forced: 0 };
  const path = shortestPath(world, from, to);
  if (!path) return null;
  const forced = path.nodes.filter((key) => barriers.has(key)).length;
  return { ...path, cost: path.length * (1 + BARRIER_SURCHARGE * forced), forced };
}

/**
 * Die Straße entlang der Knoten als Linienzug in Kacheln (Kachelmitten). y wird fortlaufend
 * gezählt und kann über den Ring hinauslaufen.
 */
export function routePoints(world, keys) {
  const { links, nodes } = graph(world);
  const start = nodes.get(keys[0]);
  const points = [{ x: start.x + 0.5, y: start.y + 0.5 }];
  const push = (x, y) => points.push({ x, y });
  for (let i = 1; i < keys.length; i++) {
    const [, , across, forward] = links.get(keys[i - 1]).find(([next]) => next === keys[i]);
    const from = nodes.get(keys[i - 1]);
    const to = nodes.get(keys[i]);
    const { x, y } = points.at(-1);
    const dx = to.x - from.x;
    const dy = deltaY(world, from.y, to.y);
    // Der Knick liegt so, wie die Straße gemalt wurde: aus Sicht ihres Anfangsknotens.
    const half = (d) => (forward ? Math.trunc(d / 2) : d - Math.trunc(d / 2));
    if (across) {
      push(x + half(dx), y);
      push(x + half(dx), y + dy);
    } else {
      push(x, y + half(dy));
      push(x + dx, y + half(dy));
    }
    push(x + dx, y + dy);
  }
  return points;
}

/** Stelle nach dem Anteil share (0 bis 1) eines Linienzugs. */
export function pointAlong(points, share) {
  const lengths = points.slice(1).map((p, i) => Math.abs(p.x - points[i].x) + Math.abs(p.y - points[i].y));
  let rest = share * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (rest <= lengths[i] && lengths[i] > 0) {
      const f = rest / lengths[i];
      const [a, b] = [points[i], points[i + 1]];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    rest -= lengths[i];
  }
  return points.at(-1);
}
