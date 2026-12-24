import { dutyOf, guardHouse, patrolTiles } from '../../game/raiders.js';
import { guardOf } from '../../game/guns.js';
import { pathLength, pointAlong } from '../../game/route.js';
import { tilePoints } from '../../game/roads.js';
import { buildGraph, findPath, nodeXY } from '../figures/walk.js';

// Wo die Wachen eines Außenpostens gerade sind, als Funktion der Zeit: Sie gehen im Posten ihre Runde
// oder laufen die Straße auf und ab, je nachdem, was in der Wachstube eingestellt ist.

const SPEED = 1; // Kacheln je Sekunde
const COUNT = 2;

const rounds = new WeakMap();

/** Runde zwischen den Gebäuden durch die vier Ecken des Postens, als geschlossener Weg. */
function roundOf(post) {
  const known = rounds.get(post.buildings);
  if (known) return known;
  const graph = buildGraph(post);
  const near = (x, y) =>
    graph.reachable.reduce((a, b) => {
      const far = (n) => Math.abs(nodeXY(graph, n).x - x) + Math.abs(nodeXY(graph, n).y - y);
      return far(b) < far(a) ? b : a;
    });
  const stops = [near(1, 1), near(post.w - 1, 1), near(post.w - 1, post.h - 1), near(1, post.h - 1)];
  const nodes = [stops[0], ...stops.flatMap((stop, i) => findPath(graph, stop, stops[(i + 1) % stops.length]))];
  const points = nodes.map((n) => ({ x: post.x + nodeXY(graph, n).x, y: post.y + nodeXY(graph, n).y }));
  rounds.set(post.buildings, points);
  return points;
}

const beats = new WeakMap();

/** Das Stück Straße der Streife, [] ohne Straße. */
function beatOf(state, world, post, lvl) {
  const known = beats.get(post);
  const { faction } = state;
  if (known?.roads === state.roads && known.stations === state.stations && known.lvl === lvl && known.faction === faction) return known.points;
  const points = tilePoints(world, patrolTiles(state, post, lvl));
  beats.set(post, { roads: state.roads, stations: state.stations, lvl, faction, points });
  return points;
}

/** Die Wachen eines Postens: [{ x, y, left (schaut nach links) }]. */
export function guardSpots(state, world, post, now) {
  const guard = guardHouse(state, post);
  const always = guardOf(state).from === 'command';
  const road = guard && (always || dutyOf(guard, now) === 'road') ? beatOf(state, world, post, guard.lvl) : [];
  const back = road.length > 1;
  const points = back ? road : roundOf(post);
  const length = Math.max(1, pathLength(points));
  // Auf der Straße hin und zurück, im Posten im Kreis.
  const total = back ? 2 * length : length;
  const at = (d) => pointAlong(points, back && d > length ? total - d : d);
  return Array.from({ length: COUNT }, (_, i) => {
    const d = ((now / 1000) * SPEED + (i * total) / COUNT) % total;
    const here = at(d);
    const next = at((d + 0.2) % total);
    return { ...here, left: next.x < here.x || (next.x === here.x && i % 2 === 1) };
  });
}
