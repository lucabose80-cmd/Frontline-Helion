import { MAX_BARRIERS, OUTPOST_CORE, OUTPOST_COST, OUTPOST_REACH, OUTPOST_SECONDS } from './balance.js';
import { coreLevel } from './build.js';
import { crewBusy, freeCrew, startQueued } from './crews.js';
import { ownHomeIndex } from './ring.js';
import { distances, nearest, nodeOf } from './routes.js';

// Außenposten und Sperren draußen auf der Karte. Ein Ort ist eine Kreuzung oder ein Baupunkt.
// "kind" ist bewusst ein offener Text, später kommen weitere Arten dazu.

const KINDS = {
  outpost: { name: 'Außenposten', places: ['spot', 'cross'] },
  barrier: { name: 'Sperre', places: ['cross'] },
};

export function outpostName(kind) {
  return KINDS[kind].name;
}

export function outpostCost(kind) {
  return OUTPOST_COST[kind];
}

/** Welche Arten an einem Ort stehen dürfen. */
export function kindsFor(place) {
  return Object.keys(KINDS).filter((kind) => KINDS[kind].places.includes(place.type));
}

const placeCache = new WeakMap();

/** Alle Bauplätze: { key, type: 'cross' | 'spot', x, y } mit der Mitte in Kacheln. */
export function places(world) {
  let found = placeCache.get(world);
  if (!found) {
    found = new Map();
    for (const n of world.nodes) {
      if (n.kind === 'cross') found.set(n.key, { key: n.key, type: 'cross', x: n.x + 0.5, y: n.y + 0.5 });
    }
    for (const s of world.sites) {
      if (s.kind === 'spot') found.set(s.key, { key: s.key, type: 'spot', x: s.x + 1, y: s.y + 1 });
    }
    placeCache.set(world, found);
  }
  return found;
}

export function outpostAt(state, key) {
  return state.outposts.find((o) => o.node === key);
}

/** Wie viele Bauwerke draußen erlaubt sind, mit kind nur von dieser Art. */
export function outpostLimit(state, kind) {
  const total = OUTPOST_CORE.filter((level) => coreLevel(state.base) >= level).length;
  return kind === 'barrier' ? Math.min(MAX_BARRIERS, total) : total;
}

export function homeNode(state, world) {
  return world.homes[ownHomeIndex(state.seed)].node;
}

/** Von hier aus zieht man los: die Basis und jeder fertige Außenposten, als [Knoten, Vorsprung]. */
export function startNodes(state, world) {
  const sources = new Map([[homeNode(state, world), 0]]);
  for (const o of state.outposts) {
    const place = o.kind === 'outpost' && o.buildEnd === null && places(world).get(o.node);
    if (!place) continue;
    if (place.type === 'cross') sources.set(place.key, 0);
    else {
      // Ein Baupunkt hängt an seinem nächsten Straßenknoten.
      const all = new Map(world.nodes.map((n) => [n.key, 0]));
      const { node, length } = nearest(world, all, place.x, place.y);
      sources.set(node, Math.min(length, sources.get(node) ?? Infinity));
    }
  }
  return [...sources];
}

/** Gibt für jeden Bauplatz an, wie weit er von der Basis oder einem Außenposten ist. */
export function reach(state, world) {
  const { dist } = distances(world, startNodes(state, world));
  return (place) =>
    place.type === 'cross' ? (dist.get(place.key) ?? Infinity) : nearest(world, dist, place.x, place.y).length;
}

/** Alle freien Bauplätze in Reichweite. */
export function openPlaces(state, world) {
  const far = reach(state, world);
  return [...places(world).values()].filter((p) => !outpostAt(state, p.key) && far(p) <= OUTPOST_REACH);
}

/** Warum hier nicht gebaut werden kann: 'type', 'taken', 'limit', 'range', 'busy', 'cost' oder null. */
export function outpostBlocker(state, world, kind, key) {
  const place = places(world).get(key);
  if (!place || !KINDS[kind]?.places.includes(place.type)) return 'type';
  if (outpostAt(state, key)) return 'taken';
  const same = state.outposts.filter((o) => o.kind === kind).length;
  if (state.outposts.length >= outpostLimit(state) || same >= outpostLimit(state, kind)) return 'limit';
  if (reach(state, world)(place) > OUTPOST_REACH) return 'range';
  if (crewBusy(state)) return 'busy';
  if (state.res.alloy < outpostCost(kind)) return 'cost';
  return null;
}

export function startOutpost(state, world, kind, key, now) {
  if (outpostBlocker(state, world, kind, key)) return state;
  const id = Math.max(0, ...state.outposts.map((o) => o.id)) + 1;
  const outpost = {
    id,
    node: key,
    kind,
    lvl: 0,
    buildEnd: now + OUTPOST_SECONDS * 1000,
    crew: freeCrew(state),
    builtAt: null,
  };
  return {
    ...state,
    res: { ...state.res, alloy: state.res.alloy - outpostCost(kind) },
    outposts: [...state.outposts, outpost],
  };
}

/** Bau draußen abbrechen: volle Rückgabe, die Warteschlange rückt nach. */
export function cancelOutpost(state, id, now = state.lastTick) {
  const target = state.outposts.find((o) => o.id === id);
  if (!target || target.buildEnd === null) return state;
  const next = {
    ...state,
    res: { ...state.res, alloy: state.res.alloy + outpostCost(target.kind) },
    outposts: state.outposts.filter((o) => o !== target),
  };
  startQueued(next, now);
  return next;
}

/** Ein fertiges Bauwerk abreißen: keine Rückgabe, der Ort wird sofort frei. */
export function removeOutpost(state, id) {
  const target = state.outposts.find((o) => o.id === id);
  if (!target || target.buildEnd !== null) return state;
  return { ...state, outposts: state.outposts.filter((o) => o !== target) };
}

/** Restzeit in Sekunden, nie mehr als die volle Bauzeit. */
export function outpostSecondsLeft(outpost, now) {
  return Math.min(OUTPOST_SECONDS, (outpost.buildEnd - now) / 1000);
}
