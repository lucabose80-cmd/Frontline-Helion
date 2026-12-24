import { beatOf, dutyOf, guardHouse, patrolTiles } from '../../game/raiders.js';
import { guardOf } from '../../game/guns.js';
import { homeFighters } from '../../game/homeguard.js';
import { homePlot } from '../../game/sight.js';
import { BUILDINGS } from '../../game/buildings.js';
import { pathLength, pointAlong } from '../../game/route.js';
import { tilePoints } from '../../game/roads.js';
import { buildGraph, findPath, nodeXY } from '../figures/walk.js';

// Wo die Wachen gerade sind, als Funktion der Zeit: Sie gehen im Außenposten ihre Runde oder laufen die
// Straße auf und ab, je nachdem, was in der Wachstube eingestellt ist. Zu Hause gehen sie um ihr Haus.

const SPEED = 1; // Kacheln je Sekunde
const COUNT = 2;

const rounds = new WeakMap();

/** Runde zwischen den Gebäuden durch die Ecken einer Fläche { x, y, w, h } auf dem Platz, als geschlossener Weg. */
function roundOf(place, area) {
  let known = rounds.get(place.buildings);
  if (!known) rounds.set(place.buildings, (known = new Map()));
  const key = `${area.x}/${area.y}`;
  if (known.has(key)) return known.get(key);
  const graph = buildGraph(place);
  const near = (x, y) =>
    graph.reachable.reduce((a, b) => {
      const far = (n) => Math.abs(nodeXY(graph, n).x - x) + Math.abs(nodeXY(graph, n).y - y);
      return far(b) < far(a) ? b : a;
    });
  const [right, low] = [area.x + area.w, area.y + area.h];
  const stops = [near(area.x, area.y), near(right, area.y), near(right, low), near(area.x, low)];
  const nodes = [stops[0], ...stops.flatMap((stop, i) => findPath(graph, stop, stops[(i + 1) % stops.length]))];
  const points = nodes.map((n) => nodeXY(graph, n));
  known.set(key, points);
  return points;
}

const beats = new WeakMap();

/** Das Stück Straße der Streife, [] ohne Straße. */
function beatPoints(state, world, post, guard, now) {
  const known = beats.get(post);
  const { faction } = state;
  const beat = beatOf(guard, now);
  if (known?.roads === state.roads && known.stations === state.stations && known.lvl === guard.lvl && known.faction === faction && known.beat === beat) return known.points;
  const points = tilePoints(world, patrolTiles(state, post, guard, now));
  beats.set(post, { roads: state.roads, stations: state.stations, lvl: guard.lvl, faction, beat, points });
  return points;
}

/** Zwei Wachen auf einem Weg: [{ x, y, left (schaut nach links) }]. back: hin und zurück statt im Kreis. */
function walkers(points, back, now) {
  const length = Math.max(1, pathLength(points));
  const total = back ? 2 * length : length;
  const at = (d) => pointAlong(points, back && d > length ? total - d : d);
  return Array.from({ length: COUNT }, (_, i) => {
    const d = ((now / 1000) * SPEED + (i * total) / COUNT) % total;
    const here = at(d);
    const next = at((d + 0.2) % total);
    return { ...here, left: next.x < here.x || (next.x === here.x && i % 2 === 1) };
  });
}

const moved = (spots, { x, y }) => spots.map((s) => ({ ...s, x: x + s.x, y: y + s.y }));

/** Die Wachen eines Postens. */
export function guardSpots(state, world, post, now) {
  const guard = guardHouse(state, post);
  const always = guardOf(state).from === 'command';
  const road = guard && (always || dutyOf(guard, now) === 'road') ? beatPoints(state, world, post, guard, now) : [];
  if (road.length > 1) return walkers(road, true, now);
  return moved(walkers(roundOf(post, { x: 1, y: 1, w: post.w - 2, h: post.h - 2 }), false, now), post);
}

/** Gebäude der Hauptbasis, vor denen Wachen gehen. Die Miliz kommt erst, wenn es losgeht. */
export const homeHouses = (state) =>
  homeFighters(state).filter(({ kind, building }) => kind === 'guard' && building.type !== 'arcology').map(({ building }) => building);

/** Die Wachen eines Hauses in der Hauptbasis. */
export const homeSpots = (state, world, { type, x, y }, now) =>
  moved(walkers(roundOf(state.base, { x, y, w: BUILDINGS[type].w, h: BUILDINGS[type].h }), false, now), homePlot(state, world));
