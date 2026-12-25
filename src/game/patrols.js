import { PATROL_SECONDS_PER_TILE } from './balance.js';
import { sectorOf, sectorRect } from './explore.js';
import { dryWays, wetness } from './dry.js';
import { deltaY, isNeutralSector, wrapY } from './ring.js';
import { pathLength, pointAlong } from './route.js';
import { stationRect, tilePoints } from './roads.js';
import { distance } from './sight.js';

// Patrouillen der Kreaturen: je neutralem Sektor eine feste Runde zwischen Nest und Stellungen.
// Wo sie gerade sind, folgt allein aus der Uhrzeit, nichts wird gespeichert.

export function neutralSectors(world) {
  return world.segmentIds.flatMap((segment) =>
    [0, 1, 2, 3, 4, 5].filter((i) => isNeutralSector(i % 2, Math.floor(i / 2))).map((i) => `${segment}:${i}`),
  );
}

const cache = new WeakMap();

/** Von einem Ziel zum nächsten um Wasser herum, als Punkte. */
function dryPoints(world, to, from) {
  const at = ({ x, y }) => y * world.w + x;
  return tilePoints(world, dryWays(world, [at(to)], wetness(null, world))(at(from)));
}

/** Die Runde eines neutralen Sektors: { sector, points, length }. Erst bei Bedarf gerechnet. */
export function patrolOf(world, sector) {
  let patrols = cache.get(world);
  if (!patrols) cache.set(world, (patrols = new Map()));
  let patrol = patrols.get(sector);
  if (!patrol) {
    const here = world.sites.filter((s) => sectorOf(world, s.x, s.y) === sector);
    const stops = [here.find((s) => s.kind === 'nest'), ...here.filter((s) => s.kind === 'position')];
    const points = [];
    stops.forEach((from, i) => {
      const to = stops[(i + 1) % stops.length];
      for (const p of dryPoints(world, to, from)) {
        const last = points[points.length - 1];
        points.push({ x: p.x, y: last ? last.y + deltaY(world, last.y, p.y) : p.y });
      }
    });
    points.push(points[0]);
    patrols.set(sector, (patrol = { sector, points, length: pathLength(points) }));
  }
  return patrol;
}

export function patrolAt(patrol, now) {
  return pointAlong(patrol.points, (now / (PATROL_SECONDS_PER_TILE * 1000)) % patrol.length);
}

const CLEAR = 2.5; // Kacheln Abstand, den sie zu Außenposten und Stationen halten
const STEP = 0.5;

/** Stelle auf dem Rand eines Rechtecks { x, y, w, h }, s Kacheln im Uhrzeigersinn ab links oben. */
function onEdge({ x, y, w, h }, s) {
  const round = 2 * (w + h);
  const d = ((s % round) + round) % round;
  if (d < w) return { x: x + d, y };
  if (d < w + h) return { x: x + w, y: y + d - w };
  if (d < 2 * w + h) return { x: x + w - (d - w - h), y: y + h };
  return { x, y: y + h - (d - 2 * w - h) };
}

/** Umkehrung von onEdge: die nächste Randstelle zu p. */
function edgeOf({ x, y, w, h }, p) {
  const [dx, dy] = [Math.min(w, Math.max(0, p.x - x)), Math.min(h, Math.max(0, p.y - y))];
  return [
    [dy, dx],
    [w - dx, w + dy],
    [h - dy, 2 * w + h - dx],
    [dx, 2 * (w + h) - dy],
  ].reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}

const detours = new WeakMap();

/** Umwege einer Runde { points, length, clear (Abstand) } um alles, was man draußen gebaut hat: [{ from, to (Kacheln auf der Runde), rect, start, turn }]. */
function detoursOf(state, world, patrol) {
  const clear = patrol.clear ?? CLEAR;
  const known = detours.get(patrol);
  if (known?.outposts === state.outposts && known.stations === state.stations) return known.list;
  const { wet } = wetness(state, world);
  const list = [];
  const count = Math.floor(patrol.length / STEP);
  for (const place of [...state.outposts, ...state.stations]) {
    const { x, y, w, h } = stationRect(place);
    const [cx, cy, rx, ry] = [x + w / 2, y + h / 2, w / 2 + clear, h / 2 + clear];
    const inside = Array.from({ length: count }, (_, n) => {
      const p = pointAlong(patrol.points, n * STEP);
      return Math.abs(p.x - cx) < rx && Math.abs(deltaY(world, cy, p.y)) < ry;
    });
    if (inside.every(Boolean)) continue;
    for (let n = 0; n < count; n++) {
      if (!inside[n] || inside[(n + count - 1) % count]) continue;
      let end = n;
      while (inside[end % count]) end++;
      const [a, b] = [pointAlong(patrol.points, n * STEP), pointAlong(patrol.points, (end % count) * STEP)];
      const rect = { x: cx - rx, y: a.y + deltaY(world, a.y, cy) - ry, w: 2 * rx, h: 2 * ry };
      const start = edgeOf(rect, a);
      const round = 2 * (rect.w + rect.h);
      const turn = (((edgeOf(rect, { x: b.x, y: a.y + deltaY(world, a.y, b.y) }) - start) % round) + round) % round;
      // Auf der trockeneren Seite herum, sonst auf der kürzeren.
      const ways = [turn, turn - round].sort((s, t) => Math.abs(s) - Math.abs(t));
      const soaked = ways.map((way) => {
        let count = 0;
        for (let d = 0; d <= Math.abs(way); d += STEP) {
          const p = onEdge(rect, start + Math.sign(way) * d);
          count += wet[wrapY(world, Math.floor(p.y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(p.x)))];
        }
        return count;
      });
      list.push({ from: n * STEP, to: end * STEP, rect, start, turn: soaked[1] < soaked[0] ? ways[1] : ways[0] });
    }
  }
  detours.set(patrol, { outposts: state.outposts, stations: state.stations, list });
  return list;
}

/** Wo die Patrouille jetzt ist. Um eigene Außenposten und Stationen läuft sie außen herum, im selben Takt. */
export function patrolSpot(state, world, patrol, now) {
  return detourSpot(state, world, patrol, (now / (PATROL_SECONDS_PER_TILE * 1000)) % patrol.length);
}

/** Die Stelle nach at Kacheln auf einer Runde, außen herum um eigene Außenposten und Stationen. */
export function detourSpot(state, world, patrol, at) {
  for (const { from, to, rect, start, turn } of detoursOf(state, world, patrol)) {
    const d = at < from ? at + patrol.length : at;
    if (d < to) return onEdge(rect, start + (turn * (d - from)) / (to - from));
  }
  return pointAlong(patrol.points, at);
}

/** Patrouillen, deren Sektor höchstens margin Kacheln von (x, y) entfernt ist. */
export function patrolsNear(world, x, y, margin) {
  return neutralSectors(world)
    .filter((sector) => distance(world, sectorRect(world, sector), { x, y }) <= margin)
    .map((sector) => patrolOf(world, sector));
}
