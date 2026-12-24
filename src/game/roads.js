import { ROAD_REPAIR } from './balance.js';
import { rulesOf } from './factions.js';
import { lodesOf, LODE_SIZE } from './lodes.js';
import { flood } from './paths.js';
import { deltaY, MAX_PLOT, ownHomeIndex, SEGMENT, TERRAIN_TYPES, wrapY } from './ring.js';
import { homePlot, isKnown, worldFor } from './sight.js';

// Straßen: state.roads = { [segment]: sortierte Kachelnummern y × 64 + x im Segment }. Verbunden ist,
// was eine lückenlose Kette (nicht schräg) zum Rand der Hauptbasis hat, auch über Stationen.
// state.paved = [Straßen ab Stufe 2, Straßen ab Stufe 3], beide in derselben Form wie state.roads.
// Innen wird mit Weltnummern y × 64 + x gerechnet.

/** Legierung je neuer Straßenkachel und Geländeart (Nummer wie in TERRAIN_TYPES). */
export const roadTileCosts = (state) => TERRAIN_TYPES.map((type) => rulesOf(state).road.cost[type]);
export const roadSecondsPerTile = (state) => rulesOf(state).road.seconds;

/** Weltnummern aller Straßenkacheln. */
export function roadTiles(world, roads) {
  const out = [];
  for (const [segment, tiles] of Object.entries(roads)) {
    const top = world.segmentIds.indexOf(Number(segment)) * SEGMENT.h * world.w;
    for (const tile of tiles) out.push(top + tile);
  }
  return out;
}

/** Weltnummer einer im Segment gezählten Kachel { seg, tile } und zurück. */
export const worldTile = (world, { seg, tile }) => world.segmentIds.indexOf(seg) * SEGMENT.h * world.w + tile;
export function segmentTile(world, i) {
  const size = SEGMENT.h * world.w;
  return { seg: world.segmentIds[Math.floor(i / size)], tile: i % size };
}

const levelSets = new WeakMap();

/** Stufe einer Straßenkachel (Weltnummer), 1 bis 3. */
export function roadLevel(state, i) {
  let lvl = 1;
  for (const roads of state.paved ?? []) {
    let tiles = levelSets.get(roads);
    if (!tiles) levelSets.set(roads, (tiles = new Set(roadTiles(worldFor(state.seed), roads))));
    if (tiles.has(i)) lvl++;
  }
  return lvl;
}

/** Wie lange Unterbrechung, Heilen und Reparatur auf dieser Stufe dauern, 1 = wie auf Stufe 1. */
export const roadRepairTime = (state, lvl) => ROAD_REPAIR[lvl - 1];
/** Dasselbe für einen Schlüssel aus condition.js. Nur Straßen haben ein eigenes Tempo. */
export function paceOf(state, key) {
  const [kind, seg, tile] = key.split(':');
  return kind === 'road' ? roadRepairTime(state, roadLevel(state, worldTile(worldFor(state.seed), { seg: Number(seg), tile: Number(tile) }))) : 1;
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

/** Unterbrechungen, die zur Rechenzeit des Stands wirken (raiders.js). */
export const activeCuts = (state) => (state.cuts ?? []).filter((cut) => !cut.fixed && cut.until > state.simTime);

/** So viel mehr zählt eine Kachel an einer vorhandenen Straße, wenn der Weg von ihr wegbleiben soll. */
const DETOUR = 5;

const caches = new WeakMap();

/** Zwischenspeicher zu genau diesen Straßen, Stationen und Außenposten. */
function cacheOf(state) {
  let byStations = caches.get(state.roads);
  if (!byStations) caches.set(state.roads, (byStations = new WeakMap()));
  let cache = byStations.get(state.stations);
  if (!cache || cache.outposts !== state.outposts) {
    byStations.set(state.stations, (cache = { outposts: state.outposts, networks: new Map(), from: new Map(), groups: null }));
  }
  return cache;
}

/**
 * Was am Netz der Hauptbasis hängt: { tiles (Weltnummern), stations (ids), previous, via }.
 * previous führt von jeder Kachel zurück zur Basis (für Transporter und Trupps), via nennt die
 * Station oder den Außenposten, durch den man auf eine Kachel kommt. Über die Kacheln cuts geht es
 * nicht weiter, das Ziel without zählt nicht mit.
 */
function network(state, cuts = [], without = null) {
  const { networks } = cacheOf(state);
  const key = `${cuts.join()}/${without}`;
  let found = networks.get(key);
  if (found) return found;
  const world = worldFor(state.seed);
  const road = new Set(roadTiles(world, state.roads));
  for (const i of cuts) road.delete(i);
  const previous = new Map();
  const via = new Map();
  const stations = new Set();
  const queue = [];
  const enter = (i, from, through = null) => {
    if (road.has(i) && !previous.has(i)) {
      previous.set(i, from);
      if (through !== null) via.set(i, through);
      queue.push(i);
    }
  };
  for (const i of ringAround(world, homePlot(state, world))) enter(i, null);
  const edges = targets(state)
    .filter((s) => s.id !== without)
    .map((s) => ({ id: s.id, edge: ringAround(world, stationRect(s)) }));
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n];
    for (const j of neighbours(world, i)) enter(j, i);
    for (const { id, edge } of edges) {
      if (stations.has(id) || !edge.has(i)) continue;
      stations.add(id);
      for (const j of edge) enter(j, i, id);
    }
  }
  if (networks.size >= 16) networks.clear();
  networks.set(key, (found = { tiles: new Set(previous.keys()), stations, previous, via }));
  return found;
}

/** Das Netz ohne die gerade unterbrochenen Kacheln. */
function openNetwork(state) {
  const world = worldFor(state.seed);
  return network(state, activeCuts(state).filter((c) => c.kind === 'road').map((c) => worldTile(world, c)));
}

/** Straßenkacheln (Weltnummern), die gerade mit der Basis verbunden sind. */
export const openTiles = (state) => openNetwork(state).tiles;

/** Dasselbe, auch über Unterbrechungen hinweg. */
export const linkedTiles = (state) => network(state).tiles;

/** Dieselben Kacheln mit ihrem Weg bis zur Basis: Map von Weltnummer auf Kacheln. */
export function linkedSteps(state) {
  const found = network(state);
  if (found.steps) return found.steps;
  const world = worldFor(state.seed);
  found.steps = new Map();
  // previous ist nach Entfernung geordnet, der Vorgänger steht also schon da.
  for (const [i, from] of found.previous) {
    const [x, y] = [i % world.w, Math.floor(i / world.w)];
    // Durch einen Außenposten liegen zwei Kacheln weiter auseinander.
    const gap = from === null ? 1 : Math.abs(x - (from % world.w)) + Math.abs(deltaY(world, y, Math.floor(from / world.w)));
    found.steps.set(i, (found.steps.get(from) ?? 0) + gap);
  }
  return found.steps;
}

/** Liegt eine Straße bis zur Basis, auch wenn sie gerade unterbrochen ist? */
export const isLinked = (state, target) => network(state).stations.has(target.id);

/** Kommt gerade etwas durch? Eine getroffene Station ruht selbst, lässt andere aber durch. */
export const isConnected = (state, target) =>
  openNetwork(state).stations.has(target.id) && !activeCuts(state).some((c) => c.kind === 'station' && c.id === target.id);

/**
 * Zusammenhängende Straßenstücke mit allem, was daran hängt: Map von Weltnummer (Straße) und von
 * "id" (Station, Außenposten) auf { home, outposts (ids) }. Die Hauptbasis verbindet Stücke nicht.
 */
export function roadGroups(state) {
  const cache = cacheOf(state);
  if (cache.groups) return cache.groups;
  const world = worldFor(state.seed);
  const road = new Set(roadTiles(world, state.roads));
  const atHome = ringAround(world, homePlot(state, world));
  const edges = targets(state).map((s) => ({ s, edge: ringAround(world, stationRect(s)) }));
  const groups = new Map();
  const collect = (starts, group) => {
    const queue = [];
    const enter = (i) => {
      if (!road.has(i) || groups.has(i)) return;
      groups.set(i, group);
      queue.push(i);
    };
    starts.forEach(enter);
    for (let n = 0; n < queue.length; n++) {
      if (atHome.has(queue[n])) group.home = true;
      neighbours(world, queue[n]).forEach(enter);
      for (const { s, edge } of edges) {
        if (groups.has(`id${s.id}`) || !edge.has(queue[n])) continue;
        groups.set(`id${s.id}`, group);
        if (s.buildings) group.outposts.push(s.id);
        edge.forEach(enter);
      }
    }
  };
  for (const i of road) if (!groups.has(i)) collect([i], { home: false, outposts: [] });
  for (const { s } of edges) {
    if (!groups.has(`id${s.id}`)) groups.set(`id${s.id}`, { home: false, outposts: s.buildings ? [s.id] : [] });
  }
  return (cache.groups = groups);
}

/**
 * Der Versorgungsweg als Teilstrecken von Ort zu Ort: [{ from, to, tiles }]. from und to sind ids,
 * null ist die Hauptbasis. Leer ohne Straße. Ist sie unterbrochen, der Weg über die Lücke.
 */
export function roadLegs(state, target) {
  const world = worldFor(state.seed);
  const open = openNetwork(state);
  const { previous, via } = open.stations.has(target.id) ? open : network(state);
  const edge = ringAround(world, stationRect(target));
  // Die zuerst erreichte Kachel am Rand ist die mit dem kürzesten Weg (Reihenfolge der Suche).
  let at = null;
  for (const i of previous.keys()) {
    if (edge.has(i)) {
      at = i;
      break;
    }
  }
  if (at === null) return [];
  const legs = [{ from: null, to: target.id, tiles: [] }];
  for (; at !== null; at = previous.get(at)) {
    legs[0].tiles.unshift(at);
    if (!via.has(at)) continue;
    legs[0].from = via.get(at);
    legs.unshift({ from: null, to: via.get(at), tiles: [] });
  }
  return legs;
}

/** Straßenkacheln von der Basis zum Ziel, leer ohne Straße. Durch Orte dazwischen springt der Weg. */
export const roadWay = (state, target) => roadLegs(state, target).flatMap((leg) => leg.tiles);

/**
 * Straßen, die an einem Ort hängen, von dort aus: [{ id (nächster Ort, null ist die Basis), tiles }]. Der Weg
 * zur Basis steht vorn und führt auch durch andere Orte, alle übrigen enden am nächsten.
 */
export function roadsFrom(state, place) {
  const cache = cacheOf(state);
  // Der Weg zur Basis hängt von den Unterbrechungen ab.
  const key = `${place.id}/${activeCuts(state).map((c) => c.key).join()}`;
  if (cache.from.has(key)) return cache.from.get(key);
  const world = worldFor(state.seed);
  const road = new Set(roadTiles(world, state.roads));
  const legs = roadLegs(state, place);
  const others = targets(state)
    .filter(({ id }) => id !== place.id && !(legs.length && id === legs.at(-1).from))
    .map((s) => ({ id: s.id, edge: ringAround(world, stationRect(s)) }));
  const previous = new Map();
  for (const i of ringAround(world, stationRect(place))) if (road.has(i)) previous.set(i, null);
  const found = new Map();
  // Eine Map gibt auch zurück, was beim Durchlaufen dazukommt.
  for (const i of previous.keys()) {
    for (const { id, edge } of others) {
      if (found.has(id) || !edge.has(i)) continue;
      const tiles = [];
      for (let at = i; at !== null; at = previous.get(at)) tiles.unshift(at);
      found.set(id, tiles);
    }
    for (const j of neighbours(world, i)) if (road.has(j) && !previous.has(j)) previous.set(j, i);
  }
  const home = legs.flatMap((leg) => leg.tiles).reverse();
  const all = [...(home.length ? [{ id: null, tiles: home }] : []), ...others.flatMap(({ id }) => (found.has(id) ? [{ id, tiles: found.get(id) }] : []))];
  if (cache.from.size >= 16) cache.from.clear();
  cache.from.set(key, all);
  return all;
}

/** Was nur über diesen Ort mit der Basis verbunden ist (ids). */
export function behind(state, target) {
  const all = network(state).stations;
  if (!all.has(target.id)) return [];
  const rest = network(state, [], target.id).stations;
  return [...all].filter((id) => id !== target.id && !rest.has(id));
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

/** Wo draußen nichts gebaut werden darf: Ungesehenes, Baufelder, Ziele, Fundstellen, Straßentürme. */
export function blockedFor(state, world) {
  const closed = new Set(rectTiles(world, homePlot(state, world)));
  const add = (rect) => rectTiles(world, rect).forEach((i) => closed.add(i));
  const own = ownHomeIndex(state.seed);
  world.homes.forEach((home, i) => {
    if (i !== own) add({ x: home.x + MAX_PLOT.x, y: home.y + MAX_PLOT.y, w: MAX_PLOT.w, h: MAX_PLOT.h });
  });
  for (const site of world.sites) if (site.kind !== 'spot') add({ x: site.x, y: site.y, w: 2, h: 2 });
  for (const lode of lodesOf(world, state.seed)) add(stationRect(lode));
  for (const outpost of state.outposts ?? []) add(stationRect(outpost));
  for (const tower of state.roadTowers ?? []) closed.add(worldTile(world, tower));
  for (const work of state.works ?? []) if (work.kind === 'tower') closed.add(worldTile(world, work));
  return (i) => closed.has(i) || !isKnown(state, world, i % world.w, Math.floor(i / world.w));
}

/**
 * Billigster Verlauf vom Netz über die angetippten Stellen points zur Station, mit from genau von
 * diesem Außenposten aus. { tiles (ganzer Weg), fresh (neu zu bauen) } oder null, wenn kein Weg durchgeht.
 */
export function planRoad(state, station, points = [], from = null) {
  const world = worldFor(state.seed);
  const { w, terrain } = world;
  const blocked = blockedFor(state, world);
  const built = new Set(roadTiles(world, state.roads));
  const costs = roadTileCosts(state);
  const own = network(state);
  // Vorhandene Straße kostet nichts Neues, zählt für die Wegwahl aber 1. Von einem Außenposten aus
  // hält der Weg Abstand zu ihr: Berührt er sie, ginge die Versorgung am Posten vorbei.
  const near = new Set(built);
  if (from !== null) for (const i of built) for (const j of neighbours(world, i)) near.add(j);
  const kind = from === null ? () => costs.length : (t) => costs.length + 1 + t;
  const map = { ...world, terrain: Uint8Array.from(terrain, (t, i) => (near.has(i) ? kind(t) : t)) };
  const options = { costs: [...costs, 1, ...costs.map((c) => c * DETOUR)], blocked };
  // Gesucht wird von den Bauwerken selbst aus, so zählt auch die erste Kachel daneben. Ihre
  // eigenen Kacheln gehören nicht zum Weg.
  const inside = new Set(rectTiles(world, homePlot(state, world)));
  for (const other of targets(state)) {
    if (own.stations.has(other.id)) rectTiles(world, stationRect(other)).forEach((i) => inside.add(i));
  }
  let starts = from === null ? [...inside, ...own.tiles] : rectTiles(world, stationRect(roadTarget(state, from)));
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

export function roadCost(state, tiles) {
  const costs = roadTileCosts(state);
  const { terrain } = worldFor(state.seed);
  return { alloy: tiles.reduce((sum, i) => sum + costs[terrain[i]], 0) };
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
