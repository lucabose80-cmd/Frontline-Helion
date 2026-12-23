import { ROAD_COST } from './balance.js';
import { lodesOf, LODE_SIZE } from './lodes.js';
import { flood } from './paths.js';
import { deltaY, MAX_PLOT, ownHomeIndex, SEGMENT, TERRAIN_TYPES, wrapY } from './ring.js';
import { homePlot, isKnown, worldFor } from './sight.js';

// Straßen: state.roads = { [segment]: sortierte Kachelnummern y × 64 + x im Segment }. Verbunden ist,
// was eine lückenlose Kette (nicht schräg) zum Rand der Hauptbasis hat, auch über Stationen.
// Innen wird mit Weltnummern y × 64 + x gerechnet.

const TILE_COSTS = TERRAIN_TYPES.map((type) => ROAD_COST[type]);

/** Weltnummern aller Straßenkacheln. */
export function roadTiles(world, roads) {
  const out = [];
  for (const [segment, tiles] of Object.entries(roads)) {
    const top = world.segmentIds.indexOf(Number(segment)) * SEGMENT.h * world.w;
    for (const tile of tiles) out.push(top + tile);
  }
  return out;
}

/** roads um die Weltnummern add ergänzt bzw. um remove verkleinert. */
export function changeRoads(world, roads, add = [], remove = []) {
  const all = new Set(roadTiles(world, roads));
  for (const i of add) all.add(i);
  for (const i of remove) all.delete(i);
  const size = SEGMENT.h * world.w;
  const next = {};
  for (const i of [...all].sort((a, b) => a - b)) {
    (next[world.segmentIds[Math.floor(i / size)]] ??= []).push(i % size);
  }
  return next;
}

/** Die vier Nachbarn einer Weltnummer, in y um den Ring. */
export function neighbours(world, i) {
  const { w, h } = world;
  const x = i % w;
  const y = (i - x) / w;
  const out = [((y + h - 1) % h) * w + x, ((y + 1) % h) * w + x];
  if (x > 0) out.push(i - 1);
  if (x < w - 1) out.push(i + 1);
  return out;
}

export function rectTiles(world, { x, y, w, h }) {
  const out = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) out.push(wrapY(world, y + dy) * world.w + x + dx);
  }
  return out;
}

/** Fläche eines Straßenziels: Stationen sind 3 × 3, Außenposten bringen w und h mit. */
export const stationRect = ({ x, y, w = LODE_SIZE, h = LODE_SIZE }) => ({ x, y, w, h });

/** Alles, was eine Straße braucht: Stationen und Außenposten. */
const targets = (state) => [...state.stations, ...(state.outposts ?? [])];
export const roadTarget = (state, id) => targets(state).find((t) => t.id === id);

/** Die Kacheln rund um ein Rechteck, ohne Ecken. */
function ringAround(world, rect) {
  const inside = new Set(rectTiles(world, rect));
  const out = new Set();
  for (const i of inside) for (const j of neighbours(world, i)) if (!inside.has(j)) out.add(j);
  return out;
}

const networks = new WeakMap();

/**
 * Was am Netz der Hauptbasis hängt: { tiles (Weltnummern), stations (ids), previous }.
 * previous führt von jeder Kachel zurück zur Basis (für Transporter und Trupps).
 */
export function network(state) {
  let byStations = networks.get(state.roads);
  if (!byStations) networks.set(state.roads, (byStations = new WeakMap()));
  const known = byStations.get(state.stations);
  if (known && known.outposts === state.outposts) return known;
  let found;
  const world = worldFor(state.seed);
  const road = new Set(roadTiles(world, state.roads));
  const previous = new Map();
  const stations = new Set();
  const queue = [];
  const enter = (i, from) => {
    if (road.has(i) && !previous.has(i)) {
      previous.set(i, from);
      queue.push(i);
    }
  };
  for (const i of ringAround(world, homePlot(state, world))) enter(i, null);
  const edges = targets(state).map((s) => ({ id: s.id, edge: ringAround(world, stationRect(s)) }));
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n];
    for (const j of neighbours(world, i)) enter(j, i);
    for (const { id, edge } of edges) {
      if (stations.has(id) || !edge.has(i)) continue;
      stations.add(id);
      for (const j of edge) enter(j, i);
    }
  }
  byStations.set(state.stations, (found = { tiles: new Set(previous.keys()), stations, previous, outposts: state.outposts }));
  return found;
}

export const isConnected = (state, station) => network(state).stations.has(station.id);

/** Der Straßenweg von der Basis zur Station als [{ x, y }] (y fortlaufend), leer ohne Verbindung. */
export function roadRoute(state, station) {
  const world = worldFor(state.seed);
  const { previous } = network(state);
  const edge = ringAround(world, stationRect(station));
  // Die zuerst erreichte Kachel am Rand ist die mit dem kürzesten Weg (Reihenfolge der Suche).
  let at = null;
  for (const i of previous.keys()) {
    if (edge.has(i)) {
      at = i;
      break;
    }
  }
  const tiles = [];
  for (; at !== null; at = previous.get(at)) tiles.unshift(at);
  return tilePoints(world, tiles);
}

/** Weltnummern als Kachelmitten, y fortlaufend gezählt. */
export function tilePoints(world, tiles) {
  let last = null;
  return tiles.map((i) => {
    let y = Math.floor(i / world.w) + 0.5;
    if (last !== null) y += Math.round((last - y) / world.h) * world.h;
    last = y;
    return { x: (i % world.w) + 0.5, y };
  });
}

/** Wo keine Straße liegen darf: Ungesehenes, Baufelder, Ziele, Fundstellen. */
function blockedFor(state, world) {
  const closed = new Set(rectTiles(world, homePlot(state, world)));
  const add = (rect) => rectTiles(world, rect).forEach((i) => closed.add(i));
  const own = ownHomeIndex(state.seed);
  world.homes.forEach((home, i) => {
    if (i !== own) add({ x: home.x + MAX_PLOT.x, y: home.y + MAX_PLOT.y, w: MAX_PLOT.w, h: MAX_PLOT.h });
  });
  for (const site of world.sites) if (site.kind !== 'spot') add({ x: site.x, y: site.y, w: 2, h: 2 });
  for (const lode of lodesOf(world, state.seed)) add(stationRect(lode));
  for (const outpost of state.outposts ?? []) add(stationRect(outpost));
  return (i) => closed.has(i) || !isKnown(state, world, i % world.w, Math.floor(i / world.w));
}

/**
 * Billigster Verlauf vom Netz über die angetippten Stellen points zur Station.
 * { tiles (ganzer Weg), fresh (neu zu bauen) } oder null, wenn kein Weg durchgeht.
 */
export function planRoad(state, station, points = []) {
  const world = worldFor(state.seed);
  const { w, terrain } = world;
  const blocked = blockedFor(state, world);
  const built = new Set(roadTiles(world, state.roads));
  const costs = TILE_COSTS;
  // Vorhandene Straße kostet nichts Neues, zählt für die Wegwahl aber 1.
  const map = { ...world, terrain: Uint8Array.from(terrain, (t, i) => (built.has(i) ? TILE_COSTS.length : t)) };
  const options = { costs: [...costs, 1], blocked };
  const own = network(state);
  // Gesucht wird von den Bauwerken selbst aus, so zählt auch die erste Kachel daneben. Ihre
  // eigenen Kacheln gehören nicht zum Weg.
  const inside = new Set(rectTiles(world, homePlot(state, world)));
  for (const other of targets(state)) {
    if (own.stations.has(other.id)) rectTiles(world, stationRect(other)).forEach((i) => inside.add(i));
  }
  let starts = [...inside, ...own.tiles];
  const goals = [...ringAround(world, stationRect(station))].filter((i) => !blocked(i));
  if (!goals.length) return null;
  const stops = [...points.map((p) => [wrapY(world, Math.floor(p.y)) * w + Math.floor(p.x)]), goals];
  const tiles = [];
  for (const stop of stops) {
    const { cost, previous } = flood(map, starts, null, options);
    let end = null;
    for (const i of stop) {
      if (cost[i] !== 0x7fffffff && (end === null || cost[i] < cost[end] || (cost[i] === cost[end] && i < end))) end = i;
    }
    if (end === null) return null;
    const leg = [end];
    while (previous[leg[0]] >= 0) leg.unshift(previous[leg[0]]);
    tiles.push(...(tiles.length ? leg.slice(1) : leg));
    starts = [end];
  }
  const way = tiles.filter((i) => !inside.has(i));
  if (!way.length) return null;
  return { tiles: way, fresh: [...new Set(way.filter((i) => !built.has(i)))] };
}

/**
 * Neuen Zwischenpunkt dort in points einfügen, wo er den Weg von from nach to am wenigsten
 * verlängert. So entsteht kein Zickzack, egal in welcher Reihenfolge angetippt wird.
 */
export function insertPoint(world, from, points, to, point) {
  const stops = [from, ...points, to];
  const gap = (a, b) => Math.hypot(a.x - b.x, deltaY(world, a.y, b.y));
  let at = 0;
  let least = Infinity;
  for (let i = 0; i + 1 < stops.length; i++) {
    const extra = gap(stops[i], point) + gap(point, stops[i + 1]) - gap(stops[i], stops[i + 1]);
    if (extra < least) [at, least] = [i, extra];
  }
  return { index: at, points: [...points.slice(0, at), point, ...points.slice(at)] };
}

export function roadCost(world, tiles) {
  return { alloy: tiles.reduce((sum, i) => sum + TILE_COSTS[world.terrain[i]], 0) };
}

/** Das Stück Straße um die Kachel bis zur nächsten Kreuzung, sonst leer. */
export function roadStretch(state, x, y) {
  const world = worldFor(state.seed);
  const road = new Set(roadTiles(world, state.roads));
  const first = wrapY(world, Math.floor(y)) * world.w + Math.floor(x);
  if (!road.has(first)) return [];
  const links = (i) => neighbours(world, i).filter((j) => road.has(j));
  const out = new Set([first]);
  const queue = [first];
  for (let n = 0; n < queue.length; n++) {
    for (const j of links(queue[n])) {
      if (out.has(j) || links(j).length > 2) continue;
      out.add(j);
      queue.push(j);
    }
  }
  return [...out];
}
