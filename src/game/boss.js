import { BOSS_REST_MS, BOSS_SECONDS_PER_TILE } from './balance.js';
import { sectorOf, sectorRect } from './explore.js';
import { detourSpot } from './patrols.js';
import { flood } from './paths.js';
import { TERRAIN_TYPES, wrapY } from './ring.js';
import { pathLength } from './route.js';
import { distance, inSight, plotRect, sightSources } from './sight.js';

// Die Bosse: Jeder zieht auf einer festen Runde durch seinen neutralen Sektor und rastet an festen
// Stellen, eine davon ist sein Bau (das Ziel "boss" der Karte). Wo er ist, folgt allein aus der Uhrzeit.

const WATER = TERRAIN_TYPES.indexOf('water');
const EDGE = 3; // Kacheln Abstand zum Rand des Sektors
const PLOT_GAP = 8; // zu allen Baufeldern
const SITE_GAP = 2; // zu Nestern und anderen Zielen
/** Rastplätze im Sektor, der Bau liegt in der Mitte. */
const CORNERS = [[7, 8], [24, 9], [24, 31], [7, 30]];

const cache = new WeakMap();

/** Alle Bosse einer Welt: [{ key, area (sein Sektor), points, length, clear, stops: [Kachel auf der Runde], period, offset }]. */
export function bossesOf(world) {
  let bosses = cache.get(world);
  if (!bosses) cache.set(world, (bosses = world.sites.filter((s) => s.kind === 'boss').map((site) => createBoss(world, site))));
  return bosses;
}

function createBoss(world, site) {
  const sector = sectorOf(world, site.x, site.y);
  const area = sectorRect(world, sector);
  const others = world.sites.filter((s) => s.kind !== 'boss' && s.kind !== 'spot' && sectorOf(world, s.x, s.y) === sector);
  const plots = world.homes.map((_, index) => plotRect(world, index));
  const open = new Set();
  for (let y = area.y + EDGE; y < area.y + area.h - EDGE; y++) {
    for (let x = area.x + EDGE; x < area.x + area.w - EDGE; x++) {
      const i = wrapY(world, y) * world.w + x;
      const at = { x: x + 0.5, y: y + 0.5 };
      if (world.terrain[i] === WATER) continue;
      if (others.some((s) => distance(world, { x: s.x, y: s.y, w: 2, h: 2 }, at) < SITE_GAP)) continue;
      if (plots.some((plot) => distance(world, plot, at) < PLOT_GAP)) continue;
      open.add(i);
    }
  }
  const lair = (site.y + 1) * world.w + site.x + 1;
  const found = flood(world, [lair], null, { blocked: (i) => !open.has(i) });
  // Je Ecke die nächste Kachel, die er vom Bau aus erreicht.
  const reached = [...open].filter((i) => found.previous[i] >= 0);
  const stops = [lair];
  for (const [cx, cy] of CORNERS) {
    const far = (i) => Math.abs((i % world.w) - area.x - cx) + Math.abs(Math.floor(i / world.w) - area.y - cy);
    const near = reached.reduce((a, b) => (a === null || far(b) < far(a) ? b : a), null);
    if (near !== null && !stops.includes(near)) stops.push(near);
  }
  const points = [{ x: site.x + 1.5, y: site.y + 1.5 }];
  const at = [0];
  stops.forEach((from, k) => {
    const to = stops[(k + 1) % stops.length];
    const { previous } = flood(world, [to], null, { blocked: (i) => !open.has(i) });
    for (let i = previous[from]; i >= 0; i = previous[i]) points.push({ x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 });
    at.push(pathLength(points));
  });
  const length = at.pop();
  const period = length * BOSS_SECONDS_PER_TILE * 1000 + stops.length * BOSS_REST_MS;
  // Aus dem Schlüssel, damit angedockte Segmente nichts verschieben.
  const [segment, number] = site.key.split(':s').map(Number);
  return { key: site.key, area, points, length, clear: 4, stops: at, period, offset: (segment * 17 + number * 7) * 60000 };
}

/**
 * Wo ein Boss zur Zeit now ist: { x, y, resting, left (ms bis zum Aufbruch oder zur nächsten Rast), home }.
 * state.bossShift (ms) stellt nur der Test-Modus, um einen Boss zu wecken.
 */
export function bossAt(state, world, boss, now) {
  const { stops, length, period } = boss;
  let t = (((now + boss.offset + (state.bossShift ?? 0)) % period) + period) % period;
  for (let k = 0; ; k++) {
    if (t < BOSS_REST_MS) return { ...detourSpot(state, world, boss, stops[k]), resting: true, left: BOSS_REST_MS - t, home: k === 0 };
    t -= BOSS_REST_MS;
    const tiles = (stops[k + 1] ?? length) - stops[k];
    const walk = tiles * BOSS_SECONDS_PER_TILE * 1000;
    if (t < walk) return { ...detourSpot(state, world, boss, stops[k] + t / (BOSS_SECONDS_PER_TILE * 1000)), resting: false, left: walk - t, home: false };
    t -= walk;
  }
}

/** Seine Runde als Stellen im Abstand von einer Kachel, samt Umwegen um eigene Bauten. */
export function bossTrail(state, world, boss) {
  return Array.from({ length: Math.floor(boss.length) }, (_, d) => detourSpot(state, world, boss, d));
}

/** Bosse, die näher als margin Kacheln an (x, y) sein können. */
export function bossesNear(world, at, margin) {
  return bossesOf(world).filter((boss) => distance(world, boss.area, at) <= margin);
}

/** Merkt in draft.seen, welche Bosse eine Sonde mit Sichtweite r an der Stelle at zur Zeit time sieht. */
export function markBoss(draft, world, { r, ...at }, time) {
  for (const boss of bossesNear(world, at, r)) {
    if ((draft.seen[boss.key] ?? -Infinity) >= time) continue;
    if (distance(world, at, bossAt(draft, world, boss, time)) <= r) draft.seen = { ...draft.seen, [boss.key]: time };
  }
}

const LOOK_BACK_MS = 15000;
const looks = new WeakMap();

/** Wann ein Bauwerk den Boss innerhalb der letzten Runde zuletzt gesehen hat, oder null. Nichts wird gespeichert. */
function seenByBuildings(state, world, boss, now) {
  const step = Math.floor(now / LOOK_BACK_MS);
  const known = looks.get(boss);
  const { roads, roadTowers, outposts, stations } = state;
  if (known && known.step === step && known.roads === roads && known.roadTowers === roadTowers && known.outposts === outposts && known.stations === stations) return known.at;
  const near = sightSources({ ...state, probes: [], works: [] }, world, now).filter((s) => distance(world, boss.area, s) <= s.r + s.w + s.h);
  let at = null;
  for (let k = 0; near.length && k * LOOK_BACK_MS < boss.period; k++) {
    const time = (step - k) * LOOK_BACK_MS;
    const p = bossAt(state, world, boss, time);
    if (!near.some((source) => distance(world, source, p) <= source.r)) continue;
    at = time;
    break;
  }
  looks.set(boss, { step, roads, roadTowers, outposts, stations, at });
  return at;
}

/** Was man von einem Boss weiß: { x, y, live, at (wann gesehen), resting, left, home } oder null. */
export function bossSighting(state, world, boss, now, allSight = false) {
  const here = bossAt(state, world, boss, now);
  if (allSight || inSight(state, world, here.x, here.y, now)) return { ...here, live: true, at: now };
  const times = [state.seen[boss.key] ?? null, seenByBuildings(state, world, boss, now)].filter((t) => t !== null && t <= now);
  if (!times.length) return null;
  const at = Math.max(...times);
  return { ...bossAt(state, world, boss, at), live: false, at };
}
