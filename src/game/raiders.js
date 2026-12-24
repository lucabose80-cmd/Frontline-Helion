import {
  CUT_MS,
  DUTY_MS,
  GUN_HIT,
  HIT_BASE,
  HIT_REST,
  PATROL_TILES,
  PATROL_TILES_PER_LEVEL,
  RAID_CORE,
  RAID_LOG,
  RAID_MS,
  RAID_NOTICE_MS,
  RAID_REACH,
  RAID_SECONDS_PER_TILE,
  RAID_STRENGTH_PER_CORE,
  RAID_SUPPLY_LOSS,
  RAID_WARN_MS,
  SCAR_MS,
  STEP_MS,
  SUPPLY_MIN,
} from './balance.js';
import { conditionOf, roadKey, stageAt, strengthShare, wearDown } from './condition.js';
import { BUILDINGS } from './buildings.js';
import { supplyOf, towerDamage, towerRange } from './outposts.js';
import { flood } from './paths.js';
import { outpostsOf } from './places.js';
import { deltaY, ownHomeIndex } from './ring.js';
import { paceOf, rectTiles, roadTiles, roadWay, segmentTile, stationRect, worldTile } from './roads.js';
import { isKnown, plotRect, aiHomes, worldFor } from './sight.js';
import { towerSpot, towerSpots, towerSupply, withTower } from './towers.js';

// Überfälle: Streuner ziehen von den Nestern auf dem kürzesten Weg zu Straßen, Stationen und
// Außenposten. Nichts ist Zufall, das Ergebnis steht vorher fest.
// state.raids = { [Nest]: nächster Aufbruch }, state.cuts = [{ key, kind, seg, tile | id, at, by, until }].

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

// Je Fraktion später verschieden, deshalb nur über diese Funktionen.
export const raidReach = (state) => RAID_REACH;
export const raidStrength = (state) => RAID_STRENGTH_PER_CORE * coreLvl(state);
/** Wie lange ein schwerer Treffer die Versorgung unterbricht. Ausgebaute Straßen sind schneller frei. */
export const cutMs = (state, target) => CUT_MS * paceOf(state, targetKey(target));
/** Schaden am Ziel, wenn dieser Anteil der Stärke durchkommt. */
export const hitDamage = (state, rest) => HIT_BASE + HIT_REST * rest;
/** Schaden an jedem Turm, der mitgekämpft hat. */
export const gunDamage = (state, holds) => GUN_HIT[holds ? 0 : 1];

export const raidCore = (state) => RAID_CORE;
/** Greifen die Nester schon an? */
export const raidsActive = (state) => coreLvl(state) >= raidCore(state) && state.raidPeace !== null && state.simTime >= state.raidPeace;

const plans = new WeakMap();

/**
 * Alle drohenden Überfälle: [{ nest (Schlüssel), tiles (Weltnummern vom Nest bis zum Ziel), target }].
 * Hängt nur davon ab, was man draußen gebaut hat, nie von der Versorgung.
 */
export function raidPlan(state) {
  let byStations = plans.get(state.roads);
  if (!byStations) plans.set(state.roads, (byStations = new WeakMap()));
  const known = byStations.get(state.stations);
  if (known?.outposts === state.outposts) return known.plan;
  const world = worldFor(state.seed);
  const assets = new Map();
  for (const i of roadTiles(world, state.roads)) assets.set(i, { kind: 'road', ...segmentTile(world, i) });
  const add = (kind, { id, ...rect }) => rectTiles(world, stationRect(rect)).forEach((i) => assets.set(i, { kind, id }));
  state.stations.filter((s) => s.lvl > 0).forEach((s) => add('station', s));
  outpostsOf(state).forEach((o) => add('outpost', o));
  let plan = [];
  if (assets.size) {
    // Um fremde Basen und die eigene laufen sie herum.
    const bases = new Set([ownHomeIndex(state.seed), ...aiHomes(state.seed)].flatMap((i) => rectTiles(world, plotRect(world, i))));
    const { cost, previous } = flood(world, assets.keys(), null, { blocked: (i) => bases.has(i) });
    const nests = world.sites.filter((s) => s.kind === 'nest').map((s) => ({ key: s.key, at: s.y * world.w + s.x }));
    const nearest = nests.reduce((a, b) => (cost[b.at] < cost[a.at] ? b : a));
    plan = nests
      .filter((nest) => nest === nearest || cost[nest.at] <= raidReach(state))
      .map(({ key, at }) => {
        const tiles = [at];
        while (previous[tiles.at(-1)] >= 0) tiles.push(previous[tiles.at(-1)]);
        return { nest: key, tiles, target: assets.get(tiles.at(-1)) };
      });
  }
  byStations.set(state.stations, { outposts: state.outposts, plan });
  return plan;
}

export const walkMs = (raid) => (raid.tiles.length - 1) * RAID_SECONDS_PER_TILE * 1000;

/** Was eine Wachstube gerade tut: 'post' oder 'road'. duty ist das Ziel, ab dutyAt gilt es. */
export function dutyOf(guard, time) {
  const duty = guard.duty ?? 'post';
  return time >= (guard.dutyAt ?? 0) ? duty : duty === 'road' ? 'post' : 'road';
}

/** Zwischen Posten und Streife umschalten, wirkt nach 5 min. Zurück geht vorher sofort. */
export function switchDuty(state, id, now) {
  const change = (b) => {
    if (b.id !== id || b.type !== 'guard') return b;
    const duty = (b.duty ?? 'post') === 'post' ? 'road' : 'post';
    return { ...b, duty, dutyAt: dutyOf(b, now) === duty ? 0 : now + DUTY_MS };
  };
  return { ...state, outposts: state.outposts.map((o) => ({ ...o, buildings: o.buildings.map(change) })) };
}

/** Straßenkacheln, die eine Streife der Stufe lvl abläuft, vom Außenposten aus. */
export function patrolTiles(state, outpost, lvl) {
  return roadWay(state, outpost).reverse().slice(0, PATROL_TILES + PATROL_TILES_PER_LEVEL * (lvl - 1));
}

/** Alles, was auf Streuner schießt: [{ key (wie in wear), kind, lvl, supply (mal Zustand), rects }]. */
export function defenders(state) {
  const world = worldFor(state.seed);
  const out = state.roadTowers.map((tower) => ({
    key: `tower:${tower.id}`,
    kind: 'tower',
    lvl: tower.lvl,
    supply: strengthShare(state, `tower:${tower.id}`, towerSupply(state, tower)),
    rects: [{ ...towerSpot(state, tower), w: 1, h: 1 }],
  }));
  for (const outpost of outpostsOf(state)) {
    for (const b of outpost.buildings) {
      if (b.lvl < 1 || (b.type !== 'turret' && b.type !== 'guard')) continue;
      const size = b.type === 'guard' ? 2 : 1;
      const patrol = b.type === 'guard' && dutyOf(b, state.simTime) === 'road';
      const rects = patrol
        ? patrolTiles(state, outpost, b.lvl).map((i) => ({ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }))
        : [{ x: outpost.x + b.x, y: outpost.y + b.y, w: size, h: size }];
      const key = `post:${b.id}`;
      out.push({ key, kind: patrol ? 'patrol' : b.type, lvl: b.lvl, supply: strengthShare(state, key, supplyOf(state, outpost)), rects });
    }
  }
  return out;
}

/** Liegt die Weltkachel i im quadratischen Schussfeld? */
export function covers(state, world, defender, i) {
  const [x, y, r] = [i % world.w, Math.floor(i / world.w), towerRange(state)];
  return defender.rects.some((rect) => {
    const dy = deltaY(world, rect.y, y);
    return x >= rect.x - r && x < rect.x + rect.w + r && dy >= -r && dy < rect.h + r;
  });
}

/**
 * Wie ein Überfall jetzt ausginge: { strength, power, holds, damage (bis zu jeder Wegkachel),
 * fallsAt (Nummer der Wegkachel, auf der sie besiegt sind, oder -1), shooters (je Wegkachel), key und
 * hit (was am Ziel Schaden nimmt, Zustand vorher und nachher) }.
 */
export function raidOutlook(state, raid) {
  const world = worldFor(state.seed);
  const strength = raidStrength(state);
  const list = defenders(state).map((d) => ({ ...d, tiles: 0 }));
  const damage = [];
  const shooters = [];
  for (const i of raid.tiles) {
    const here = list.filter((d) => covers(state, world, d, i));
    for (const d of here) d.tiles++;
    shooters.push(here);
    damage.push(list.reduce((sum, d) => sum + (d.tiles ? (towerDamage(state, d.lvl, d.tiles) * d.supply) / 100 : 0), 0));
  }
  const total = damage.at(-1);
  const fallsAt = damage.findIndex((d) => d >= strength);
  // Türme nehmen im Kampf Schaden: Zustand davor und danach. Leute nicht.
  for (const d of list) {
    if (d.kind !== 'tower' && d.kind !== 'turret') continue;
    const before = conditionOf(state, d.key);
    d.wear = [before, Math.max(0, before - gunDamage(state, fallsAt >= 0))];
  }
  const holds = fallsAt >= 0;
  const key = wearKey(state, raid.target, raid.tiles.at(-1));
  const before = conditionOf(state, key);
  const hit = [before, holds ? before : Math.max(0, before - hitDamage(state, restOf({ strength, damage })))];
  return { strength, power: Math.floor(total), holds, damage, fallsAt, shooters, key, hit };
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
  const need = raidStrength(state);
  const raids = raidPlan(state).map((raid) => ({ way: knownWay(state, raid), power: raidOutlook(state, raid).power }));
  let best = null;
  for (const i of towerSpots(state)) {
    const defender = { rects: [{ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 }] };
    let gain = 0;
    for (const { way, power } of raids) {
      const hits = towerDamage(state, 1, way.filter((t) => covers(state, world, defender, t)).length);
      // Was über die Stärke hinausgeht, hilft kaum noch.
      gain += Math.min(hits, Math.max(0, need - power)) + hits / 1000;
    }
    if (!best || gain > best.gain) best = { i, gain };
  }
  return best && best.i;
}

/** Vorschau: Ergebnis aller Überfälle, wenn auf i noch ein Turm stünde. */
export const outlookWith = (state, i) => raidPlan(state).map((raid) => raidOutlook(withTower(state, i), raid));

/** Erster Aufbruch eines Nests nach time. Die Nester greifen versetzt an. */
function firstRaid(seed, nest, time) {
  let hash = seed >>> 0;
  for (const c of nest) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  const offset = (hash % (RAID_MS / 60000)) * 60000;
  const after = time + RAID_NOTICE_MS;
  return offset + Math.ceil((after - offset) / RAID_MS) * RAID_MS;
}

/** Anteil der Stärke, der am Ziel noch übrig ist. */
const restOf = ({ strength, damage }) => Math.max(0, 1 - damage.at(-1) / strength);

/** Türme, die bis zum Ende des Überfalls geschossen haben, nehmen Schaden. Verändert draft. */
function wearGuns(draft, { shooters, fallsAt, holds }) {
  const fought = new Set(shooters.slice(0, holds ? fallsAt + 1 : undefined).flat());
  for (const gun of fought) if (gun.wear) wearDown(draft, gun.key, gunDamage(draft, holds));
}

/** Schlüssel des Ziels unter den Unterbrechungen. */
const targetKey = (target) => (target.kind === 'road' ? roadKey(target) : `${target.kind}:${target.id}`);

/** Was an einem Ziel Schaden nimmt: beim Außenposten das Gebäude, das der Kachel from am nächsten steht. */
export function wearKey(state, target, from) {
  if (target.kind !== 'outpost') return targetKey(target);
  const world = worldFor(state.seed);
  const outpost = outpostsOf(state).find((o) => o.id === target.id);
  const far = (b) => {
    if (from === undefined) return b.type === 'command' ? 0 : 1;
    const { w, h } = BUILDINGS[b.type];
    return Math.hypot(outpost.x + b.x + w / 2 - (from % world.w) - 0.5, deltaY(world, Math.floor(from / world.w) + 0.5, outpost.y + b.y + h / 2));
  };
  return `post:${outpost.buildings.filter((b) => b.lvl > 0).reduce((x, y) => (far(y) < far(x) ? y : x)).id}`;
}

/**
 * Ein Überfall ist zur Zeit at durchgekommen, der Anteil rest seiner Stärke ist übrig. Erst was schwer
 * beschädigt ist, fällt eine Zeit lang aus. Verändert draft.
 */
export function strike(draft, target, at, by, rest = 1, from = undefined) {
  const key = targetKey(target);
  const hit = wearKey(draft, target, from);
  wearDown(draft, hit, hitDamage(draft, rest));
  let until = at;
  if (target.kind === 'outpost') {
    const supply = Math.max(SUPPLY_MIN, (draft.supply[target.id] ?? 100) - RAID_SUPPLY_LOSS);
    draft.supply = { ...draft.supply, [target.id]: supply };
  } else if (stageAt(draft, hit) === 3) until = at + cutMs(draft, target);
  draft.cuts = [...draft.cuts.filter((c) => c.key !== key), { ...target, key, at, by, until }];
}

/**
 * Alles, was man braucht, um einen Überfall später noch einmal zu sehen: wer wann wo stand und schoss.
 * guns: Verteidiger, fire: je Wegkachel ihre Nummern, wear: Zustand vorher und nachher, des Ziels (hit,
 * Schlüssel key) und je Verteidiger (guns, null bei Leuten).
 */
function record(draft, raid, outlook, at) {
  const guns = [];
  const gunWear = [];
  const index = new Map();
  const fire = outlook.shooters.map((here) =>
    here
      .filter((d) => d.supply > 0)
      .map((d) => {
        if (!index.has(d.key)) {
          index.set(d.key, guns.length);
          guns.push(d.rects);
          gunWear.push(d.wear ?? null);
        }
        return index.get(d.key);
      }),
  );
  const { strength, power, holds, fallsAt, key, hit } = outlook;
  const damage = outlook.damage.map((d) => Math.round(d * 10) / 10);
  const entry = { id: `${raid.nest}/${at}`, at, tiles: raid.tiles, target: raid.target, strength, power, holds, fallsAt, damage, guns, fire, wear: { key, hit, guns: gunWear } };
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
      .filter(({ raid, start, arrive }) => arrive > now && arrive - now <= RAID_WARN_MS && state.raidWarned[raid.nest] !== start)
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
    draft.raids = Object.fromEntries(plan.map(({ nest }) => [nest, draft.raids[nest] ?? firstRaid(draft.seed, nest, time)]));
  }
  const due = plan
    .map((raid) => ({ raid, arrive: draft.raids[raid.nest] + walkMs(raid) }))
    .filter(({ arrive }) => arrive <= time)
    .sort((a, b) => a.arrive - b.arrive);
  for (const { raid, arrive } of due) {
    const news = draft.raidNews ?? { won: 0, lost: 0 };
    const outlook = raidOutlook(draft, raid);
    record(draft, raid, outlook, arrive);
    wearGuns(draft, outlook);
    if (outlook.holds) draft.raidNews = { ...news, won: news.won + 1 };
    else {
      // Wird der Weg unterwegs kürzer, zählt der Schritt, in dem sie da sind.
      strike(draft, raid.target, Math.max(arrive, time - STEP_MS), raid.nest, restOf(outlook), raid.tiles.at(-1));
      draft.raidNews = { ...news, lost: news.lost + 1 };
    }
    draft.raids = { ...draft.raids, [raid.nest]: draft.raids[raid.nest] + RAID_MS };
  }
}

/** Der Rest einer langen Abwesenheit zählt nicht, auch nicht für Überfälle. Verändert draft. */
export function skipRaids(draft) {
  const raids = {};
  for (const raid of raidPlan(draft)) {
    let start = draft.raids[raid.nest];
    if (start === undefined) continue;
    const late = draft.simTime - start - walkMs(raid);
    if (late >= 0) start += (Math.floor(late / RAID_MS) + 1) * RAID_MS;
    raids[raid.nest] = start;
  }
  draft.raids = raids;
}

/** Alle Zeiten um ms verschieben (gestellte Uhr, Test-Modus). */
export function shiftRaids(state, ms) {
  const duty = (b) => (b.dutyAt ? { ...b, dutyAt: b.dutyAt + ms } : b);
  return {
    raids: Object.fromEntries(Object.entries(state.raids).map(([nest, start]) => [nest, start + ms])),
    cuts: state.cuts.map((c) => ({ ...c, at: c.at + ms, until: c.until + ms })),
    raidLog: state.raidLog.map((r) => ({ ...r, at: r.at + ms })),
    raidWarned: Object.fromEntries(Object.entries(state.raidWarned).map(([nest, start]) => [nest, start + ms])),
    raidPeace: state.raidPeace && state.raidPeace + ms,
    outposts: state.outposts.some((o) => o.buildings.some((b) => b.dutyAt))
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
