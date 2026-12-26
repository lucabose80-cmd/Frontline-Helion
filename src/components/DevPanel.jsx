import { GLOW_MS, HOUR_MS, LIMITED, STREAK_STEPS, WAVE_ORDER } from '../game/balance.js';
import { moatTiles } from './moat.js';
import { buildableIn, buildingAt, cellFits, coreLevel, countLimit, countOf, dequeue, nearestAnchor, startBuild, unlockLevel } from '../game/build.js';
import { MAX_LEVEL, RECIPES, buildingName } from '../game/buildings.js';
import { cancelClearingAt } from '../game/clearing.js';
import { rulesOf } from '../game/factions.js';
import { parseSave, serialize } from '../game/save.js';
import { startQueued } from '../game/crews.js';
import { housing } from '../game/people.js';
import { mergeBuildings, mergeOptions } from '../game/merge.js';
import { activeCoil, capacity, coilCapacity, limitOf } from '../game/economy.js';
import { stepMs } from '../game/flight.js';
import { probeAtBoss, wakeBoss } from './devBoss.js';
import { routeTiles } from '../game/probes.js';
import { aiHomes, revealRect } from '../game/sight.js';
import { lodesOf } from '../game/lodes.js';
import { outerCap, startRoad, startStation, stationAt, stationBlocker } from '../game/stations.js';
import { conditionOf, roadKey } from '../game/condition.js';
import { homeRaid, isAway } from '../game/homeguard.js';
import { HOME } from '../game/places.js';
import { broodOf, everyOf } from '../game/nests.js';
import { bestHomeSpot, bestTowerSpot, raidCore, raidOutlook, raidPlan, strike, walkMs, waveOf } from '../game/raiders.js';
import { startTower, towerSpots } from '../game/towers.js';
import { activeCuts, isLinked, roadTiles, roadWay, segmentTile } from '../game/roads.js';
import { pave, ROAD_MAX_LEVEL, stretchLevel } from '../game/paving.js';
import { placeRecipe } from './devRecipes.js';
import { foundBlocker, outpostCore, outpostCost, outpostLimit, startFounding } from '../game/outposts.js';
import { distance, homePlot, worldFor } from '../game/sight.js';
import { addResources, createResources, RESOURCES } from '../game/resources.js';
import { createPending, startKnown } from '../game/state.js';
import { finishBuild, finishClearing, shiftTime, tick } from '../game/time.js';
import { skipHours } from '../game/away.js';
import { nextLook } from '../render/stages.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { marchLeft } from '../render/effects/sortieFight.js';
import { ChipSheet } from './Sheet.jsx';
import { newColony } from './useGame.js';

const GIFT = Object.fromEntries(RESOURCES.map(({ id }) => [id, 1000]));

function fillStore(state) {
  const cap = capacity(state.base);
  const res = { ...state.res };
  for (const id of LIMITED) res[id] = Math.max(res[id], cap);
  for (const id of ['titan', 'helium']) res[id] = Math.max(res[id], outerCap(state));
  return { ...state, res, pending: createPending() };
}

/** Lager halb voll und Ausgang leer: So sieht man, was dazukommt. */
function halveStore(state) {
  const res = { ...state.res };
  for (const id of [...LIMITED, 'titan', 'helium']) res[id] = limitOf(state, id) / 2;
  return { ...state, res, pending: createPending() };
}

/** Ein Bau auf Kosten des Test-Modus. Das eigene Lager bleibt, sonst stünde danach die Produktion still. */
function gratis(state, change) {
  const { alloy, titan } = state.res;
  const rich = { ...state, res: { ...state.res, alloy: alloy + 5000, titan: titan + 500 } };
  const next = change(rich);
  return next === rich ? state : { ...next, res: { ...next.res, alloy, titan } };
}

/** Alle Fundstellen als entdeckt, wie nach einem Sondenflug darüber. */
function revealLodes(state, world, now) {
  const known = lodesOf(world, state.seed).reduce((all, l) => revealRect(all, world, { x: l.x, y: l.y, w: 3, h: 3 }), state.known);
  return tick({ ...state, known }, now);
}

/**
 * Kern mindestens 5, Lager voll, die nächste passende Stelle aufdecken und dort sofort gründen, mit
 * gap Kacheln Abstand zu anderen Außenposten.
 */
function foundNow(state, world, now, gap = 0) {
  let next = state;
  while (coreLevel(next.base) < outpostCore(next)) next = raiseCore(next);
  if (next.outposts.length >= outpostLimit(next)) return next;
  const cost = outpostCost(next);
  next = { ...next, res: { ...next.res, alloy: next.res.alloy + cost.alloy, titan: next.res.titan + cost.titan } };
  const home = homePlot(next, world);
  const spots = [];
  for (let y = 0; y < world.h; y += 2) for (let x = 0; x + 8 <= world.w; x += 2) spots.push({ x, y });
  spots.sort((a, b) => distance(world, home, a) - distance(world, home, b));
  const known = next.known;
  for (const { x, y } of spots) {
    if (next.outposts.some((o) => distance(world, o, { x, y, w: 8, h: 8 }) < gap)) continue;
    const seen = { ...next, known: revealRect(known, world, { x, y, w: 8, h: 8 }) };
    // Beschäftigte Trupps stören im Test-Modus nicht.
    const blocker = foundBlocker(seen, x, y);
    if (blocker === 'busy') return state;
    if (blocker === null) return finishBuild(startFounding(seen, x, y, now), now);
  }
  return state;
}

/** Basis, zwei Außenposten und eine Titanmine als Kette, jede Straße geht vom vorigen Ort aus. */
function relayNow(state, world, now) {
  let next = revealAll({ ...clearOutside(state), res: { ...state.res } }, world);
  while (outpostLimit(next) < 2) next = raiseCore(next);
  next = foundNow(foundNow(next, world, now), world, now, 14);
  if (next.outposts.length < 2) return state;
  const [near, far] = next.outposts;
  next = finishBuild(gratis(next, (s) => startRoad(s, near.id, [], now)), now);
  next = finishBuild(gratis(next, (s) => startRoad(s, far.id, [], now, near.id)), now);
  const lode = lodesOf(world, next.seed)
    .filter((l) => l.kind === 'titan' && stationBlocker(next, l) === null)
    .sort((a, b) => distance(world, far, a) - distance(world, far, b))[0];
  if (!lode) return next;
  next = finishBuild(gratis(next, (s) => startStation(s, lode.key, now)), now);
  return finishBuild(gratis(next, (s) => startRoad(s, stationAt(next, lode.key).id, [], now, far.id)), now);
}

/** Wachen tun sofort, was eingestellt ist, statt nach 5 min. */
const guardsNow = (state) => ({
  ...state,
  outposts: state.outposts.map((o) => ({ ...o, buildings: o.buildings.map((b) => (b.dutyAt || b.beatAt ? { ...b, dutyAt: 0, beatAt: 0 } : b)) })),
});

/** Nächster Überfall kommt in höchstens 80 s an. Hebt dafür den Kern. */
function raidNow(state) {
  let next = { ...state, raidPeace: 0 };
  while (coreLevel(next.base) < raidCore(next)) next = raiseCore(next);
  const [raid] = raidPlan(next);
  if (!raid) return next;
  return { ...next, raids: { ...next.raids, [raid.nest]: next.simTime + 80000 - walkMs(raid) }, raidWarned: {} };
}

/** Alle Überfälle treffen in 25 Minuten ein: Die Warnung erscheint. */
function warnNow(state) {
  const next = raidNow(state);
  return { ...next, raids: Object.fromEntries(raidPlan(next).map((raid) => [raid.nest, next.simTime + 25 * 60000 - walkMs(raid)])) };
}

/** Hebt den Kern, bis die Hauptbasis angegriffen wird, stellt etwas zum Angreifen hin und holt die Wachen vom Gegenschlag heim. */
function homeTarget(state) {
  let next = { ...state, raidPeace: 0, sorties: state.sorties.filter((s) => !isAway(state, s.house)) };
  while (coreLevel(next.base) < raidCore(next)) next = raiseCore(next);
  return homeRaid(next) ? next : placeRecipe(next, 'arcology');
}

/** Das Nest greift die Hauptbasis in lead ms an. */
function homeAttack(state, lead) {
  const next = homeTarget(state);
  const raid = homeRaid(next);
  return raid ? { ...next, raids: { ...next.raids, [raid.nest]: next.simTime + lead - walkMs(raid) }, raidWarned: {} } : next;
}

/** Das Nest, das die Hauptbasis angreift, bricht in gut 2 min auf: Bis dahin sammelt sich das Rudel. */
function packGathers(state, horde = false) {
  const next = homeTarget(state);
  const raid = homeRaid(next);
  if (!raid) return next;
  const wave = waveAt(next, raid.nest, horde ? HORDE : PACK);
  return { ...next, raids: { ...next.raids, [raid.nest]: next.simTime + 125000 }, raidWaves: { ...next.raidWaves, [raid.nest]: wave }, raidWarned: {} };
}

/** Aus dem Nest, das die Hauptbasis angreift, ist vor einer Minute alles aufgebrochen: Es ist leer. */
function nestEmpty(state) {
  const next = homeTarget(state);
  const raid = homeRaid(next);
  if (!raid) return next;
  return {
    ...next,
    raids: { ...next.raids, [raid.nest]: next.simTime - 60000 + everyOf(next, raid.nest) },
    raidWaves: { ...next.raidWaves, [raid.nest]: Math.max(1, next.raidWaves[raid.nest] ?? 0) },
    raidWarned: {},
  };
}

/** Türme an den besten Stellen bis zur Höchstzahl und eine Wachstube, alles eine Stufe unter dem Kern. */
function homeTowers(state) {
  let next = homeTarget(state);
  const lvl = coreLevel(next.base) - 1;
  const add = (type, { x, y }) => {
    const { base } = next;
    next = { ...next, base: { ...base, nextId: base.nextId + 1, buildings: [...base.buildings, { id: base.nextId, type, x, y, lvl, buildEnd: null, crew: null }] } };
  };
  const missing = (type) => buildableIn(HOME, next).includes(type) && countOf(next.base, type) < countLimit(type, next.base, next);
  while (missing('plasma')) {
    const spot = bestHomeSpot(next);
    if (!spot) break;
    add('plasma', spot);
  }
  const spot = missing('guard') && nearestAnchor(next.base, 'guard', 5, 7);
  if (spot) add('guard', spot);
  return next;
}

/**
 * Ein Stand wie aus 0.6.65 mit kleinen Türmen (1 × 1), durch dieselbe Übernahme geladen wie ein alter
 * Spielstand: voll ausgestattet und einer noch im Bau. Ersetzt die großen Türme.
 */
function oldTowers(state, now) {
  let next = homeTarget(state);
  // Ab Kern 9 standen am meisten Türme, so sieht man die Übernahme am besten.
  while (coreLevel(next.base) < 9) next = raiseCore(next);
  const core = coreLevel(next.base);
  const lvl = Math.max(1, core - 1);
  const count = Math.ceil(2 * (1 + Math.floor(core / 3)) * rulesOf(next).towers);
  let base = { ...next.base, buildings: next.base.buildings.filter((b) => b.type !== 'plasma') };
  const free = [];
  for (let y = 0; y < base.h; y++) for (let x = 0; x < base.w; x++) if (cellFits(base, 'plasma', x, y)) free.push({ x, y });
  // Am Rand zuerst, gleichmäßig verteilt.
  const edge = free.filter(({ x, y }) => x < 2 || y < 2 || x >= base.w - 2 || y >= base.h - 2);
  const pool = edge.length > count ? edge : free;
  const spots = Array.from({ length: Math.min(count + 1, pool.length) }, (_, n) => pool[Math.floor((n * pool.length) / (count + 1))]);
  const towers = spots.map((spot, n) => ({
    id: base.nextId + n,
    type: 'plasma',
    ...spot,
    lvl: n < count ? lvl : 0,
    buildEnd: n < count ? null : now + 600000,
    crew: n < count ? null : 0,
  }));
  base = { ...base, nextId: base.nextId + towers.length, buildings: [...base.buildings, ...towers] };
  // Außenposten bekommen wieder vier kleine Geschütztürme.
  let id = base.nextId;
  const outposts = next.outposts.map((post) => {
    const rest = post.buildings.filter((b) => b.type !== 'turret');
    const level = coreLevel(post);
    const guns = [[0, 0], [7, 0], [0, 7], [7, 7]]
      .filter(([x, y]) => cellFits({ ...post, buildings: rest }, 'turret', x, y))
      .map(([x, y]) => ({ id: id++, type: 'turret', x, y, lvl: level, buildEnd: null, crew: null }));
    return { ...post, buildings: [...rest, ...guns] };
  });
  return parseSave(serialize({ ...next, v: 18, base: { ...base, nextId: id }, outposts, notice: null })) ?? state;
}

/** Alles für einen Gegenschlag: ausgeruhte Wachstube, bekannte Nester, Überfälle erst in zwei Stunden. */
function sortieReady(state, world) {
  const housed = homeRaid(state) && state.base.buildings.some((b) => b.type === 'guard' && b.lvl > 0);
  const next = { ...(housed ? homeTarget(state) : homeTowers(state)), sorties: [] };
  const plan = raidPlan(next);
  const known = plan.reduce((all, { tiles: [i] }) => revealRect(all, world, { x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }), next.known);
  return { ...next, known, raids: Object.fromEntries(plan.map(({ nest }) => [nest, next.simTime + 2 * HOUR_MS])), raidWarned: {} };
}

const [PACK, HORDE] = [1, 2]; // Nummern in WAVES
/** Zählerstand, bei dem dieses Nest als Nächstes diese Welle schickt. */
const waveAt = (state, nest, wave) => WAVE_ORDER.findIndex((_, n) => waveOf({ ...state, raidWaves: { [nest]: n } }, nest) === wave);

/**
 * Ein Überfall zum Ansehen: Außenposten mit Straße, Geschütze, Wachstube und Straßenturm dazu,
 * dann ist eben einer vorbei. Vorhandenes bleibt stehen. Mit horde kommt die stärkste Welle.
 */
function raidShow(state, world, now, horde = false, atTower = false) {
  let next = state.outposts.length ? state : foundNow(state, world, now);
  if (!next.outposts.length) return state;
  const { id } = next.outposts[0];
  const step = (change) => {
    const made = gratis(next, change);
    if (made === next) return false;
    next = finishBuild(made, now);
    return true;
  };
  if (!isLinked(next, next.outposts[0])) step((s) => startRoad(s, id, [], now));
  for (const type of ['turret', 'guard']) {
    if (!buildableIn(id, next).includes(type)) continue;
    const missing = Math.min(type === 'turret' ? 2 : 1, countLimit(type, next.outposts[0], next)) - next.outposts[0].buildings.filter((b) => b.type === type).length;
    for (let n = 0; n < missing; n++) {
      for (let i = 0; i < 64; i++) if (step((s) => startBuild(s, type, 7 - (i % 8), i >> 3, now, id))) break;
    }
  }
  next = { ...next, supply: { ...next.supply, [id]: 100 } };
  const spot = next.roadTowers.length ? null : bestTowerSpot(next);
  if (spot !== null) step((s) => startTower(s, spot, now));
  const outer = () => raidPlan(next).filter(({ target }) => target.kind !== 'base');
  const fires = (raid) => raidOutlook(next, raid).shooters.flat().some((d) => d.kind === 'tower');
  // Für den Straßenturm: Schießt er auf keinen Weg, kommt er auf den ersten Platz, von dem aus er es tut.
  if (atTower && !outer().some(fires)) {
    const before = next;
    for (const i of towerSpots(before)) {
      next = { ...before, roadTowers: [] };
      if (step((s) => startTower(s, i, now)) && outer().some(fires)) break;
      next = before;
    }
  }
  const raids = atTower ? outer().filter(fires) : outer();
  next = { ...next, raidWaves: { ...next.raidWaves, ...Object.fromEntries(raids.map(({ nest }) => [nest, waveAt(next, nest, horde ? HORDE : PACK)])) } };
  // Der Überfall mit den meisten Arten von Verteidigern, bei einer Horde lieber einer, der durchkommt.
  const rank = (raid) => {
    const { shooters, holds } = raidOutlook(next, raid);
    const guns = shooters.flat();
    return guns.length + 100 * new Set(guns.map((d) => d.kind)).size + (horde && !holds ? 1000 : 0);
  };
  const [raid] = raids.sort((a, b) => rank(b) - rank(a));
  if (!raid) return next;
  if (atTower) {
    // Nur dieser Überfall soll zum Abspielen dastehen: Alle anderen Nester warten, alte Rückblicke gelten als angesehen.
    const later = Object.fromEntries(raidPlan(next).map(({ nest }) => [nest, next.simTime + 24 * 3600000]));
    next = { ...next, raids: { ...next.raids, ...later }, raidLog: next.raidLog.map((entry) => ({ ...entry, seen: true })), raidNews: null };
  }
  return shiftTime({ ...next, raidPeace: 0, raids: { ...next.raids, [raid.nest]: next.simTime + 30000 - walkMs(raid) } }, 60000, now);
}

/** Ein Angriff auf die Hauptbasis ist eben vorbei und lässt sich abspielen. */
function homeShow(state, now, horde = false) {
  let next = homeAttack(state, 30000);
  const raid = homeRaid(next);
  if (!raid) return next;
  if (horde) next = { ...next, raidWaves: { ...next.raidWaves, [raid.nest]: waveAt(next, raid.nest, HORDE) } };
  return shiftTime(next, 60000, now);
}

/** Straße (Mitte des Wegs zur ersten angebundenen Stelle) oder Station treffen lassen. */
function hit(state, kind) {
  const world = worldFor(state.seed);
  const next = { ...state };
  if (kind === 'station') {
    const station = state.stations.find((s) => s.lvl > 0);
    if (station) strike(next, { kind, id: station.id }, state.simTime, 'dev');
    return next;
  }
  const ways = [...state.stations, ...state.outposts].map((t) => roadWay(state, t)).filter((way) => way.length);
  const way = ways[0] ?? roadTiles(world, state.roads);
  if (way.length) strike(next, { kind, ...segmentTile(world, way[way.length >> 1]) }, state.simTime, 'dev');
  return next;
}

/** Straße so lange treffen, bis nichts mehr durchkommt. */
function cutRoad(state) {
  let next = state;
  for (let n = 0; n < 10 && !activeCuts(next).some((c) => c.kind === 'road'); n++) next = hit(next, 'road');
  return next;
}

/** Alles, was kaputtgehen kann, verliert 30 Punkte, auch die Hauptbasis. */
function damageAll(state) {
  const world = worldFor(state.seed);
  const keys = [
    ...roadTiles(world, state.roads).map((i) => roadKey(segmentTile(world, i))),
    ...state.stations.filter((s) => s.lvl > 0).map((s) => `station:${s.id}`),
    ...state.roadTowers.map((t) => `tower:${t.id}`),
    ...state.outposts.flatMap((o) => o.buildings.filter((b) => b.lvl > 0).map((b) => `post:${b.id}`)),
    ...state.base.buildings.filter((b) => b.lvl > 0).map((b) => `base:${b.id}`),
  ];
  return { ...state, wear: Object.fromEntries(keys.map((key) => [key, Math.max(0, conditionOf(state, key) - 30)])) };
}

/** Alles heil, keine Unterbrechung mehr. */
/**
 * Ein Wassergraben mit einer Lücke rund um die Gebäude, damit man sieht, dass niemand hindurchläuft. Reißt die
 * Plasmatürme ab. „Gelände zurücksetzen“ nimmt das Wasser wieder weg.
 */
function moat(state) {
  const next = homeTarget(resetTerrain(state));
  // Ohne Plasmatürme kommt die Horde bis in die Basis und muss sich den Weg am Wasser vorbei suchen.
  const base = { ...next.base, buildings: next.base.buildings.filter((b) => b.type !== 'plasma') };
  return { ...next, base: { ...base, tiles: moatTiles(base) } };
}

/** Setzt jede Wache, die zu einem Nest unterwegs ist, gleich ans Ziel. */
function sortieArrive(state, world, now) {
  return {
    ...state,
    sorties: state.sorties.map((s) => {
      const skip = marchLeft(state, world, s, now);
      return skip ? { ...s, start: s.start - Math.ceil(skip) - 2000 } : s;
    }),
  };
}

/** Gelände wie am Anfang. Kacheln, auf denen etwas steht, bleiben, wie sie sind. */
function resetTerrain(state) {
  const cleared = [state.base, ...state.outposts].reduce((next, _, n) => cancelClearingAt(next, n ? state.outposts[n - 1].id : 0), state);
  const reset = (place) => ({
    ...place,
    tiles: place.tiles.map(({ was, dug, ...tile }, i) =>
      was === undefined || buildingAt(place, i % place.w, Math.floor(i / place.w)) ? place.tiles[i] : { ...tile, t: was },
    ),
  });
  return { ...cleared, base: reset(cleared.base), outposts: cleared.outposts.map(reset) };
}

const repairAll = (state) => ({ ...state, wear: {}, cuts: [], works: state.works.filter((w) => w.kind !== 'repair') });

const supplyAt = (percent) => (state) => ({ ...state, supply: Object.fromEntries(state.outposts.map((o) => [o.id, percent])) });

/** Stationen, Straßen und Aufträge draußen ohne Rückgabe entfernen. */
function clearOutside(state) {
  const next = { ...state, stations: [], works: [], roads: {}, paved: [{}, {}], outposts: [], supply: {}, roadTowers: [], cuts: [], wear: {}, raids: {}, raidNews: null, raidLog: [], raidWarned: {}, raidWaves: {} };
  startQueued(next, next.lastTick);
  return next;
}

/** Kern eine Stufe höher, ohne Kosten und Bauzeit. */
function raiseCore(state) {
  // Ein eingereihter Kern käme sonst mit falschem Preis zurück.
  const core = state.base.buildings.find((b) => b.type === 'core');
  const free = dequeue(state, core.id);
  const buildings = free.base.buildings.map((b) =>
    b.type === 'core' ? { ...b, lvl: Math.min(MAX_LEVEL, b.lvl + 1), buildEnd: null, crew: null } : b,
  );
  const next = { ...free, base: { ...free.base, buildings } };
  // Neue oder frei gewordene Trupps greifen sofort in die Warteschlange.
  startQueued(next, next.lastTick);
  return next;
}

/** Alle Straßen eine Stufe höher, nach der letzten wieder Stufe 1. */
function nextRoads(state) {
  const tiles = roadTiles(worldFor(state.seed), state.roads);
  const lvl = stretchLevel(state, tiles) + 1;
  return lvl > ROAD_MAX_LEVEL ? [{}, {}] : pave(state, tiles, lvl);
}

/** Alles, was Stufen hat, springt zum nächsten Aussehen, nach dem letzten wieder zum ersten. */
function nextLooks(state) {
  const up = (type) => (b) => (b.lvl === 0 ? b : { ...b, lvl: nextLook(type ?? b.type, b.lvl) ?? 1 });
  const base = clearQueue(state);
  return {
    ...base,
    base: { ...base.base, buildings: base.base.buildings.map(up()) },
    outposts: base.outposts.map((o) => ({ ...o, buildings: o.buildings.map(up()) })),
    // Türme und Stationen wechseln bei denselben Stufen wie ein Geschützturm.
    roadTowers: base.roadTowers.map(up('turret')),
    stations: base.stations.map(up('turret')),
    paved: nextRoads(base),
  };
}

function fillCoil(state) {
  const coil = activeCoil(state.base);
  return coil ? { ...state, charge: coilCapacity(state, coil) } : state;
}

/** Zähler der Großschmelzen setzen. */
function meltState(state, counters) {
  return { ...state, base: { ...state.base, buildings: state.base.buildings.map((b) => (b.type === 'megasmelter' ? { ...b, ...counters } : b)) } };
}

function probeArrives(state, now) {
  const probes = state.probes.map((p) => ({ ...p, start: Math.min(p.start, now - routeTiles(p.points) * stepMs(p)) }));
  return tick({ ...state, probes }, now);
}

function revealAll(state, world) {
  const known = revealRect(state.known, world, { x: 0, y: 0, w: world.w, h: world.h });
  const seen = Object.fromEntries(aiHomes(state.seed).map((i) => [i, state.lastTick]));
  // Ohne "gefunden"-Meldung, die läge sonst über der Karte.
  const found = Object.fromEntries(lodesOf(world, state.seed).map((l) => [l.key, false]));
  return { ...state, known, seen, found };
}

function darkAgain(state) {
  return clearOutside({ ...state, known: startKnown(state.seed), seen: {}, found: {}, probes: [], probeReady: [], probeLosses: [] });
}

/** Alle Einträge herausnehmen, mit Rückgabe. */
function clearQueue(state) {
  return state.queue.reduce(dequeue, state);
}

/** Teile eines Rezepts hinstellen, vorher den Kern so weit heben, wie es dafür braucht. */
function prepare(state, type) {
  let next = state;
  while (coreLevel(next.base) < unlockLevel(type)) next = raiseCore(next);
  return placeRecipe(next, type);
}

/** Alle drei Kombi-Gebäude fertig verschmolzen, mit voller Spule: So sieht man ihre Effekte sofort. */
function showEffects(state, now) {
  let next = state;
  for (const type of RECIPES) {
    if (next.base.buildings.some((b) => b.type === type)) continue;
    next = prepare(next, type);
    const option = mergeOptions(next).find((o) => o.type === type && o.ready);
    if (option) next = finishBuild(mergeBuildings(next, type, option.ids, now), now);
  }
  // Halb volle Lager, damit die Anlagen laufen.
  const half = Object.fromEntries(Object.keys(createResources()).map((id) => [id, LIMITED.includes(id) ? capacity(next.base) / 2 : next.res[id]]));
  return fillCoil({ ...next, res: half, pending: createPending(), boostUntil: 0 });
}

/** Test-Modus (?dev=1). Jede neue Funktion bekommt hier einen Schalter. */
export function DevPanel({ world, state, setState, devView, onDevView, showFps, docked, onDock, onFps, onSpot, onRandomSpot, figureSettings, onDemo, hint, colony }) {
  const { figures, toggleFrozen, toggleMany, togglePlainBuildings, togglePlainGround, toggleStillBuildings, toggleLight } = figureSettings;
  // Zum Zuschauen muss das Sheet zu sein.
  const watch = (e) => {
    e.target.closest('dialog').close();
    onDemo();
  };
  return (
    <ChipSheet label="Test-Modus" title="Test-Modus" className="chip--dev">
      {hint}
      <div className="button-grid">
        <button type="button" onClick={() => setState((s) => ({ ...s, res: addResources(s.res, GIFT) }))}>
          +1000 je Ressource
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, res: createResources(), pending: createPending() }))}>
          Ressourcen leeren
        </button>
        <button type="button" onClick={() => setState((s) => finishBuild(s, Date.now()))}>
          Bau sofort fertig
        </button>
        <button type="button" onClick={() => setState((s) => finishClearing(s, Date.now()))}>
          Räumen sofort fertig
        </button>
        <button type="button" onClick={() => setState(resetTerrain)}>
          Gelände zurücksetzen
        </button>
        <button type="button" onClick={() => setState(moat)}>
          Wassergraben
        </button>
        <button type="button" onClick={() => setState((s) => skipHours(s, 1, Date.now()))}>
          1 Stunde weg
        </button>
        <button type="button" onClick={() => setState((s) => skipHours(s, 8, Date.now()))}>
          8 Stunden weg
        </button>
        <button type="button" onClick={() => setState((s) => skipHours(s, 12, Date.now()))}>
          12 Stunden weg
        </button>
        <button type="button" onClick={() => setState((s) => revealLodes(s, world, Date.now()))}>
          Fundstellen aufdecken
        </button>
        <button type="button" onClick={() => setState((s) => foundNow(s, world, Date.now()))}>
          Außenposten sofort
        </button>
        <button type="button" onClick={() => setState((s) => relayNow(s, world, Date.now()))}>
          Versorgungskette
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, outposts: [], supply: {}, works: s.works.filter((w) => w.kind !== 'found'), cuts: s.cuts.filter((c) => c.kind !== 'outpost') }))}>
          Außenposten entfernen
        </button>
        <button type="button" onClick={() => setState(supplyAt(60))}>
          Versorgung 60 %
        </button>
        <button type="button" onClick={() => setState(supplyAt(30))}>
          Versorgung 30 %
        </button>
        <button type="button" onClick={() => setState(guardsNow)}>
          Wachen sofort
        </button>
        <button type="button" onClick={() => setState(raidNow)}>
          Streuner jetzt
        </button>
        <button type="button" onClick={() => setState(warnNow)}>
          Überfall in 25 min
        </button>
        <button type="button" onClick={() => setState((s) => raidShow(s, world, Date.now()))}>
          Überfall zum Ansehen
        </button>
        <button type="button" onClick={() => setState((s) => raidShow(s, world, Date.now(), true))}>
          Horde zum Ansehen
        </button>
        <button type="button" onClick={() => setState((s) => raidShow(s, world, Date.now(), false, true))}>
          Straßenturm-Überfall
        </button>
        <button type="button" onClick={() => setState(homeTowers)}>
          Türme sofort
        </button>
        <button type="button" onClick={() => setState((s) => oldTowers(s, Date.now()))}>
          Alte Türme laden
        </button>
        <button type="button" onClick={() => setState((s) => homeAttack(s, 80000))}>
          Nest greift Basis an
        </button>
        <button type="button" onClick={() => setState((s) => homeShow(s, Date.now()))}>
          Basisangriff ansehen
        </button>
        <button type="button" onClick={() => setState((s) => homeShow(s, Date.now(), true))}>
          Horde auf Basis ansehen
        </button>
        <button type="button" onClick={() => setState((s) => hit(s, 'road'))}>
          Straße beschädigen
        </button>
        <button type="button" onClick={() => setState(cutRoad)}>
          Straße unterbrechen
        </button>
        <button type="button" onClick={() => setState((s) => hit(s, 'station'))}>
          Station beschädigen
        </button>
        <button type="button" onClick={() => setState(damageAll)}>
          Alles beschädigen
        </button>
        <button type="button" onClick={() => setState(repairAll)}>
          Alles reparieren
        </button>
        <button type="button" onClick={() => setState(clearOutside)}>
          Draußen abreißen
        </button>
        <button type="button" onClick={() => setState(fillStore)}>
          Lager füllen
        </button>
        <button type="button" onClick={() => setState(halveStore)}>
          Lager halb voll
        </button>
        <button type="button" onClick={() => setState(raiseCore)}>
          Kern +1 Stufe
        </button>
        <button type="button" onClick={() => setState(nextLooks)}>
          Alles: nächstes Aussehen
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, people: { ...s.people, staff: s.people.staff + 5 } }))}>
          +5 Leute
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, people: { ...s.people, staff: Math.max(s.people.staff, housing(s.base)) } }))}>
          Wohnplätze füllen
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, res: { ...s.res, food: 0 } }))}>
          Nahrung leer
        </button>
        <button type="button" aria-pressed={Boolean(state.blackout)} onClick={() => setState((s) => ({ ...s, blackout: !s.blackout, res: s.blackout ? s.res : { ...s.res, energy: 0 } }))}>
          Stromausfall
        </button>
        <button type="button" onClick={() => setState(fillCoil)}>
          Spule voll laden
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, boostUntil: 0 }))}>
          Zündung beenden
        </button>
        <button type="button" onClick={() => setState((s) => meltState(s, { burstMs: 0, glowMs: GLOW_MS, streakMs: STREAK_STEPS * HOUR_MS }))}>
          Großschmelze aufladen
        </button>
        <button type="button" onClick={() => setState((s) => sortieReady(s, world))}>
          Gegenschlag bereit
        </button>
        <button type="button" onClick={() => setState((s) => sortieArrive(s, world, Date.now()))}>
          Wache ist am Nest
        </button>
        <button type="button" onClick={() => setState(clearQueue)}>
          Reihe leeren
        </button>
        <button type="button" onClick={() => setState((s) => revealAll(s, world))}>
          Alles aufdecken
        </button>
        <button type="button" onClick={() => setState(darkAgain)}>
          Karte wieder dunkel
        </button>
        <button type="button" onClick={() => setState((s) => probeArrives(s, Date.now()))}>
          Sonde sofort am Ziel
        </button>
        <button type="button" aria-pressed={Boolean(state.immortal)} onClick={() => setState((s) => ({ ...s, immortal: !s.immortal }))}>
          Sonde unverwundbar
        </button>
        <button type="button" aria-pressed={devView.fields} onClick={() => onDevView('fields')}>
          Schussfelder zeigen
        </button>
        <button type="button" aria-pressed={devView.sight} onClick={() => onDevView('sight')}>
          Alles in Sicht
        </button>
        <button type="button" aria-pressed={docked} onClick={onDock}>
          {docked ? 'Segment abdocken' : 'Segment andocken'}
        </button>
        <button type="button" disabled={state.trial} onClick={() => setState(newColony())}>
          Neue Kolonie
        </button>
        <button type="button" onClick={() => onSpot('boss')}>
          Zum nächsten Boss
        </button>
        <button type="button" onClick={() => onSpot('boss', null, wakeBoss)}>
          Boss wecken
        </button>
        <button type="button" onClick={() => onSpot('boss', null, probeAtBoss)}>
          Sonde zum Boss
        </button>
        <button type="button" onClick={() => onSpot('nest')}>
          Zum nächsten Nest
        </button>
        {['Zum Insekten-Nest', 'Zum Bestien-Nest'].map((name, brood) => (
          <button key={name} type="button" onClick={() => onSpot('nest', (s) => broodOf(s.key) === brood)}>
            {name}
          </button>
        ))}
        {[['Rudel sammelt sich', packGathers], ['Horde sammelt sich', (s) => packGathers(s, true)], ['Nest gerade leer', nestEmpty]].map(([name, change]) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setState((s) => change(s));
              onSpot('nest', homeRaid(homeTarget(state))?.nest.replace('home/', ''));
            }}
          >
            {name}
          </button>
        ))}
        <button type="button" onClick={onRandomSpot}>
          Zu zufälliger Stelle
        </button>
        <button type="button" aria-pressed={showFps} onClick={onFps}>
          Bildrate {showFps ? 'ausblenden' : 'anzeigen'}
        </button>
        <button type="button" aria-pressed={figures.frozen} onClick={toggleFrozen}>
          Figuren {figures.frozen ? 'weiterlaufen' : 'einfrieren'}
        </button>
        <button type="button" aria-pressed={figures.plainGround} onClick={togglePlainGround}>
          Alter Boden
        </button>
        <button type="button" aria-pressed={figures.stillBuildings} onClick={toggleStillBuildings}>
          Ohne Gebäude-Effekte
        </button>
        <button type="button" aria-pressed={figures.lightOff} onClick={toggleLight}>
          Ohne Licht
        </button>
        <button type="button" aria-pressed={figures.plainBuildings} onClick={togglePlainBuildings}>
          Einfache Bauten
        </button>
        <button type="button" onClick={toggleMany}>
          {figures.limit > 24 ? '24 Figuren' : '100 Figuren'}
        </button>
        <button type="button" disabled={!figures.shown} onClick={watch}>
          Kampf vorführen
        </button>
      </div>
      <h2 className="dev-head">Probekolonie Ferron</h2>
      <p className="muted">Eigene Kolonie mit Ferrons Regeln, neben deiner Basis. Deine Basis bleibt, wie sie ist.</p>
      <div className="button-grid">
        <button type="button" disabled={state.trial} onClick={colony.start}>
          Probekolonie Ferron starten
        </button>
        <button type="button" disabled={!state.trial} onClick={colony.leave}>
          Zurück zur eigenen Basis
        </button>
        <button type="button" onClick={() => window.confirm('Die Probekolonie wirklich löschen?') && colony.drop()}>
          Probekolonie löschen
        </button>
        <button type="button" disabled={!state.trial} onClick={() => setState((s) => ({ ...s, people: { ...s.people, staff: s.people.staff + 10 } }))}>
          +10 Drohnen
        </button>
      </div>
      <h2 className="dev-head">Rezept hinstellen</h2>
      <div className="button-grid">
        <button type="button" onClick={() => setState((s) => showEffects(s, Date.now()))}>
          Alle Effekte ansehen
        </button>
      </div>
      <div className="button-grid">
        {RECIPES.map((type) => (
          <button type="button" key={type} onClick={() => setState((s) => prepare(s, type))}>
            {buildingName(type)}
          </button>
        ))}
      </div>
      <h2 className="dev-head">Fraktion: Aussehen und Regeln</h2>
      <div className="button-grid">
        {Object.entries(FACTIONS).map(([id, { name }]) => (
          <button type="button" key={id} aria-pressed={state.faction === id} disabled={state.trial} onClick={() => setState((s) => ({ ...s, faction: id, raidNews: null }))}>
            {name}
          </button>
        ))}
      </div>
    </ChipSheet>
  );
}
