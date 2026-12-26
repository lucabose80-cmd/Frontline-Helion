import { BOSS_REST_MS, BOSS_SECONDS_PER_TILE } from './balance.js';
import { sectorOf, sectorRect } from './explore.js';
import { flood } from './paths.js';
import { TERRAIN_TYPES, wrapY } from './ring.js';
import { pathLength, pointAlong } from './route.js';
import { roadTiles, stationRect } from './roads.js';
import { distance, inSight, plotRect, sightSources } from './sight.js';

// Die Bosse: Jeder zieht auf einer festen Runde durch seinen neutralen Sektor und rastet an festen
// Stellen, eine davon ist sein Bau (das Ziel "boss" der Karte). Wo er ist, folgt allein aus der Uhrzeit.

const WATER = TERRAIN_TYPES.indexOf('water');
const EDGE = 3; // Kacheln Abstand zum Rand des Sektors
const PLOT_GAP = 8; // zu allen Baufeldern
const SITE_GAP = 2; // zu Nestern und anderen Zielen
const ROAD_GAP = 2; // Kacheln, die er um Straßen und Straßentürme frei lässt (er ist 3,5 breit)
const BUILT_GAP = 4; // zu eigenen Stationen und Außenposten
/** Rastplätze im Sektor, der Bau liegt in der Mitte. */
const CORNERS = [[7, 8], [24, 9], [24, 31], [7, 30]];

const cache = new WeakMap();

/** Alle Bosse einer Welt: [{ key, area (sein Sektor), points, length, stops: [Kachel auf der Runde], period, offset }]. */
export function bossesOf(world) {
  let bosses = cache.get(world);
  if (!bosses) cache.set(world, (bosses = world.sites.filter((s) => s.kind === 'boss').map((site) => createBoss(world, site))));
  return bosses;
}

/** Die Kacheln, auf denen er im Sektor laufen darf, solange niemand etwas gebaut hat. */
function openGround(world, site) {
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
  return { area, open };
}

/** Eine Runde vom Bau über die vier Ecken über die Kacheln in open: { points, length, stops, period }. */
function roundOf(world, site, area, open) {
  const home = (site.y + 1) * world.w + site.x + 1;
  const far = (i, x, y) => Math.abs((i % world.w) - x) + Math.abs(Math.floor(i / world.w) - y);
  // Ist der Bau selbst verbaut, fängt er auf der nächsten freien Kachel an.
  const lair = open.has(home) || !open.size ? home : [...open].reduce((a, b) => (far(b, site.x + 1, site.y + 1) < far(a, site.x + 1, site.y + 1) ? b : a));
  const found = flood(world, [lair], null, { blocked: (i) => !open.has(i) });
  // Je Ecke die nächste Kachel, die er vom Bau aus erreicht.
  const reached = [...open].filter((i) => found.previous[i] >= 0);
  const stops = [lair];
  for (const [cx, cy] of CORNERS) {
    const near = reached.reduce((a, b) => (a === null || far(b, area.x + cx, area.y + cy) < far(a, area.x + cx, area.y + cy) ? b : a), null);
    if (near !== null && !stops.includes(near)) stops.push(near);
  }
  const center = (i) => ({ x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 });
  const points = [center(lair)];
  const at = [0];
  stops.forEach((from, k) => {
    const to = stops[(k + 1) % stops.length];
    const { previous } = flood(world, [to], null, { blocked: (i) => !open.has(i) });
    for (let i = previous[from]; i >= 0; i = previous[i]) points.push(center(i));
    at.push(pathLength(points));
  });
  const length = at.pop();
  const period = length * BOSS_SECONDS_PER_TILE * 1000 + stops.length * BOSS_REST_MS;
  return { points, length, stops: at, period };
}

function createBoss(world, site) {
  const { area, open } = openGround(world, site);
  // Aus dem Schlüssel, damit angedockte Segmente nichts verschieben.
  const [segment, number] = site.key.split(':s').map(Number);
  return { key: site.key, site, area, ...roundOf(world, site, area, open), offset: (segment * 17 + number * 7) * 60000 };
}

const routes = new WeakMap();

/** Kacheln, die durch Eigenes (Straßen, Straßentürme, Stationen, Außenposten) für ihn gesperrt sind. */
function builtOver(state, world, area) {
  const taken = new Set();
  const block = (rect, gap) => {
    for (let y = Math.floor(rect.y - gap); y < rect.y + rect.h + gap; y++) {
      for (let x = Math.max(area.x, Math.floor(rect.x - gap)); x < Math.min(area.x + area.w, rect.x + rect.w + gap); x++) {
        taken.add(wrapY(world, y) * world.w + x);
      }
    }
  };
  const near = (rect) => distance(world, area, { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }) <= BUILT_GAP + 2;
  // Auch was gerade erst gebaut wird: Er plant um, sobald der Auftrag läuft.
  const works = state.works ?? [];
  const planned = works.filter((w) => w.kind === 'road').flatMap((w) => w.tiles);
  for (const i of [...roadTiles(world, state.roads ?? {}), ...planned]) {
    const rect = { x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 };
    if (near(rect)) block(rect, ROAD_GAP);
  }
  for (const place of [...(state.outposts ?? []), ...(state.stations ?? []), ...works.filter((w) => w.kind === 'found')]) {
    const rect = stationRect(place);
    if (near(rect)) block(rect, BUILT_GAP);
  }
  return taken;
}

/**
 * Umwege auf der Runde, wo Eigenes im Weg liegt: [{ from, to (Kacheln auf der Runde), path, length }].
 * Die Zeiten der Runde bleiben, damit er beim Bauen nicht anderswo auftaucht: Nur das verbaute Stück
 * wird durch einen Weg außen herum ersetzt, im selben Takt. Liegt dahinter alles verbaut oder
 * abgeschnitten, läuft er auf seiner Seite bis zur Stelle, an der die Runde wieder frei ist.
 */
function detoursFor(state, world, boss) {
  const taken = builtOver(state, world, boss.area);
  const tile = (p) => Math.floor(p.y) * world.w + Math.floor(p.x);
  const { points } = boss;
  if (!taken.size || !points.some((p) => taken.has(tile(p)))) return [];
  const { open } = openGround(world, boss.site);
  for (const i of taken) open.delete(i);
  const onRound = new Map();
  for (const p of points.slice(0, -1)) onRound.set(tile(p), (onRound.get(tile(p)) ?? 0) + 1);
  // Er bleibt in dem freien Stück, in dem das meiste seiner Runde liegt.
  const seen = new Set();
  let home = new Set();
  let most = 0;
  for (const start of onRound.keys()) {
    if (!open.has(start) || seen.has(start)) continue;
    const { previous } = flood(world, [start], null, { blocked: (i) => !open.has(i) });
    const part = new Set([...open].filter((i) => previous[i] >= 0 || i === start));
    let share = 0;
    for (const i of part) {
      seen.add(i);
      share += onRound.get(i) ?? 0;
    }
    if (share > most) [home, most] = [part, share];
  }
  const count = points.length - 1;
  const free = (n) => home.has(tile(points[n % count]));
  const first = Array.from({ length: count }, (_, n) => n).find(free);
  if (first === undefined) return [];
  const at = [0];
  for (let n = 1; n < points.length; n++) at.push(at[n - 1] + pathLength([points[n - 1], points[n]]));
  const dist = (n) => at[n % count] + Math.floor(n / count) * boss.length;
  const list = [];
  for (let a = first; a < first + count; a++) {
    if (free(a + 1)) continue;
    let b = a + 1;
    while (!free(b)) b++;
    const [from, to] = [points[a % count], points[b % count]];
    const { previous } = flood(world, [tile(to)], null, { blocked: (i) => !home.has(i) });
    const path = [from];
    for (let i = previous[tile(from)]; i >= 0; i = previous[i]) path.push({ x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 });
    if (path.length === 1) path.push(to);
    list.push({ from: dist(a), to: dist(b), path, length: pathLength(path) });
    a = b - 1;
  }
  return list;
}

/** Die Stelle nach d Kacheln seiner Runde, wie die Welt gerade bebaut ist. */
export function bossSpot(state, world, boss, d) {
  const { roads, outposts, stations, works } = state;
  let known = routes.get(boss);
  if (!known || known.roads !== roads || known.outposts !== outposts || known.stations !== stations || known.works !== works) {
    routes.set(boss, (known = { roads, outposts, stations, works, list: detoursFor(state, world, boss) }));
  }
  for (const { from, to, path, length } of known.list) {
    const s = d < from ? d + boss.length : d;
    if (s < to) return pointAlong(path, (length * (s - from)) / (to - from));
  }
  return pointAlong(boss.points, d);
}

/**
 * Wo ein Boss zur Zeit now ist: { x, y, resting, left (ms bis zum Aufbruch oder zur nächsten Rast), home }.
 * state.bossShift (ms) stellt nur der Test-Modus, um einen Boss zu wecken.
 */
export function bossAt(state, world, boss, now) {
  const { stops, length, period } = boss;
  const spot = (d) => bossSpot(state, world, boss, d);
  let t = (((now + boss.offset + (state.bossShift ?? 0)) % period) + period) % period;
  for (let k = 0; ; k++) {
    if (t < BOSS_REST_MS) return { ...spot(stops[k]), resting: true, left: BOSS_REST_MS - t, home: k === 0 };
    t -= BOSS_REST_MS;
    const tiles = (stops[k + 1] ?? length) - stops[k];
    const walk = tiles * BOSS_SECONDS_PER_TILE * 1000;
    if (t < walk) return { ...spot(stops[k] + t / (BOSS_SECONDS_PER_TILE * 1000)), resting: false, left: walk - t, home: false };
    t -= walk;
  }
}

/** Seine Runde als Stellen im Abstand von einer Kachel, samt Umwegen um eigene Bauten. */
export function bossTrail(state, world, boss) {
  return Array.from({ length: Math.floor(boss.length) }, (_, d) => bossSpot(state, world, boss, d));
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
  const { roads, roadTowers, outposts, stations, works } = state;
  if (known && known.step === step && known.roads === roads && known.roadTowers === roadTowers && known.outposts === outposts && known.stations === stations && known.works === works) return known.at;
  const near = sightSources({ ...state, probes: [], works: [] }, world, now).filter((s) => distance(world, boss.area, s) <= s.r + s.w + s.h);
  let at = null;
  for (let k = 0; near.length && k * LOOK_BACK_MS < boss.period; k++) {
    const time = (step - k) * LOOK_BACK_MS;
    const p = bossAt(state, world, boss, time);
    if (!near.some((source) => distance(world, source, p) <= source.r)) continue;
    at = time;
    break;
  }
  looks.set(boss, { step, roads, roadTowers, outposts, stations, works, at });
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
