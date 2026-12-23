import { PATROL_SECONDS_PER_TILE } from './balance.js';
import { sectorOf, sectorRect } from './explore.js';
import { tilePath } from './paths.js';
import { deltaY, isNeutralSector } from './ring.js';
import { pathLength, pointAlong } from './route.js';
import { distance } from './sight.js';

// Patrouillen der Kreaturen: je neutralem Sektor eine feste Runde zwischen Nest und Stellungen.
// Wo sie gerade sind, folgt allein aus der Uhrzeit, nichts wird gespeichert.

export function neutralSectors(world) {
  return world.segmentIds.flatMap((segment) =>
    [0, 1, 2, 3, 4, 5].filter((i) => isNeutralSector(i % 2, Math.floor(i / 2))).map((i) => `${segment}:${i}`),
  );
}

const cache = new WeakMap();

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
      for (const p of tilePath(world, { x: from.x, y: from.y, w: 1, h: 1 }, to.x, to.y).points) {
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

/** Patrouillen, deren Sektor höchstens margin Kacheln von (x, y) entfernt ist. */
export function patrolsNear(world, x, y, margin) {
  return neutralSectors(world)
    .filter((sector) => distance(world, sectorRect(world, sector), { x, y }) <= margin)
    .map((sector) => patrolOf(world, sector));
}
