import {
  CUT_MS,
  DUTY_MS,
  GUN_HIT,
  HOME_NOTICE_MS,
  HOME_HITS,
  HOME_REACH,
  HOME_STRENGTH,
  HOME_THEFT,
  HOME_THEFT_MAX,
  HIT_BASE,
  HIT_REACH,
  HIT_REST,
  PATROL_TILES,
  PATROL_TILES_PER_LEVEL,
  RAID_CORE,
  RAID_GROWTH,
  RAID_GROWTH_MAX,
  RAID_LOG,
  RAID_NOTICE_MS,
  RAID_SECONDS_PER_TILE,
  RAID_STRENGTH_PER_CORE,
  RAID_SUPPLY_LOSS,
  RAID_WARN_MS,
  REPLAY_KEEP_MS,
  SCAR_MS,
  SORTIE_EVERY_MS,
  SORTIE_MS,
  SPIT_RANGE,
  STEP_MS,
  SUPPLY_MIN,
  WAVE_ORDER,
  WAVES,
  PERCH_RANGE,
} from './balance.js';
import { hiddenIds } from './clearing.js';
import { conditionOf, roadKey, stageAt, strengthShare, wearDown } from './condition.js';
import { BUILDINGS } from './buildings.js';
import { dryWays, wetness } from './dry.js';
import { bigOnes, fightPack } from './pack.js';
import { rulesOf } from './factions.js';
import { guardOf, gunOf, isHidden, strikes } from './guns.js';
import { homeFighters, homeRaid, homeShare, isAway, nearestAtHome } from './homeguard.js';
import { fits, perches, siteRules } from './build.js';
import { everyOf, forceOf, packShare, packSize, spitOf } from './nests.js';
import { supplyOf } from './outposts.js';
import { flood } from './paths.js';
import { HOME, outpostsOf } from './places.js';
import { deltaY, ownHomeIndex } from './ring.js';
import { charge } from './resources.js';
import { paceOf, rectTiles, roadsFrom, roadTiles, roadWay, segmentTile, stationRect, worldTile } from './roads.js';
import { homePlot, isKnown, plotRect, aiHomes, worldFor } from './sight.js';
import { towerSpot, towerSpots, towerSupply, withTower } from './towers.js';

// Überfälle: Streuner ziehen von den Nestern auf dem kürzesten Weg zu Straßen, Stationen und
// Außenposten. Nichts ist Zufall, das Ergebnis steht vorher fest.
// Das nächste Nest greift dazu die Hauptbasis an, mit eigener Uhr (Ziel { kind: 'base' }, homeguard.js).
// state.raids = { [Nest]: nächster Aufbruch }, state.cuts = [{ key, kind, seg, tile | id, at, by, until }].

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

// Je Fraktion später verschieden, deshalb nur über diese Funktionen.
export const raidReach = (state) => rulesOf(state).road.reach;

/** Feste Zahl aus Spielstand und Nest, damit nicht alle Nester dasselbe zur selben Zeit tun. */
function nestHash(seed, nest) {
  let hash = seed >>> 0;
  for (const c of nest) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return hash;
}

/** Nummer der nächsten Welle eines Nests in WAVES: feste Folge, state.raidWaves zählt mit. Nie zuerst eine Horde. */
export const waveOf = (state, nest) => WAVE_ORDER[((nestHash(state.seed, nest) & 1) + (state.raidWaves[nest] ?? 0)) % WAVE_ORDER.length];

/** Geht dieser Überfall auf die Hauptbasis? */
const isHome = (raid) => raid?.target?.kind === 'base';
/** Abstand zwischen zwei Überfällen. */
export const raidEvery = (state, raid) => everyOf(state, raid.nest);

/** Je mehr man draußen hat, desto mehr Streuner kommen. */
const growth = (state) => 1 + Math.min(RAID_GROWTH_MAX, RAID_GROWTH * (state.stations.filter((s) => s.lvl > 0).length + state.outposts.length));

/** Stärke eines Überfalls (ohne raid: Grundstärke). Eine befestigte Straße nimmt den Angreifern schon etwas ab. */
export const raidStrength = (state, raid) => {
  const share = raid ? WAVES[waveOf(state, raid.nest)].share * packShare(state, raid.nest) : 1;
  // Ein Gegenschlag (sortie.js) nimmt genau dem Überfall etwas ab, vor dem er kam.
  const struck = raid ? state.sorties.filter((s) => s.nest === raid.nest && s.raid === state.raids[raid.nest]).reduce((sum, s) => sum + s.power, 0) : 0;
  if (isHome(raid)) return Math.max(0, Math.round(HOME_STRENGTH * coreLvl(state) * coreLvl(state) * rulesOf(state).lure * share) - struck);
  return Math.max(0, Math.round(RAID_STRENGTH_PER_CORE * coreLvl(state) * growth(state) * share) - rulesOf(state).road.guard - struck);
};
/** Wie lange ein schwerer Treffer die Versorgung unterbricht. Ausgebaute Straßen sind schneller frei. */
export const cutMs = (state, target) => CUT_MS * rulesOf(state).road.cut * paceOf(state, targetKey(target));
/** Schaden am Ziel, wenn dieser Anteil der Stärke durchkommt, mal der Wucht der Welle. */
export const hitDamage = (state, rest, force = 1) => Math.round((HIT_BASE + HIT_REST * rest) * force);
/** Schaden an jedem Turm, der mitgekämpft hat und an den sie herankamen. */
export const gunDamage = (state, holds, force = 1) => Math.round(GUN_HIT[holds ? 0 : 1] * force);

export const raidCore = (state) => RAID_CORE;
/** Greifen die Nester schon an? */
export const raidsActive = (state) => coreLvl(state) >= raidCore(state) && state.raidPeace !== null && state.simTime >= state.raidPeace;

const plans = new WeakMap();

/**
 * Alle drohenden Überfälle: [{ nest (Schlüssel), tiles (Weltnummern vom Nest bis zum Ziel), target }].
 * Hängt nur davon ab, was man gebaut hat, nie von der Versorgung. Der auf die Hauptbasis steht hinten.
 */
export function raidPlan(state) {
  const home = homeRaid(state);
  return home ? [...outerPlan(state), home] : outerPlan(state);
}

function outerPlan(state) {
  let byStations = plans.get(state.roads);
  if (!byStations) plans.set(state.roads, (byStations = new WeakMap()));
  const known = byStations.get(state.stations);
  if (known?.outposts === state.outposts && known.faction === state.faction) return known.plan;
  const world = worldFor(state.seed);
  const assets = new Map();
  for (const i of roadTiles(world, state.roads)) assets.set(i, { kind: 'road', ...segmentTile(world, i) });
  const add = (kind, { id, ...rect }) => rectTiles(world, stationRect(rect)).forEach((i) => assets.set(i, { kind, id }));
  state.stations.filter((s) => s.lvl > 0).forEach((s) => add('station', s));
  // Im Außenposten laufen sie bis zum nächsten Gebäude.
  for (const o of outpostsOf(state)) {
    for (const b of o.buildings.filter((b) => b.lvl > 0)) {
      rectTiles(world, { x: o.x + b.x, y: o.y + b.y, w: BUILDINGS[b.type].w, h: BUILDINGS[b.type].h }).forEach((i) => assets.set(i, { kind: 'outpost', id: o.id }));
    }
  }
  let plan = [];
  if (assets.size) {
    // Um fremde Basen und die eigene laufen sie herum.
    const bases = new Set([ownHomeIndex(state.seed), ...aiHomes(state.seed)].flatMap((i) => rectTiles(world, plotRect(world, i))));
    const blocked = (i) => bases.has(i);
    // Welche Nester kommen, entscheidet die Entfernung. Gelaufen wird um Wasser herum.
    const { cost } = flood(world, assets.keys(), null, { blocked });
    const wayFrom = dryWays(world, assets.keys(), wetness(state, world), blocked);
    const nests = world.sites.filter((s) => s.kind === 'nest').map((s) => ({ key: s.key, at: s.y * world.w + s.x }));
    const nearest = nests.reduce((a, b) => (cost[b.at] < cost[a.at] ? b : a));
    plan = nests
      .filter((nest) => nest === nearest || cost[nest.at] <= raidReach(state))
      .map(({ key, at }) => {
        const tiles = wayFrom(at);
        return { nest: key, tiles, target: assets.get(tiles.at(-1)) };
      });
  }
  byStations.set(state.stations, { outposts: state.outposts, faction: state.faction, plan });
  return plan;
}

export const walkMs = (raid) => (raid.tiles.length - 1) * RAID_SECONDS_PER_TILE * 1000;

/** Was eine Wachstube gerade tut: 'post' oder 'road'. duty ist das Ziel, ab dutyAt gilt es. */
export function dutyOf(guard, time) {
  const duty = guard.duty ?? 'post';
  return time >= (guard.dutyAt ?? 0) ? duty : duty === 'road' ? 'post' : 'road';
}

/** Welche Straße eine Streife gerade abläuft: id des Ziels, null zur Basis. Vor beatAt gilt noch die alte. */
export const beatOf = (guard, time) => (time >= (guard.beatAt ?? 0) ? guard.beat : guard.beatWas) ?? null;

/**
 * Wachen einsetzen: duty 'post' oder 'road', beat ist die Straße (id des Ziels, null zur Basis). Wirkt nach
 * 5 min. Zurück zu dem, was sie noch tun, geht vorher sofort.
 */
export function sendGuards(state, id, duty, beat, now) {
  const change = (b) => {
    if (b.id !== id || b.type !== guardOf(state).from) return b;
    const next = { ...b, duty, dutyAt: dutyOf(b, now) === duty ? 0 : (b.duty ?? 'post') === duty ? b.dutyAt : now + DUTY_MS };
    if (duty === 'post') return next;
    const walking = guardOf(state).from === 'command' || dutyOf(b, now) === 'road';
    const was = beatOf(b, now);
    if (!walking || was === beat) return { ...next, beat, beatAt: 0 };
    return { ...next, beat, beatWas: was, beatAt: b.beat === beat ? b.beatAt : now + DUTY_MS };
  };
  return { ...state, outposts: state.outposts.map((o) => ({ ...o, buildings: o.buildings.map(change) })) };
}

/** Straßenkacheln, die eine Streife zur Zeit time abläuft, vom Außenposten aus. Fehlt ihre Straße, die zur Basis. */
export function patrolTiles(state, outpost, guard, time) {
  const { stretch } = guardOf(state);
  const beat = beatOf(guard, time);
  const chosen = beat !== null && roadsFrom(state, outpost).find(({ id }) => id === beat);
  const way = chosen ? chosen.tiles : roadWay(state, outpost).reverse();
  return stretch ? way.slice(0, stretch * (PATROL_TILES + PATROL_TILES_PER_LEVEL * (guard.lvl - 1))) : way;
}

/** Gebäude im Außenposten, von dem die Wachen kommen, oder undefined. */
export const guardHouse = (state, outpost) => outpost.buildings.find((b) => b.type === guardOf(state).from && b.lvl > 0);

/**
 * Alles, was auf Streuner schießt: [{ key (wie in wear), kind, fight (Art wie in guns.js), range, lvl, supply
 * (mal Zustand), rects }]. Wachen aus dem Leitstand stehen am Posten und zugleich an der Straße bereit.
 */
export function defenders(state) {
  const world = worldFor(state.seed);
  const { kind: fight, range } = gunOf(state);
  const guard = guardOf(state);
  const out = state.roadTowers.map((tower) => ({
    key: `tower:${tower.id}`,
    kind: 'tower',
    fight,
    range,
    lvl: tower.lvl,
    supply: strengthShare(state, `tower:${tower.id}`, towerSupply(state, tower)),
    rects: [{ ...towerSpot(state, tower), w: 1, h: 1 }],
  }));
  for (const outpost of outpostsOf(state)) {
    const house = guardHouse(state, outpost);
    for (const b of outpost.buildings) {
      if (b.lvl < 1 || (b.type !== 'turret' && b !== house) || isAway(state, b.id)) continue;
      const key = `post:${b.id}`;
      const common = { key, lvl: b.lvl, supply: strengthShare(state, key, supplyOf(state, outpost)) };
      const { w, h } = BUILDINGS[b.type];
      const here = { x: outpost.x + b.x, y: outpost.y + b.y, w, h };
      if (b !== house) {
        out.push({ ...common, kind: 'turret', fight, range: range + perchBonus(state, outpost, b), rects: [here], power: BUILDINGS.turret.power });
        continue;
      }
      const always = guard.from === 'command';
      const patrol = always || dutyOf(b, state.simTime) === 'road';
      const beat = patrol
        ? patrolTiles(state, outpost, b, state.simTime).map((i) => ({ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }))
        : [];
      out.push({ ...common, kind: patrol ? 'patrol' : 'guard', fight: guard.kind, range: guard.range, rects: patrol && !always ? beat : [here, ...beat] });
    }
  }
  const plot = homePlot(state, world);
  for (const fighter of homeFighters(state)) {
    const { building: b, kind, fight: style, range: far, lvl } = fighter;
    const here = { x: plot.x + b.x, y: plot.y + b.y, w: BUILDINGS[b.type].w, h: BUILDINGS[b.type].h };
    // Wachen laufen zur angegriffenen Seite: Sie decken das ganze Baufeld.
    out.push({ key: `base:${b.id}`, kind, fight: style, range: far + (kind === 'plasma' ? perchBonus(state, state.base, b) : 0), lvl, supply: homeShare(state, fighter), rects: kind === 'plasma' ? [here] : [here, plot], power: kind === 'plasma' ? BUILDINGS.plasma.power : 1 });
  }
  return out;
}

/** So viel weiter schießt ein Turm, weil er auf Fels steht. */
export const perchBonus = (state, place, b) => {
  if (!perches(state)) return 0;
  const { w, h } = BUILDINGS[b.type];
  // Die halbe Grundfläche muss Fels sein: eine Kachel bei 1 × 1, zwei bei 2 × 2.
  let rock = 0;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) rock += place.tiles[(b.y + dy) * place.w + b.x + dx].t === 'rock';
  return rock >= Math.ceil((w * h) / 2) ? PERCH_RANGE : 0;
};

/** Bis wann Wachen beim Gegenschlag sind, die diesen Überfall sonst mit abwehrten. 0: Es fehlt keiner. */
export function guardsAway(state, raid) {
  const gone = new Map(state.sorties.filter((s) => isAway(state, s.house)).map((s) => [`${s.place === HOME ? 'base' : 'post'}:${s.house}`, s.start + 2 * SORTIE_MS]));
  if (!gone.size) return 0;
  const world = worldFor(state.seed);
  const missed = defenders({ ...state, sorties: [] }).filter((d) => gone.has(d.key) && raid.tiles.some((i) => covers(world, d, i)));
  return Math.max(0, ...missed.map((d) => gone.get(d.key)));
}

/** Liegt die Weltkachel i im quadratischen Schussfeld? */
export function covers(world, defender, i) {
  const [x, y, r] = [i % world.w, Math.floor(i / world.w), defender.range];
  return defender.rects.some((rect) => {
    const dy = deltaY(world, rect.y, y);
    return x >= rect.x - r && x < rect.x + rect.w + r && dy >= -r && dy < rect.h + r;
  });
}

/**
 * Wie ein Überfall jetzt ausginge: { strength, power, holds, damage (bis zu jeder Wegkachel),
 * fallsAt (Nummer der Wegkachel, auf der sie besiegt sind, oder -1), shooters (je Wegkachel), wave (Nummer in
 * WAVES), size (Streuner), force (Wucht), falls und wounds (je Tier, siehe pack.js; die Ziele
 * jedes Verteidigers stehen als aims bei ihm in shooters), hits (was beim Durchbruch Schaden nimmt: [{ key, hit: Zustand vorher und nachher }],
 * das Ziel zuerst, sonst leer), key und hit (das Ziel) }.
 */
export function raidOutlook(state, raid) {
  const world = worldFor(state.seed);
  const strength = raidStrength(state, raid);
  const wave = waveOf(state, raid.nest);
  const size = packSize(state, raid.nest, wave);
  // Zu Hause ist die Zahl der Türme begrenzt und die Stärke darauf abgestimmt, dort gilt die Grenze nicht.
  const limit = isHome(raid) ? Infinity : soloOf(state, wave) * strength;
  const list = defenders(state).map((d) => {
    const hits = strikes(d.fight, d.lvl, raid.tiles.map((i) => covers(world, d, i))).map((hit) => hit * (d.power ?? 1));
    // Keiner schafft eine große Welle allein: Was er zu viel hätte, verteilt sich auf seinen ganzen Beschuss.
    const all = (hits.reduce((a, b) => a + b, 0) * d.supply) / 100;
    // Ein großer Turm schafft so viel wie die kleinen, die er ersetzt.
    const most = limit * (d.power ?? 1);
    return { ...d, hits: all > most ? hits.map((hit) => (hit * most) / all) : hits };
  });
  const shooters = raid.tiles.map((_, n) => list.filter((d) => d.hits[n] > 0));
  let sum = 0;
  const damage = shooters.map((here, n) => (sum += here.reduce((all, d) => all + (d.hits[n] * d.supply) / 100, 0)));
  const total = damage.at(-1);
  const fallsAt = damage.findIndex((d) => d >= strength);
  // Türme nehmen im Kampf Schaden: Zustand davor und danach. Leute nicht. Schildwachen schützen Türme in
  // ihrer Nähe, und wer aus dem Versteck zuschlägt, wird nur bei einem Durchbruch gefunden.
  const shields = list.filter((d) => d.fight === 'shield');
  const holds = fallsAt >= 0;
  const last = raid.tiles.length - 1;
  const { falls, aims, wounds } = fightPack({
    strength, size, wave, holds, fallsAt, last,
    list: list.map((d) => ({ fight: d.fight, hits: d.supply ? d.hits.map((hit) => (hit * d.supply) / 100) : d.hits.map(() => 0) })),
  });
  list.forEach((d, n) => (d.aims = aims[n]));
  // Was die besonderen Gegner können, zählt nur, solange sie leben.
  const special = falls.slice(1, bigOnes(wave));
  const spitting = Math.max(-1, ...special.map((at) => at ?? last));
  const lived = special.length ? special.filter((at) => at === null).length / special.length : 0;
  const force = WAVES[wave].force + (forceOf(raid.nest, wave) - WAVES[wave].force) * lived;
  const left = falls.filter((at) => at === null).length;
  const walked = raid.tiles.slice(0, holds ? fallsAt + 1 : undefined);
  const [near, far] = [SPIT_RANGE, spitOf(raid.nest, wave)];
  const safe = (d) => {
    if (!walked.some((i, n) => covers(world, { rects: d.rects, range: n <= spitting ? far : near }, i))) return true;
    if (isHidden(d.fight) && fallsAt >= 0) return true;
    const { x, y } = d.rects[0];
    return shields.some((guard) => covers(world, guard, y * world.w + x));
  };
  for (const d of list) {
    if (!['tower', 'turret', 'plasma'].includes(d.kind)) continue;
    const before = conditionOf(state, d.key);
    d.wear = [before, safe(d) ? before : Math.max(0, before - gunDamage(state, holds, force))];
  }
  const rest = restOf({ strength, damage });
  const points = hitDamage(state, rest, force);
  // An allem Getroffenen nagen mindestens zwei Überlebende. Draußen trifft es nur das Ziel voll.
  const most = (isHome(raid) ? HOME_HITS : WAVES.map((w) => w.hits))[wave];
  const hits = (holds ? [] : hitKeys(state, raid, Math.min(most, Math.ceil(left / 2)))).map((key, n) => {
    const before = conditionOf(state, key);
    return { key, hit: [before, Math.max(0, before - (n && !isHome(raid) ? Math.round(points / 2) : points))] };
  });
  const key = wearKey(state, raid.target, raid.tiles.at(-1));
  const hit = hits[0]?.hit ?? [conditionOf(state, key), conditionOf(state, key)];
  return { strength, power: Math.floor(total), holds, damage, fallsAt, shooters, wave, size, force, hits, key, hit, falls, wounds };
}

/**
 * Was ein Durchbruch trifft: das Ziel und dazu, was der Stelle am nächsten steht, höchstens count Schlüssel.
 * Bauwerke gehen vor Straße.
 */
function hitKeys(state, raid, count) {
  const world = worldFor(state.seed);
  const last = raid.tiles.at(-1);
  if (isHome(raid)) {
    const hidden = hiddenIds(state);
    const near = nearestAtHome(state, last).filter(({ steps }, n) => !n || steps <= HOME_REACH);
    // Versteckte kommen erst dran, wenn sonst nichts in Reichweite steht.
    near.sort((a, b) => hidden.has(a.building.id) - hidden.has(b.building.id));
    return near.slice(0, count).map(({ building }) => `base:${building.id}`);
  }
  const [x, y] = [(last % world.w) + 0.5, Math.floor(last / world.w) + 0.5];
  const near = [];
  const add = (key, at, extra = 0) => {
    // Bis zum Rand des Bauwerks, nicht bis zur Mitte.
    const dx = Math.max(0, Math.abs(at.x + at.w / 2 - x) - at.w / 2);
    const dy = Math.max(0, Math.abs(deltaY(world, y, at.y + at.h / 2)) - at.h / 2);
    if (dx + dy <= HIT_REACH) near.push({ key, far: dx + dy + extra });
  };
  for (const t of state.roadTowers) add(`tower:${t.id}`, { ...towerSpot(state, t), w: 1, h: 1 });
  for (const s of state.stations) if (s.lvl > 0) add(`station:${s.id}`, stationRect(s));
  const hidden = hiddenIds(state);
  for (const o of outpostsOf(state)) {
    for (const b of o.buildings) if (b.lvl > 0 && !hidden.has(b.id)) add(`post:${b.id}`, { x: o.x + b.x, y: o.y + b.y, w: BUILDINGS[b.type].w, h: BUILDINGS[b.type].h });
  }
  for (const i of roadTiles(world, state.roads)) add(roadKey(segmentTile(world, i)), { x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }, HIT_REACH);
  const main = wearKey(state, raid.target, last);
  const others = near.filter(({ key }) => key !== main).sort((a, b) => a.far - b.far || (a.key < b.key ? -1 : 1));
  return [main, ...others.slice(0, count - 1).map(({ key }) => key)];
}

/** Welcher Anteil dieser Welle höchstens auf einen einzelnen Verteidiger geht, ohne Grenze Infinity. */
export function soloOf(state, wave) {
  const share = WAVES[wave].solo * rulesOf(state).solo;
  return share >= 1 ? Infinity : share;
}

/**
 * Überfälle zum Abspielen, der neueste zuerst: was noch keiner angesehen hat, höchstens einen Tag lang.
 * Gezeigt werden nur die mit den eigenen Waffen (Test-Modus).
 */
export const replays = (state) =>
  state.raidLog.filter((entry) => !entry.seen && state.simTime - entry.at < REPLAY_KEEP_MS && (entry.faction ?? state.faction) === state.faction).reverse();

/** Dieser Rückblick ist angesehen. War es der letzte, ist auch die Meldung erledigt. */
export function markSeen(state, id) {
  const next = { ...state, raidLog: state.raidLog.map((entry) => (entry.id === id ? { ...entry, seen: true } : entry)) };
  return replays(next).length ? next : { ...next, raidNews: null };
}

/** Kennt man das Nest? Nur dann weiß man, wann und woher sie kommen. */
export function nestKnown(state, raid) {
  const world = worldFor(state.seed);
  return isKnown(state, world, raid.tiles[0] % world.w, Math.floor(raid.tiles[0] / world.w));
}

/** Das letzte zusammenhängend gesehene Stück des Wegs, mehr verrät die Karte nicht. */
export function knownWay(state, raid) {
  const world = worldFor(state.seed);
  let from = raid.tiles.length;
  while (from > 0 && isKnown(state, world, raid.tiles[from - 1] % world.w, Math.floor(raid.tiles[from - 1] / world.w))) from--;
  return raid.tiles.slice(from);
}

/** Bester Platz für einen weiteren Turm nach dem, was man vom Weg der Streuner sieht, sonst null. */
export function bestTowerSpot(state) {
  const world = worldFor(state.seed);
  const raids = raidPlan(state).map((raid) => {
    const { power, strength } = raidOutlook(state, raid);
    return { way: knownWay(state, raid), power, need: strength };
  });
  let best = null;
  for (const i of towerSpots(state)) {
    const defender = { range: gunOf(state).range, rects: [{ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }] };
    let gain = 0;
    for (const { way, power, need } of raids) {
      const hits = strikes(gunOf(state).kind, 1, way.map((t) => covers(world, defender, t))).reduce((a, b) => a + b, 0);
      // Was über die Stärke hinausgeht, hilft kaum noch.
      gain += Math.min(hits, Math.max(0, need - power)) + hits / 1000;
    }
    if (!best || gain > best.gain) best = { i, gain };
  }
  return best && best.i;
}

/** Stand mit einem zusätzlichen fertigen Turm auf Stufe 1 in der Hauptbasis. */
const withPlasma = (state, x, y) => ({
  ...state,
  base: { ...state.base, buildings: [...state.base.buildings, { id: state.base.nextId, type: 'plasma', x, y, lvl: 1, buildEnd: null, crew: null }] },
});

/** Angriff auf die Hauptbasis vorher und mit einem Turm mehr auf (x, y): { before, after } oder null. */
export function homeEffect(state, x, y) {
  const raid = homeRaid(state);
  if (!raid) return null;
  const more = withPlasma(state, x, y);
  return { before: raidOutlook(state, raid), after: raidOutlook(more, homeRaid(more)) };
}

/** Bester Platz für einen Turm in der Hauptbasis: { x, y } oder null. */
export function bestHomeSpot(state) {
  const raid = homeRaid(state);
  if (!raid) return null;
  const world = worldFor(state.seed);
  const plot = homePlot(state, world);
  const { kind, range } = gunOf(state);
  const spots = [];
  for (let y = 0; y < state.base.h; y++) {
    for (let x = 0; x < state.base.w; x++) {
      if (!fits(state.base, 'plasma', x, y, undefined, siteRules(state))) continue;
      const defender = { range: range + perchBonus(state, state.base, { type: 'plasma', x, y }), rects: [{ x: plot.x + x, y: plot.y + y, w: BUILDINGS.plasma.w, h: BUILDINGS.plasma.h }] };
      const gain = strikes(kind, 1, raid.tiles.map((i) => covers(world, defender, i))).reduce((a, b) => a + b, 0);
      spots.push({ x, y, gain });
    }
  }
  // Steht der Turm selbst im Weg, wird der Weg kürzer. Bei den besten zählt deshalb das wirkliche Ergebnis.
  const ranked = spots
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 12)
    .map((spot) => ({ ...spot, power: homeEffect(state, spot.x, spot.y).after.power }))
    .sort((a, b) => b.power - a.power);
  return ranked.length ? { x: ranked[0].x, y: ranked[0].y } : null;
}

/** Vorschau: Ergebnis aller Überfälle, wenn auf i noch ein Turm stünde. */
export const outlookWith = (state, i) => raidPlan(state).map((raid) => raidOutlook(withTower(state, i), raid));

/**
 * Wo ein neuer Turm auf i die Streuner träfe, soweit man ihren Weg kennt: [{ x, y, power }], power ist der
 * Schaden im Verhältnis zum stärksten Treffer.
 */
export function towerHits(state, i) {
  const world = worldFor(state.seed);
  const { kind, range } = gunOf(state);
  const defender = { range, rects: [{ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }] };
  const hits = new Map();
  for (const raid of raidPlan(state)) {
    const from = raid.tiles.length - knownWay(state, raid).length;
    strikes(kind, 1, raid.tiles.map((t) => covers(world, defender, t))).forEach((hit, n) => {
      if (hit && n >= from) hits.set(raid.tiles[n], Math.max(hit, hits.get(raid.tiles[n]) ?? 0));
    });
  }
  const most = Math.max(...hits.values());
  return [...hits].map(([t, hit]) => ({ x: t % world.w, y: Math.floor(t / world.w), power: hit / most }));
}

/** Erster Aufbruch eines Nests nach time. Die Nester greifen versetzt an. */
function firstRaid(state, raid, time) {
  const every = raidEvery(state, raid);
  const offset = (nestHash(state.seed, raid.nest) % (every / 60000)) * 60000;
  const after = time + (isHome(raid) ? HOME_NOTICE_MS : RAID_NOTICE_MS);
  return offset + Math.ceil((after - offset) / every) * every;
}

/** Anteil der Stärke, der am Ziel noch übrig ist. */
const restOf = ({ strength, damage }) => (strength ? Math.max(0, 1 - damage.at(-1) / strength) : 0);

/** Was ein Durchbruch der Hauptbasis aus dem Lager raubt, { alloy } oder null. Draußen gibt es nichts zu holen. */
export function raidTheft(state, raid, outlook) {
  if (!isHome(raid) || outlook.holds) return null;
  const alloy = Math.min(HOME_THEFT * coreLvl(state) * coreLvl(state) * WAVES[outlook.wave].share * restOf(outlook), state.res.alloy * HOME_THEFT_MAX);
  return alloy >= 1 ? { alloy: Math.floor(alloy) } : null;
}

/** Türme, die bis zum Ende des Überfalls geschossen haben, nehmen Schaden. Verändert draft. */
function wearGuns(draft, { shooters, fallsAt, holds }) {
  const fought = new Set(shooters.slice(0, holds ? fallsAt + 1 : undefined).flat());
  for (const gun of fought) if (gun.wear && gun.wear[1] < gun.wear[0]) wearDown(draft, gun.key, gun.wear[0] - gun.wear[1]);
}

/** Schlüssel des Ziels unter den Unterbrechungen. */
const targetKey = (target) => (target.kind === 'road' ? roadKey(target) : `${target.kind}:${target.id}`);

/** Was an einem Ziel Schaden nimmt: beim Außenposten das Gebäude, das der Kachel from am nächsten steht. */
export function wearKey(state, target, from) {
  const hidden = hiddenIds(state);
  if (target.kind === 'base') {
    const near = nearestAtHome(state, from);
    return `base:${(near.find(({ building, steps }) => !hidden.has(building.id) && steps <= HOME_REACH) ?? near[0]).building.id}`;
  }
  if (target.kind !== 'outpost') return targetKey(target);
  const world = worldFor(state.seed);
  const outpost = outpostsOf(state).find((o) => o.id === target.id);
  const far = (b) => {
    if (from === undefined) return b.type === 'command' ? 0 : 1;
    const { w, h } = BUILDINGS[b.type];
    return Math.hypot(outpost.x + b.x + w / 2 - (from % world.w) - 0.5, deltaY(world, Math.floor(from / world.w) + 0.5, outpost.y + b.y + h / 2));
  };
  return `post:${outpost.buildings.filter((b) => b.lvl > 0 && !hidden.has(b.id)).reduce((x, y) => (far(y) < far(x) ? y : x)).id}`;
}

/** Ziel zu einem Schlüssel von Straße oder Station, sonst null. */
function targetOf(key) {
  const [kind, a, b] = key.split(':');
  if (kind === 'road') return { kind, seg: Number(a), tile: Number(b) };
  return kind === 'station' ? { kind, id: Number(a) } : null;
}

/** Trümmer an einer getroffenen Stelle. Erst was schwer beschädigt ist, fällt eine Zeit lang aus. */
function scar(draft, target, at, by) {
  const key = targetKey(target);
  const down = target.kind !== 'outpost' && stageAt(draft, key) === 3;
  draft.cuts = [...draft.cuts.filter((c) => c.key !== key), { ...target, key, at, by, until: down ? at + cutMs(draft, target) : at }];
}

/**
 * Ein Überfall ist zur Zeit at durchgekommen. hits wie in raidOutlook, ohne trifft es nur das Ziel, und zwar
 * voll. force: Wucht der Welle. Verändert draft.
 */
export function strike(draft, target, at, by, { hits, force = 1 } = {}) {
  if (hits) for (const { key, hit } of hits) wearDown(draft, key, hit[0] - hit[1]);
  else wearDown(draft, wearKey(draft, target), hitDamage(draft, 1, force));
  if (target.kind === 'outpost') {
    const supply = Math.max(SUPPLY_MIN, (draft.supply[target.id] ?? 100) - Math.round(RAID_SUPPLY_LOSS * force));
    draft.supply = { ...draft.supply, [target.id]: supply };
  }
  for (const other of (hits ?? []).slice(1).map(({ key }) => targetOf(key)).filter(Boolean)) scar(draft, other, at, by);
  // Zu Hause ist nichts unterbrochen, der Schaden selbst bremst.
  if (target.kind !== 'base') scar(draft, target, at, by);
}

/**
 * Alles, was man braucht, um einen Überfall später noch einmal zu sehen: wer wann wo stand und schoss.
 * guns: Verteidiger, fire: je Wegkachel ihre Nummern, wear: Zustand vorher und nachher, des Ziels (hit,
 * Schlüssel key), von allem Getroffenen (hits) und je Verteidiger (guns, null bei Leuten). away: Fehlten Wachen,
 * weil sie beim Gegenschlag waren?
 */
function record(draft, raid, outlook, at, stolen) {
  const guns = [];
  const gunWear = [];
  const kinds = [];
  const fights = [];
  const index = new Map();
  const fire = outlook.shooters.map((here) =>
    here
      .filter((d) => d.supply > 0)
      .map((d) => {
        if (!index.has(d.key)) {
          index.set(d.key, guns.length);
          guns.push(d.rects);
          gunWear.push(d.wear ?? null);
          kinds.push(d.kind);
          fights.push(d.fight);
        }
        return index.get(d.key);
      }),
  );
  // Wen jeder dabei anvisiert, in derselben Reihenfolge wie fire.
  const aims = outlook.shooters.map((here, n) => here.filter((d) => d.supply > 0).map((d) => d.aims[n]));
  const short = (v) => Math.round(v * 100) / 100;
  const falls = outlook.falls.map((at) => (at === null ? null : short(at)));
  const wounds = outlook.wounds.map((all) => all.map(([at, left]) => [short(at), short(left)]));
  const { strength, power, holds, fallsAt, wave, size, key, hit, hits } = outlook;
  const damage = outlook.damage.map((d) => Math.round(d * 10) / 10);
  const entry = { id: `${raid.nest}/${at}`, at, tiles: raid.tiles, target: raid.target, stolen, wave, size, strength, power, holds, fallsAt, damage, guns, kinds, fights, away: guardsAway(draft, raid) > 0, faction: draft.faction, fire, aims, falls, wounds, wear: { key, hit, hits, guns: gunWear } };
  draft.raidLog = [...draft.raidLog, entry].slice(-RAID_LOG);
}

/**
 * Der nächste Überfall, der in höchstens 30 min da ist und vor dem noch nicht gewarnt wurde:
 * { raid, start, arrive } oder null.
 */
export function raidWarning(state, now) {
  if (!raidsActive(state)) return null;
  return (
    raidPlan(state)
      .map((raid) => ({ raid, start: state.raids[raid.nest], arrive: state.raids[raid.nest] + walkMs(raid) }))
      .filter(({ raid, start, arrive }) => arrive > now && raidStrength(state, raid) > 0 && arrive - now <= RAID_WARN_MS && state.raidWarned[raid.nest] !== start)
      .sort((a, b) => a.arrive - b.arrive)[0] ?? null
  );
}

/** Die Warnung vor diesem Überfall ist gelesen. */
export const readWarning = (state, { raid, start }) => ({ ...state, raidWarned: { ...state.raidWarned, [raid.nest]: start } });

/** Ein Schritt: Wer bis zur Rechenzeit ankommt, wird abgerechnet. Verändert draft. */
export function raidStep(draft) {
  const time = draft.simTime;
  if (draft.cuts.length && draft.cuts.some((c) => c.at + SCAR_MS <= time)) {
    draft.cuts = draft.cuts.filter((c) => c.at + SCAR_MS > time);
  }
  const plan = raidsActive(draft) ? raidPlan(draft) : [];
  if (plan.length !== Object.keys(draft.raids).length || plan.some((r) => draft.raids[r.nest] === undefined)) {
    draft.raids = Object.fromEntries(plan.map((raid) => [raid.nest, draft.raids[raid.nest] ?? firstRaid(draft, raid, time)]));
  }
  const due = plan
    .map((raid) => ({ raid, arrive: draft.raids[raid.nest] + walkMs(raid) }))
    .filter(({ arrive }) => arrive <= time)
    .sort((a, b) => a.arrive - b.arrive);
  for (const { raid, arrive } of due) {
    const news = draft.raidNews ?? { won: 0, lost: 0 };
    const outlook = raidOutlook(draft, raid);
    const next = () => {
      draft.raids = { ...draft.raids, [raid.nest]: draft.raids[raid.nest] + raidEvery(draft, raid) };
      draft.raidWaves = { ...draft.raidWaves, [raid.nest]: (draft.raidWaves[raid.nest] ?? 0) + 1 };
    };
    // Nach einem Gegenschlag kommt vielleicht niemand mehr.
    if (outlook.strength === 0) {
      draft.raidNews = { ...news, off: (news.off ?? 0) + 1 };
      next();
      continue;
    }
    const stolen = raidTheft(draft, raid, outlook);
    record(draft, raid, outlook, arrive, stolen);
    wearGuns(draft, outlook);
    if (outlook.holds) draft.raidNews = { ...news, won: news.won + 1 };
    else {
      // Wird der Weg unterwegs kürzer, zählt der Schritt, in dem sie da sind.
      strike(draft, raid.target, Math.max(arrive, time - STEP_MS), raid.nest, { hits: outlook.hits, force: outlook.force });
      draft.raidNews = { ...news, lost: news.lost + 1 };
      if (stolen) {
        draft.res = charge(draft.res, stolen);
        draft.raidNews.stolen = (news.stolen ?? 0) + stolen.alloy;
      }
    }
    next();
  }
  // Vorbei ist ein Gegenschlag erst, wenn sein Überfall war und die Wache wieder los kann.
  const open = (s) => draft.raids[s.nest] === s.raid || time < s.start + SORTIE_EVERY_MS;
  if (!draft.sorties.every(open)) draft.sorties = draft.sorties.filter(open);
}

/** Der Rest einer langen Abwesenheit zählt nicht, auch nicht für Überfälle. Verändert draft. */
export function skipRaids(draft) {
  const raids = {};
  for (const raid of raidPlan(draft)) {
    let start = draft.raids[raid.nest];
    if (start === undefined) continue;
    const late = draft.simTime - start - walkMs(raid);
    if (late >= 0) start += (Math.floor(late / raidEvery(draft, raid)) + 1) * raidEvery(draft, raid);
    raids[raid.nest] = start;
  }
  draft.raids = raids;
}

/** Alle Zeiten um ms verschieben (gestellte Uhr, Test-Modus). */
export function shiftRaids(state, ms) {
  const later = (b, key) => (b[key] ? { ...b, [key]: b[key] + ms } : b);
  const duty = (b) => later(later(b, 'dutyAt'), 'beatAt');
  return {
    raids: Object.fromEntries(Object.entries(state.raids).map(([nest, start]) => [nest, start + ms])),
    cuts: state.cuts.map((c) => ({ ...c, at: c.at + ms, until: c.until + ms })),
    raidLog: state.raidLog.map((r) => ({ ...r, at: r.at + ms })),
    raidWarned: Object.fromEntries(Object.entries(state.raidWarned).map(([nest, start]) => [nest, start + ms])),
    sorties: state.sorties.map((s) => ({ ...s, start: s.start + ms, raid: s.raid + ms })),
    raidPeace: state.raidPeace && state.raidPeace + ms,
    outposts: state.outposts.some((o) => o.buildings.some((b) => b.dutyAt || b.beatAt))
      ? state.outposts.map((o) => ({ ...o, buildings: o.buildings.map(duty) }))
      : state.outposts,
  };
}

/** Mitte der getroffenen Stelle, oder null, wenn dort nichts mehr steht. */
export function cutPoint(state, cut) {
  const world = worldFor(state.seed);
  if (cut.kind === 'road') {
    const i = worldTile(world, cut);
    return { x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 };
  }
  const target = (cut.kind === 'station' ? state.stations : outpostsOf(state)).find((t) => t.id === cut.id);
  if (!target) return null;
  const { x, y, w, h } = stationRect(target);
  return { x: x + w / 2, y: y + h / 2 };
}
