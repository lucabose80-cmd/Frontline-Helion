import { TERRAIN_TYPES, wrapY } from './ring.js';

// Wege über die Kacheln: vier Richtungen, in y um den Ring. Es gibt nichts Gesperrtes.

export const TRAVEL_SECONDS_PER_TILE = 45;
/** Wie teuer eine Kachel für die Wegwahl ist. */
export const STEP_COST = { ground: 1, ruin: 1, rock: 6, crystal: 6, water: 20 };
const COSTS = TERRAIN_TYPES.map((type) => STEP_COST[type]);
const NONE = 0x7fffffff;

/**
 * Billigste Wege von den Startkacheln (Nummer y × Breite + x) zu allen Kacheln, mit
 * Eimer-Warteschlange (Dial). extraCost(kachel) kommt auf die Kosten beim Betreten dazu.
 * costs je Geländeart, blocked(kachel) sperrt (Straßenbau). Bei Gleichstand gewinnt der Vorgänger mit der kleineren Nummer, damit alle Geräte gleich rechnen.
 */
export function flood(world, starts, extraCost, { costs = COSTS, blocked } = {}) {
  const { w, h, terrain } = world;
  const cost = new Int32Array(w * h).fill(NONE);
  const previous = new Int32Array(w * h).fill(-1);
  const buckets = [[]];
  for (const i of starts) {
    cost[i] = 0;
    buckets[0].push(i);
  }
  for (let value = 0; value < buckets.length; value++) {
    for (const i of buckets[value] ?? []) {
      if (cost[i] !== value) continue;
      const x = i % w;
      const y = (i - x) / w;
      const visit = (nx, ny) => {
        const j = ny * w + nx;
        if (blocked?.(j)) return;
        const total = value + costs[terrain[j]] + (extraCost ? extraCost(j) : 0);
        if (total < cost[j]) {
          cost[j] = total;
          previous[j] = i;
          (buckets[total] ??= []).push(j);
        } else if (total === cost[j] && i < previous[j]) previous[j] = i;
      };
      if (x > 0) visit(x - 1, y);
      if (x < w - 1) visit(x + 1, y);
      visit(x, (y + h - 1) % h);
      visit(x, (y + 1) % h);
    }
    buckets[value] = null;
  }
  return { cost, previous };
}

const cache = new WeakMap();

/** Alle Wege von einem Rechteck aus, je Welt (oder Wasserkarte) und Rechteck nur einmal gerechnet. */
function from(world, rect, land) {
  let floods = cache.get(land ?? world);
  if (!floods) cache.set(land ?? world, (floods = new Map()));
  const key = `${rect.x},${rect.y},${rect.w},${rect.h}`;
  let found = floods.get(key);
  if (!found) {
    const starts = [];
    for (let dy = 0; dy < rect.h; dy++) {
      for (let dx = 0; dx < rect.w; dx++) starts.push(wrapY(world, rect.y + dy) * world.w + rect.x + dx);
    }
    const options = land && { blocked: (i) => land.wet[i] === 1 };
    floods.set(key, (found = flood(world, starts, land && ((i) => 2 * land.shore[i]), options || {})));
  }
  return found;
}

/**
 * Weg vom Rechteck rect (z. B. dem Baufeld) zur Stelle (x, y): { length (Kacheln), points }.
 * points sind die Ecken in Kachelmitten; y wird fortlaufend gezählt und kann über den Ring hinauslaufen.
 * land: Wasserkarte aus wetness (dry.js) für alle, die nicht schwimmen. Nur wenn es trocken nicht geht, führt
 * der Weg durchs Wasser.
 */
export function tilePath(world, rect, x, y, land) {
  const { w, h } = world;
  const tiles = [wrapY(world, Math.floor(y)) * w + Math.min(w - 1, Math.max(0, Math.floor(x)))];
  let { cost, previous } = from(world, rect, land);
  if (land && cost[tiles[0]] === NONE) ({ previous } = from(world, rect));
  while (previous[tiles[0]] >= 0) tiles.unshift(previous[tiles[0]]);
  const points = [];
  let row = Math.floor(tiles[0] / w);
  let last = row;
  for (const tile of tiles) {
    const next = Math.floor(tile / w);
    // Ein Schritt über die Naht zählt als eine Kachel weiter.
    const step = next - last;
    row += step > 1 ? step - h : step < -1 ? step + h : step;
    last = next;
    const point = { x: (tile % w) + 0.5, y: row + 0.5 };
    const [a, b] = points.slice(-2);
    // Gerade Stücke zusammenfassen.
    if (b && ((a.x === b.x && b.x === point.x) || (a.y === b.y && b.y === point.y))) points.pop();
    points.push(point);
  }
  return { length: tiles.length - 1, points };
}
