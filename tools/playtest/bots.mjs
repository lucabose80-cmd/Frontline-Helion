// Bots für den Playtest. Sie spielen nur über src/game/, mit denselben Funktionen wie die Oberfläche.
import { WAVES } from '../../src/game/balance.js';
import { homeRaid } from '../../src/game/homeguard.js';
import { outputOf } from '../../src/game/condition.js';
import {
  buildBlocker,
  buildCost,
  countOf,
  enqueue,
  findAnchor,
  fits,
  isLarge,
  moveBlocker,
  moveBuilding,
  nearestAnchor,
  queueBlocker,
  startBuild,
  startBuildAt,
  startUpgrade,
  upgradeBlocker,
  upgradeCost,
} from '../../src/game/build.js';
import { lodesOf } from '../../src/game/lodes.js';
import { paveOffer, startPaving } from '../../src/game/paving.js';
import { isConnected, isLinked, planRoad, roadLegs } from '../../src/game/roads.js';
import { deltaY } from '../../src/game/ring.js';
import { startRoad, startStation, stationBlocker, upgradeStation } from '../../src/game/stations.js';
import { BUILDABLE, BUILDINGS, MAX_LEVEL, RECIPES, roleOf } from '../../src/game/buildings.js';
import { crewBusy, crewJobs, crewSlots } from '../../src/game/crews.js';
import {
  buildingStatuses,
  canBurst,
  capacity,
  collect,
  cooling,
  coolingPartners,
  ignite,
  isFull,
  startBurst,
} from '../../src/game/economy.js';
import { mergeBuildings, mergeOptions, splitBuilding } from '../../src/game/merge.js';
import { startSortie } from '../../src/game/sortie.js';
import { FACTION_IDS, probeType, rulesOf } from '../../src/game/factions.js';
import { createRng } from '../../src/game/rng.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';
import {
  canLeap,
  dangerFields,
  freeProbes,
  homeCentre,
  launchCost,
  leapProbe,
  orderRoute,
  probeBlocker,
  probeHits,
  recallProbe,
  routeDanger,
  routeTiles,
  startProbe,
} from '../../src/game/probes.js';
import { housing, teamSize, teamTime } from '../../src/game/people.js';
import { stepMs, typeOf } from '../../src/game/flight.js';
import { pathLength } from '../../src/game/route.js';
import { isKnown, worldFor } from '../../src/game/sight.js';
import { defense, foundBlocker, outpostCost, outpostLimit, startFounding, supplyOf } from '../../src/game/outposts.js';
import { siteOf } from '../../src/game/nests.js';
import { bestHomeSpot, bestTowerSpot, raidOutlook, raidPlan, raidsActive, raidStrength, waveOf } from '../../src/game/raiders.js';
import { damagedPlaces, lineOutput, sendRepair } from '../../src/game/repairs.js';
import { startTower, towerCount, towerLimit, towerSpots, upgradeTower } from '../../src/game/towers.js';
import { OUTPOST_BUILDABLE } from '../../src/game/buildings.js';

const MINUTE = 60000;
export const DAY = 1440 * MINUTE;

// Besuche je Tag: [Minute am Tag, Dauer in Minuten].
const OFTEN = [[420, 15], [540, 5], [720, 15], [900, 5], [1080, 20], [1200, 10], [1350, 10]];
export const BOTS = {
  bauer: { visits: OFTEN },
  sparer: { visits: [[480, 10], [780, 10], [1140, 10], [1320, 5]], reserve: 0.3 },
  gelegen: { visits: [[480, 4], [1200, 6]] },
  chaot: { visits: OFTEN, random: true },
};

/** Reihenfolge, in der die vernünftigen Bots Neues bauen. */
const ORDER = ['reactor', 'drill', 'smelter', 'fabricator', 'pump', 'coil', 'recycler', 'hydro', 'depot', 'habitat', 'guard', 'plasma'];

/** Alle Kachelecken, Kristalladern zuerst (für den Bohrer). */
function cells(base) {
  const all = base.tiles.map((tile, i) => ({ x: i % base.w, y: Math.floor(i / base.w), t: tile.t }));
  return all.sort((a, b) => (b.t === 'crystal') - (a.t === 'crystal'));
}

function build(state, type, now, random) {
  if (isLarge(type)) {
    const anchor = nearestAnchor(state.base, type, 5, 7);
    return anchor ? startBuildAt(state, type, anchor.x, anchor.y, now) : state;
  }
  const spots = cells(state.base).filter((c) => findAnchor(state.base, type, c.x, c.y));
  let spot = spots[0];
  // Türme an den Weg des Nests.
  if (type === 'plasma' && !random) spot = bestHomeSpot(state) ?? spot;
  if (type === 'pump') {
    // Dorthin, wo sie die meisten noch ungekühlten Schmelzen erreicht.
    const gain = (c) =>
      coolingPartners(state.base, 'pump', c.x, c.y).filter(
        (id) => !cooling(state.base, state.base.buildings.find((b) => b.id === id)),
      ).length;
    spot = spots.reduce((best, c) => (gain(c) > gain(best) ? c : best), spot);
  } else if (type === 'smelter') {
    // Möglichst ans Wasser, damit eine Pumpe daneben passt.
    const wet = (c) => {
      const a = findAnchor(state.base, type, c.x, c.y);
      return state.base.tiles.some((tile, i) => {
        const x = i % state.base.w;
        const y = Math.floor(i / state.base.w);
        return tile.t === 'water' && x >= a.x - 1 && x <= a.x + 2 && y >= a.y - 1 && y <= a.y + 2;
      });
    };
    spot = spots.find(wet) ?? spot;
  }
  return spot ? startBuild(state, type, spot.x, spot.y, now) : state;
}

/** Reicht die Abwehr der Hauptbasis für die nächste Horde, kommen Türme und Wachstube zuletzt. */
function defenseLast(state) {
  const raid = homeRaid(state);
  const horde = raid && (raidStrength(state, raid) * WAVES[2].share) / WAVES[waveOf(state, raid.nest)].share;
  const safe = !raid || raidOutlook(state, raid).power > horde;
  return (o) => safe && BUILDINGS[o.type].group === 'defense';
}

/** Am Ende des Besuchs: die Warteschlange mit den billigsten Stufen füllen. */
function fillQueue(state, bot, rng) {
  let next = state;
  const late = defenseLast(state);
  for (;;) {
    const open = next.base.buildings.filter((b) => queueBlocker(next, b) === null);
    if (!open.length) return next;
    const chosen = bot.random
      ? open[rng.int(open.length)]
      : open.sort((a, b) => late(a) - late(b) || a.lvl - b.lvl || (a.type === 'core') - (b.type === 'core'))[0];
    next = enqueue(next, chosen.id);
  }
}

/** Ein oder zwei Gebäude versetzen, damit das große irgendwo Platz findet. */
function makeRoom(state, type, depth = 2) {
  if (nearestAnchor(state.base, type, 5, 7)) return state;
  if (!depth) return null;
  const { w, h } = BUILDINGS[type];
  for (let y = 0; y + h <= state.base.h; y++) {
    for (let x = 0; x + w <= state.base.w; x++) {
      const overlaps = (b, at) => {
        const size = BUILDINGS[b.type];
        return at.x < x + w && at.x + size.w > x && at.y < y + h && at.y + size.h > y;
      };
      const inside = state.base.buildings.filter((b) => overlaps(b, b));
      if (inside.length > depth) continue;
      let current = state;
      const moved = inside.every((b) => {
        for (const c of cells(current.base)) {
          if (overlaps(b, c) || moveBlocker(current, b.id, c.x, c.y)) continue;
          current = moveBuilding(current, b.id, c.x, c.y);
          return true;
        }
        return false;
      });
      if (moved && nearestAnchor(current.base, type, 5, 7)) return current;
    }
  }
  return null;
}

/** Ganz freies Rechteck für ein Rezept, sonst null. */
function freeRect(base, type) {
  const { w, h } = BUILDINGS[type];
  for (let y = 0; y + h <= base.h; y++) {
    for (let x = 0; x + w <= base.w; x++) {
      if (fits(base, type, x, y)) return { x, y };
    }
  }
  return null;
}

/** Passende Teile gleicher Stufe auf freie Fläche zusammenschieben. */
function gather(state, type) {
  const groups = Object.entries(BUILDINGS[type].of).map(([part, n]) => ({
    n,
    list: state.base.buildings.filter(
      (b) => b.type === part && b.lvl > 0 && b.buildEnd === null && !state.queue.includes(b.id),
    ),
  }));
  for (let lvl = MAX_LEVEL; lvl >= 1; lvl--) {
    if (!groups.every((g) => g.list.filter((b) => b.lvl === lvl).length >= g.n)) continue;
    const at = freeRect(state.base, type);
    if (!at) return state;
    // Die großen Teile zuerst, Reihe für Reihe.
    let next = state;
    for (const { n, list } of groups) {
      for (const b of list.filter((other) => other.lvl === lvl).slice(0, n)) {
        const { w, h } = BUILDINGS[type];
        const spot = Array.from({ length: w * h }, (_, i) => ({ x: at.x + (i % w), y: at.y + Math.floor(i / w) })).find(
          (c) => {
            const size = BUILDINGS[b.type];
            return c.x + size.w <= at.x + w && c.y + size.h <= at.y + h && !moveBlocker(next, b.id, c.x, c.y);
          },
        );
        if (!spot) return state;
        next = moveBuilding(next, b.id, spot.x, spot.y);
      }
    }
    return next;
  }
  return state;
}

/** Verschmelzen, was geht. Der Chaot tut es zufällig und trennt auch wieder. */
function mergeAll(state, bot, rng, now) {
  let next = state;
  let merges = 0;
  for (const type of RECIPES) {
    if (bot.random && rng.int(3)) continue;
    if (!mergeOptions(next).some((o) => o.type === type && o.ready)) next = gather(next, type);
    const option = mergeOptions(next).find((o) => o.type === type && o.ready);
    if (!option) continue;
    const before = next;
    next = mergeBuildings(next, type, option.ids, now);
    if (next !== before) merges++;
  }
  if (bot.random && rng.int(20) === 0) {
    const whole = next.base.buildings.find((b) => b.parts);
    if (whole) next = splitBuilding(next, whole.id);
  }
  // Eine Pumpe, die nach dem Zusammenschieben nichts mehr kühlt, zieht nach.
  for (const pump of next.base.buildings.filter((b) => b.type === 'pump')) {
    if (coolingPartners(next.base, 'pump', pump.x, pump.y).length) continue;
    const spot = cells(next.base).find(
      (c) => !moveBlocker(next, pump.id, c.x, c.y) && coolingPartners(next.base, 'pump', c.x, c.y).length,
    );
    if (spot) next = moveBuilding(next, pump.id, spot.x, spot.y);
  }
  return { state: next, merges };
}

/** Alles, was gerade baubar oder ausbaubar wäre, wenn die Legierung reichte. */
function options(state) {
  const list = [];
  for (const type of BUILDABLE) {
    const blocker = buildBlocker(state, type, 0, 0);
    // "space" bei kleinen Gebäuden hängt von der Kachel ab, das prüft build() selbst.
    const possible = blocker === null || blocker === 'cost' || (blocker === 'space' && !isLarge(type));
    if (possible) list.push({ type, lvl: 0, cost: buildCost(type, 0) });
  }
  for (const b of state.base.buildings) {
    const blocker = upgradeBlocker(state, b);
    const titan = upgradeCost(state, b).titan > state.res.titan;
    if ((blocker === null || blocker === 'cost') && !titan) list.push({ id: b.id, type: b.type, lvl: b.lvl, cost: buildCost(b.type, b.lvl) });
  }
  return list;
}

function choose(state, bot, rng) {
  const all = options(state).filter((o) => !bot.open || BUILDINGS[o.type].group !== 'defense');
  if (bot.random) {
    const affordable = all.filter((o) => o.cost <= state.res.alloy);
    return affordable.length ? affordable[rng.int(affordable.length)] : null;
  }
  const late = defenseLast(state);
  const rank = (o) => ORDER.indexOf(o.type);
  const fresh = all
    .filter((o) => o.id === undefined && (isLarge(o.type) || cells(state.base).some((c) => findAnchor(state.base, o.type, c.x, c.y))))
    .sort((a, b) => rank(a) - rank(b));
  if (fresh.length && !late(fresh[0])) return fresh[0];
  // Sonst die niedrigste Stufe zuerst, bei Gleichstand der Kern zuletzt.
  return all.sort((a, b) => late(a) - late(b) || a.lvl - b.lvl || (a.type === 'core') - (b.type === 'core') || rank(a) - rank(b))[0];
}

/** So viele unbekannte Kacheln liegen am Weg (grob abgetastet), bei Abwurfsonden ringsum. */
function unknownAlong(state, world, points) {
  let count = 0;
  const { fall, sight } = probeType(state);
  if (fall) {
    const [{ x, y }] = points;
    for (let dy = -sight; dy <= sight; dy += 4) {
      for (let dx = -sight; dx <= sight; dx += 4) if (x + dx >= 0 && x + dx < world.w && dx * dx + dy * dy <= sight * sight && !isKnown(state, world, x + dx, y + dy)) count++;
    }
    return count;
  }
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const steps = Math.ceil(pathLength([a, b]) / 4);
    for (let n = 1; n <= steps; n++) {
      const x = a.x + ((b.x - a.x) * n) / steps;
      const y = a.y + ((b.y - a.y) * n) / steps;
      for (const side of [-4, 0, 4]) if (x + side >= 0 && x + side < world.w && !isKnown(state, world, x + side, y)) count++;
    }
  }
  return count;
}

/** Ein zufälliger Weg, für Abwurfsonden eine zufällige Stelle auf gesehenem Land. */
function plan(state, world, home, rng) {
  const { probe: kind } = rulesOf(state);
  const spot = () => ({ x: 1 + rng.int(62), y: home.y - 60 + rng.int(121) });
  if (probeType(state).fall) {
    let at = spot();
    for (let n = 0; n < 50 && !isKnown(state, world, at.x, at.y); n++) at = spot();
    return { kind, points: [at, at], route: [at] };
  }
  const points = orderRoute(state, world, home, [spot(), spot()]);
  return { kind, points, route: points.slice(1) };
}

/**
 * Sonden: Stehende holt der Bot heim. Der Bauer probiert ein paar Wege und nimmt den mit dem meisten
 * Neuland, ohne bekannte Schussfelder. Der Chaot fliegt blind. Springt die Sonde, dann unter Beschuss.
 */
function explore(state, bot, rng, now) {
  const world = worldFor(state.seed);
  let next = state;
  for (const probe of state.probes) {
    if (canLeap(probe, now) && probeHits(next, world, probe, now).some((hits) => hits > 0)) {
      next = leapProbe(next, world, probe.id, now);
      continue;
    }
    // Eine Abwurfsonde kommt nicht heim, sie bleibt, bis sie gebraucht wird oder ihre Zeit um ist.
    const done = !typeOf(probe).fall && (now - probe.start) / stepMs(probe) >= pathLength(probe.points);
    if (done && !probe.returning) next = recallProbe(next, world, probe.id, now);
  }
  let sent = 0;
  while (freeProbes(next, now) && (!bot.random || !rng.int(4))) {
    const home = homeCentre(next, world);
    const danger = dangerFields(next, world, now);
    let best = null;
    for (let n = 0; n < (bot.random ? 1 : 12); n++) {
      const { kind, points, route } = plan(next, world, home, rng);
      if (!bot.random && routeDanger(world, points, danger, kind)) continue;
      if (probeBlocker(next, world, route, now)) continue;
      const gain = bot.random ? 1 : unknownAlong(next, world, points) / launchCost(next, routeTiles(points));
      if (gain > (best?.gain ?? 0)) best = { route, gain };
    }
    if (!best) break;
    next = startProbe(next, world, best.route, now);
    sent++;
  }
  return { state: next, sent };
}

/** Anteil gesehener Kacheln der Welt. */
export function knownShare(state) {
  const bytes = Object.values(state.known).flatMap((text) => [...atob(text)]);
  const bits = bytes.reduce((sum, c) => sum + c.charCodeAt(0).toString(2).replaceAll('0', '').length, 0);
  return bits / (worldFor(state.seed).w * worldFor(state.seed).h);
}

/** Stationen bauen, sobald erlaubt, Straße dazu, sonst die Station ausbauen. */
function outside(state, bot, rng, now) {
  let next = state;
  if (bot.random && rng.int(3)) return next;
  const world = worldFor(state.seed);
  const home = homeCentre(state, world);
  const distance = (l) => Math.abs(l.x - home.x) + Math.abs(deltaY(world, home.y, l.y));
  for (const station of next.stations) {
    if (!isLinked(next, station)) next = startRoad(next, station.id, [], now);
  }
  const open = lodesOf(world, next.seed)
    .filter((l) => l.key in next.found && stationBlocker(next, l) === null)
    .sort((a, b) => (a.kind === 'helium') - (b.kind === 'helium') || distance(a) - distance(b));
  // Nur was auch eine Straße bekommen kann.
  for (const lode of open) {
    const built = startStation(next, lode.key, now);
    if (planRoad(built, built.stations.at(-1))) {
      next = built;
      break;
    }
  }
  for (const station of next.stations) if (isConnected(next, station)) next = upgradeStation(next, station.id, now);
  return next;
}

/** Passende Stelle neben einer Station. */
function outpostSpot(state) {
  for (const station of state.stations) {
    for (let dy = -16; dy <= 16; dy += 2) {
      for (let dx = -16; dx <= 16; dx += 2) {
        const [x, y] = [station.x + dx, (station.y + dy + worldFor(state.seed).h) % worldFor(state.seed).h];
        const blocker = foundBlocker(state, x, y);
        if (blocker === null || blocker === 'cost') return { x, y, ready: blocker === null };
      }
    }
  }
  return null;
}

/**
 * Außenposten gründen, sobald erlaubt, anbinden und ausbauen. save: Die vernünftigen Bots sparen
 * dafür, sobald das Titan reicht.
 */
function outposts(state, bot, rng, now) {
  let next = state;
  let save = false;
  const founding = next.works.some((w) => w.kind === 'found');
  if (!founding && next.outposts.length < outpostLimit(next) && next.res.titan >= outpostCost(next).titan) {
    const spot = outpostSpot(next);
    if (spot?.ready) next = startFounding(next, spot.x, spot.y, now);
    else if (spot) save = !bot.random;
  }
  for (const outpost of next.outposts) {
    if (!isLinked(next, outpost)) next = startRoad(next, outpost.id, [], now);
    const post = () => next.outposts.find((o) => o.id === outpost.id);
    for (const type of OUTPOST_BUILDABLE) {
      const spot = post().tiles.map((_, i) => ({ x: i % 8, y: Math.floor(i / 8) })).find((c) => findAnchor(post(), type, c.x, c.y));
      if (spot) next = startBuild(next, type, spot.x, spot.y, now, outpost.id);
    }
    for (const b of post().buildings) next = startUpgrade(next, b.id, now);
  }
  return { state: next, save };
}

/**
 * Abwehr: Die vernünftigen Bots decken mit Straßentürmen die Wege, die noch durchkommen, und
 * schicken einen Trupp zu Schäden. Der Chaot setzt Türme irgendwohin, der Sparer keine.
 */
function defend(state, bot, rng, now) {
  let next = state;
  if (bot.reserve || (bot.random && rng.int(4))) return next;
  for (const key of bot.random ? [] : damagedPlaces(next)) next = sendRepair(next, key, now);
  const open = raidPlan(next).some((raid) => !raidOutlook(next, raid).holds);
  if (towerCount(next) >= towerLimit(next)) {
    // Kein Platz mehr für neue: den schwächsten ausbauen.
    const weakest = next.roadTowers.reduce((a, b) => (b.lvl < a?.lvl ? b : a), next.roadTowers[0]);
    return weakest && (open || bot.random) ? upgradeTower(next, weakest.id, now) : next;
  }
  const spots = bot.random ? towerSpots(next) : [];
  const spot = bot.random ? spots[rng.int(spots.length || 1)] : open ? bestTowerSpot(next) : null;
  if (spot !== null && spot !== undefined) next = startTower(next, spot, now);
  return next;
}

/** Straßen ausbauen: der Chaot irgendwann, die anderen nur, wenn danach noch reichlich Legierung bleibt. */
function pave(state, bot, rng, now) {
  if (bot.random && rng.int(4)) return state;
  const { w } = worldFor(state.seed);
  for (const target of [...state.stations, ...state.outposts]) {
    for (const [i] of roadLegs(state, target).map((leg) => leg.tiles)) {
      if (i === undefined) continue;
      const at = [i % w, Math.floor(i / w)];
      const { blocker, cost } = paveOffer(state, ...at);
      if (!blocker && (bot.random || state.res.alloy > cost.alloy * 4)) return startPaving(state, ...at, now);
    }
  }
  return state;
}

/** Ein Besuch: einsammeln und alle freien Trupps belegen, solange es reicht. */
function act(state, bot, rng, now) {
  let { state: next, merges } = mergeAll(collect(state), bot, rng, now);
  let started = 0;
  const explored = explore(next, bot, rng, now);
  next = explored.state;
  const before = next.works.length;
  next = outside(next, bot, rng, now);
  next = defend(next, bot, rng, now);
  next = pave(next, bot, rng, now);
  started += next.works.length - before;
  const posts = outposts(next, bot, rng, now);
  if (posts.state !== next) started++;
  next = posts.state;
  while (!posts.save && !crewBusy(next)) {
    // Kein Platz für ein großes Gebäude: umräumen.
    for (const big of ['depot', 'fabricator']) {
      if (buildBlocker(next, big, 0, 0) === 'space') next = makeRoom(next, big) ?? next;
    }
    const option = choose(next, bot, rng);
    // Fehlt nur Titan, wird etwas anderes gebaut (options() lässt den Kern dann weg).
    if (!option || option.cost > next.res.alloy) break;
    if (bot.reserve && option.lvl > 0 && next.res.alloy - option.cost < bot.reserve * capacity(next.base)) break;
    const before = next;
    next = option.id === undefined ? build(next, option.type, now, bot.random) : startUpgrade(next, option.id, now);
    if (next === before) break;
    started++;
  }
  if (bot.random && rng.int(20) === 0) {
    const b = next.base.buildings[rng.int(next.base.buildings.length)];
    next = moveBuilding(next, b.id, rng.int(next.base.w), rng.int(next.base.h));
  }
  next = fillQueue(next, bot, rng);
  let boosts = 0;
  for (const b of next.base.buildings) if (canBurst(next, b)) next = startBurst(next, b.id);
  // Gegenschlag auf jedes Nest, das durchkäme.
  for (const raid of raidPlan(next)) if (!raidOutlook(next, raid).holds) next = startSortie(next, siteOf(raid.nest), now);
  if (!bot.random || rng.int(2)) {
    const lit = ignite(next);
    if (lit !== next) boosts = 1;
    next = lit;
  }
  return { state: next, started, boosts, merges, sent: explored.sent };
}

function check(state) {
  for (const group of [state.res, state.pending]) {
    for (const [id, value] of Object.entries(group)) {
      if (!Number.isFinite(value) || value < 0) return `${id} ist ${value}`;
    }
  }
  return null;
}

const maxed = (state) => state.base.buildings.every((b) => b.lvl >= MAX_LEVEL);

/** open: Die Hauptbasis bekommt weder Türme noch Wachstube. */
export function play(name, seed, days, faction = FACTION_IDS[0], open = false) {
  const bot = { ...BOTS[name], open };
  const rng = createRng(seed);
  let state = { ...createState(seed, 0), faction };
  const result = { name, seed, rows: [], errors: [], gap: 0, visits: 0, short: 0, full: 0, hungry: 0, crewDay: {}, busy: 0, slots: 0, boosts: 0, queued: 0, merges: 0, sent: 0, lost: 0, raidsWon: 0, raidsLost: 0, homeWon: 0, homeLost: 0, raidTime: 0, cutTime: 0, output: 0 };
  let lastBuild = 0;
  let seenLoss = -1;
  let seenRaid = -1;

  for (let day = 0; day < days; day++) {
    const visits = day === 0 ? [[0, 20], ...bot.visits] : bot.visits;
    for (const [start, length] of visits) {
      for (let minute = start; minute < start + length; minute++) {
        const now = day * DAY + minute * MINUTE;
        // Die Abwesenheit ist ein einziges großes tick, so wird auch der Offline-Weg geprüft.
        const waiting = state.queue;
        const last = state.simTime;
        const under = raidsActive(state) && state.stations.length > 0;
        state = tick(state, now);
        // Gezählt wird, was die Wirtschaft rechnet, höchstens 12 Stunden je Abwesenheit.
        if (under) {
          const span = Math.min(state.simTime - last, 12 * 60 * MINUTE);
          result.raidTime += span;
          // Leistung der Stationen mit ihrer Straße, wie man sie beim Öffnen vorfindet.
          const outputs = state.stations.map((s) => lineOutput(state, s, `station:${s.id}`));
          result.output += (span * outputs.reduce((a, b) => a + b, 0)) / outputs.length;
        }
        for (const raid of state.raidLog.filter((r) => r.at > seenRaid && r.target.kind === 'base')) result[raid.holds ? 'homeWon' : 'homeLost']++;
        seenRaid = Math.max(seenRaid, ...state.raidLog.map((r) => r.at));
        if (state.raidNews) {
          result.raidsWon += state.raidNews.won + (state.raidNews.off ?? 0);
          result.raidsLost += state.raidNews.lost;
          state = { ...state, raidNews: null };
        }
        for (const cut of state.cuts) {
          const from = Math.max(cut.at, last);
          result.cutTime += Math.max(0, Math.min(cut.until, now) - from);
        }
        // Verluste zählen: jeder neue Absturz seit dem letzten Blick.
        result.lost += state.probeLosses.filter((l) => l.at > seenLoss).length;
        seenLoss = Math.max(seenLoss, ...state.probeLosses.map((l) => l.at));
        // Starts aus der Warteschlange zählen auch als Bauen, sonst sieht es nach Stillstand aus.
        for (const id of waiting.filter((other) => !state.queue.includes(other))) {
          const b = state.base.buildings.find((other) => other.id === id);
          const started = b.buildEnd === null ? now : b.buildEnd - b.buildMs;
          result.gap = Math.max(result.gap, started - lastBuild);
          lastBuild = Math.max(lastBuild, started);
          result.queued++;
        }
        if (minute === start) {
          result.visits++;
          if (state.people.hungry) result.hungry++;
          const statuses = [...buildingStatuses(state).values()];
          if (statuses.some((s) => s === 'energy' || s === 'water' || s === 'crystal')) result.short++;
          if (isFull(state, 'alloy')) result.full++;
        }
        result.busy += crewJobs(state).length;
        result.slots += crewSlots(state);
        const acted = act(state, bot, rng, now);
        state = acted.state;
        result.boosts += acted.boosts;
        result.sent += acted.sent;
        result.merges += acted.merges;
        if (acted.started) {
          result.gap = Math.max(result.gap, now - lastBuild);
          lastBuild = now;
        }
        const slots = crewSlots(state);
        if (slots > 1) result.crewDay[slots] ??= (now / DAY + 1).toFixed(1);
        const error = check(state);
        if (error && !result.errors.length) result.errors.push(`Tag ${day + 1}: ${error}`);
      }
    }
    state = tick(state, (day + 1) * DAY - MINUTE);
    if ([1, 2, 3, 5, 7, 10, 14, 21, 28].includes(day + 1)) {
      const levels = state.base.buildings.map((b) => b.lvl);
      const average = levels.reduce((a, b) => a + b, 0) / levels.length;
      result.rows.push(`T${day + 1}: Kern ${levels[0]}, ${levels.length} Geb., ø ${average.toFixed(1)}, ${state.people.staff}/${housing(state.base)} Leute, je Trupp ${teamSize(state)} (× ${teamTime(state).toFixed(2)})`);
    }
  }
  if (!maxed(state)) result.gap = Math.max(result.gap, days * DAY - lastBuild);
  if (result.gap >= DAY) result.errors.push(`${(result.gap / 3600000).toFixed(1)} h lang nichts gebaut`);
  result.never = BUILDABLE.filter((type) => !countOf(state.base, type));
  result.invested = state.base.buildings.reduce((sum, b) => {
    for (let lvl = 0; lvl < b.lvl; lvl++) sum += buildCost(b.type, lvl);
    return sum;
  }, 0);
  result.works = state.base.buildings.filter((b) => b.lvl > 0).reduce((sum, b, _, all) => sum + outputOf(state, `base:${b.id}`) / all.length, 0);
  result.merged = state.base.buildings.filter((b) => b.parts).map((b) => BUILDINGS[b.type].name);
  result.cooled = state.base.buildings.filter((b) => cooling(state.base, b) > 0).length;
  result.known = knownShare(state);
  result.posts = state.outposts.map((o) => `${o.buildings.map((b) => b.lvl).join('/')} Abwehr ${defense(state, o)} (${Math.round(supplyOf(state, o))} %)`);
  result.outer = `${state.stations.length} Stationen (Stufe ${state.stations.map((s) => s.lvl).join('/') || '-'}), Titan ${Math.round(state.res.titan)}, Helium ${Math.round(state.res.helium)}`;
  result.state = state;
  return result;
}
