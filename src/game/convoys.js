import { neighbours, pointAlong, routePoints, shortestPath, travelPath } from './routes.js';

// KI-Transporte pendeln zwischen den KI-Basen. Nichts wird gespeichert: Alles folgt aus Seed,
// Uhrzeit (now, in ms) und Sperren. Sie fahren viel schneller als Trupps, damit man sie sieht.

export const CONVOY_MS_PER_TILE = 4000;
const SLOTS = 14;
/** Pause nach jeder Fahrt in Kacheln; so viel Umweg passt, ohne den Takt zu ändern. */
const SLACK = 40;

/** Alle Paare von KI-Basen: die Handelsrouten. */
export function tradeRoutes(nodes) {
  return nodes.flatMap((a, i) => nodes.slice(i + 1).map((b) => [a, b]));
}

const cache = new WeakMap();

function route(world, from, to, blocked) {
  let paths = cache.get(world);
  if (!paths) cache.set(world, (paths = new Map()));
  const key = `${from}>${to}>${[...blocked].sort().join()}`;
  let found = paths.get(key);
  if (!found) {
    const path = travelPath(world, from, to, blocked);
    found = { ...path, points: routePoints(world, path.nodes) };
    paths.set(key, found);
  }
  return found;
}

/**
 * Die Transporte, die gerade unterwegs sind: [{ id, x, y, forced }]. y kann über den Ring hinauslaufen.
 * barriers: [{ node, since }]. Eine Sperre wirkt ab der nächsten Fahrt, die nach since beginnt.
 */
export function convoysAt(world, seed, nodes, barriers, now) {
  const routes = tradeRoutes(nodes);
  const convoys = [];
  for (let slot = 0; slot < SLOTS; slot++) {
    const pair = routes[slot % routes.length];
    // Der Takt richtet sich nach dem freien Weg, damit Sperren ihn nicht verschieben.
    const period = (route(world, ...pair, new Set()).length + SLACK) * CONVOY_MS_PER_TILE;
    const offset = (Math.imul(seed ^ (slot + 1), 0x9e3779b1) >>> 0) % period;
    const trip = Math.floor((now + offset) / period);
    const start = trip * period - offset;
    const [from, to] = (trip + slot) % 2 ? [pair[1], pair[0]] : pair;
    const blocked = new Set(barriers.filter((b) => b.since <= start).map((b) => b.node));
    const path = route(world, from, to, blocked);
    const duration = Math.min(period, path.cost * CONVOY_MS_PER_TILE);
    if (now - start >= duration) continue;
    convoys.push({ id: slot, ...pointAlong(path.points, (now - start) / duration), forced: path.forced });
  }
  return convoys;
}

/**
 * Was eine neue Sperre an der Kreuzung bewirkt, für die Vorschau:
 * { routes (betroffene Handelsrouten), before, after (Knotenlisten), extra (Kacheln), forced }.
 * before/after zeigen die Route mit dem größten Umweg, ohne betroffene Route den Weg um die Kreuzung.
 */
export function barrierEffect(world, nodes, existing, key) {
  const blocked = new Set([...existing, key]);
  const detour = ([from, to]) => {
    const before = travelPath(world, from, to, existing);
    const after = travelPath(world, from, to, blocked);
    return { before: before.nodes, after: after.nodes, extra: Math.round(after.cost - before.cost), forced: after.forced };
  };
  const worst = (list) => list.sort((a, b) => b.extra - a.extra)[0];
  const hit = tradeRoutes(nodes).filter(([a, b]) => travelPath(world, a, b, existing).nodes.includes(key));
  if (hit.length) return { routes: hit.length, ...worst(hit.map(detour)) };
  // Ohne Handelsroute: zwischen zwei Nachbarn, die sonst über diese Kreuzung gingen.
  const around = neighbours(world, key);
  const through = tradeRoutes(around).filter(([a, b]) => shortestPath(world, a, b)?.nodes.includes(key));
  if (!through.length) return { routes: 0, before: [key], after: [key], extra: 0, forced: 0 };
  return { routes: 0, ...worst(through.map(detour)) };
}
