import { describe, expect, it } from 'vitest';
import { conditionOf } from '../../src/game/condition.js';
import { deltaY } from '../../src/game/ring.js';
import { repairBlocker, sendRepair, structureAt } from '../../src/game/repairs.js';
import { RAID_MS, WAVES } from '../../src/game/balance.js';
import { startBuild } from '../../src/game/build.js';
import { crewSlots } from '../../src/game/crews.js';
import { lodesOf } from '../../src/game/lodes.js';
import { foundBlocker, startFounding } from '../../src/game/outposts.js';
import {
  bestTowerSpot,
  defenders,
  dutyOf,
  raidOutlook,
  raidPlan,
  raidWarning,
  readWarning,
  raidsActive,
  raidStrength,
  strike,
  sendGuards,
  markSeen,
  patrolTiles,
  walkMs,
  waveOf,
  soloOf,
  replays,
} from '../../src/game/raiders.js';
import { changeRoads, isConnected, isLinked, neighbours, planRoad, roadsFrom, roadTiles } from '../../src/game/roads.js';
import { FACTION_IDS } from '../../src/game/factions.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { distance, homePlot, inSight, revealRect, worldFor } from '../../src/game/sight.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { roadOffer, startRoad, startStation } from '../../src/game/stations.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';
import { removeTower, startTower, towerMaxLevel, towerRefund, towerUpgradeBlocker, towerWork, upgradeTower, towerBlocker, towerSpotBlocker, towerLimit, towerSpot, towerSupply } from '../../src/game/towers.js';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

function colony(seed = 1, lvl = 5, faction = 'aurora') {
  const state = { ...createState(seed, 0), faction };
  const world = worldFor(seed);
  state.base.buildings[0].lvl = lvl;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 500, energy: 4000, food: 1e6, water: 1e6 });
  state.people.staff = 16 * crewSlots(state);
  return state;
}

/** Titanstation im Heimatsektor mit Straße. */
function supplied(seed = 1, lvl = 5, faction) {
  let state = colony(seed, lvl, faction);
  const world = worldFor(seed);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((l, m) => distance(world, home, l) - distance(world, home, m));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  return finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
}

/** Außenposten mit Straße und Wachstube. */
function withPost(seed = 1) {
  let state = colony(seed);
  const world = worldFor(seed);
  search: for (let y = 0; y < world.h; y++) {
    for (let x = 0; x + 8 <= world.w; x++) {
      if (foundBlocker(state, x, y)) continue;
      state = finishBuild(startFounding(state, x, y, 0), 0);
      break search;
    }
  }
  const post = state.outposts[0].id;
  state = finishBuild(startRoad(state, post, [], 0), 0);
  for (let i = 0; i < 64; i++) {
    const next = startBuild(state, 'guard', i % 8, Math.floor(i / 8), 0, post);
    if (next !== state) return finishBuild(next, 0);
  }
  throw new Error('kein Platz');
}

/** Der erste Überfall kommt genau zur Zeit at an, die anderen Nester schweigen. */
function raidAt(state, at) {
  const plan = raidPlan(state);
  return {
    ...state,
    raids: Object.fromEntries(plan.map((raid, i) => [raid.nest, i ? 1e12 : at - walkMs(raid)])),
  };
}
const roadCut = (state, i) => {
  const world = worldFor(state.seed);
  const draft = { ...state };
  // Nach drei Treffern ist sie schwer beschädigt und fällt aus.
  for (let n = 0; n < 3; n++) strike(draft, { kind: 'road', seg: world.segmentIds[Math.floor(i / 7680)], tile: i % 7680 }, 0, 'test');
  return draft;
};

describe('Überfälle', () => {
  it('kommen in jeder Welt vom nächsten Nest, laufen lückenlos und enden am eigenen Bauwerk', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = supplied(seed);
      const world = worldFor(seed);
      const plan = raidPlan(state);
      expect(plan.length).toBeGreaterThan(0);
      for (const { tiles } of plan) {
        tiles.slice(1).forEach((tile, i) => expect(neighbours(world, tiles[i])).toContain(tile));
      }
    }
  });

  it('beginnen erst ab Kern 5 und nach der Ruhe', () => {
    expect(raidsActive(supplied(1, 4))).toBe(false);
    expect(raidsActive({ ...supplied(), raidPeace: 1 })).toBe(false);
    expect(raidsActive(supplied())).toBe(true);
    const quiet = shiftTime(supplied(1, 4), 8 * HOUR, 0);
    expect(quiet.raidNews).toBeNull();
  });

  it('beschädigen ohne Abwehr das Ziel, unterbrochen ist es erst schwer beschädigt', () => {
    const fresh = raidAt(supplied(), 10 * MINUTE);
    const [raid] = raidPlan(fresh);
    const { key } = raidOutlook(fresh, raid);
    const once = tick(fresh, 11 * MINUTE);
    expect(conditionOf(once, key)).toBeCloseTo(raidOutlook(fresh, raid).hit[1], 0);
    expect(once.cuts.at(-1).until).toBe(once.cuts.at(-1).at);
    expect(isConnected(once, once.stations[0])).toBe(true);
    const state = { ...fresh, wear: { [key]: 40 } };
    const [station] = state.stations;
    const hit = tick(state, 11 * MINUTE);
    expect(hit.raidNews).toEqual({ won: 0, lost: 1 });
    expect(hit.cuts.at(-1)).toMatchObject({ key, at: 10 * MINUTE, until: 30 * MINUTE });
    expect(isLinked(hit, station)).toBe(true);
    const before = tick(state, 9 * MINUTE);
    if (hit.cuts[0].kind === 'station') expect(isConnected(hit, station)).toBe(false);
    expect(isConnected(before, station)).toBe(true);
    expect(isConnected(tick(state, 31 * MINUTE), station)).toBe(true);
    // Alte Spuren räumt der nächste Schritt nach der Rückkehr weg.
    expect(tick(tick(tick(state, HOUR), 26 * HOUR), 26 * HOUR + MINUTE).cuts.every((c) => c.at > 10 * MINUTE)).toBe(true);
  });

  it('eine unterbrochene Straße liefert nichts, ist aber noch gebaut', () => {
    const state = supplied();
    const [station] = state.stations;
    const world = worldFor(state.seed);
    const middle = planRoad({ ...state, roads: {} }, station).tiles[2];
    state.res.titan = 100;
    const cut = roadCut(state, middle);
    expect(isConnected(cut, station)).toBe(false);
    expect(roadOffer(cut, station.id, []).blocker).toBe('connected');
    expect(tick(cut, 10 * MINUTE).res.titan).toBe(cut.res.titan);
    expect(tick(cut, HOUR).res.titan).toBeGreaterThan(cut.res.titan);
    expect(roadTiles(world, cut.roads)).toContain(middle);
  });

  it('eine zweite Straße hält die Verbindung', () => {
    const state = supplied();
    const [station] = state.stations;
    const world = worldFor(state.seed);
    const way = planRoad({ ...state, roads: {} }, station).tiles;
    // Alles rund um die Straße gilt auch als Straße.
    const beside = way.flatMap((i) => [i, ...neighbours(world, i)]).flatMap((i) => [i, ...neighbours(world, i)]);
    const wide = { ...state, roads: changeRoads(world, state.roads, beside) };
    expect(isConnected(roadCut(wide, way[2]), station)).toBe(true);
  });

  it('gehen am Stück so aus wie in vielen Schritten, mit mehreren Überfällen', () => {
    const state = raidAt(supplied(), HOUR);
    let online = state;
    for (let t = 1; t <= 8 * 60; t++) online = tick(online, t * MINUTE);
    const offline = tick(state, 8 * HOUR);
    expect(offline.raidNews.lost).toBe(2);
    for (const part of ['raids', 'cuts', 'raidNews', 'res', 'supply']) expect(offline[part]).toEqual(online[part]);
  });

  it('holen nach langer Abwesenheit nichts nach', () => {
    const state = raidAt(supplied(), HOUR);
    const back = tick(state, 100 * HOUR);
    expect(back.raidNews.lost).toBeLessThanOrEqual(2);
    const [raid] = raidPlan(back);
    const arrive = back.raids[raid.nest] + walkMs(raid);
    expect(arrive).toBeGreaterThan(100 * HOUR);
    expect(arrive).toBeLessThanOrEqual(100 * HOUR + RAID_MS);
  });

  it('kommen in fester Folge verschieden stark und wachsen mit dem Besitz draußen', () => {
    let state = raidAt(supplied(), HOUR);
    const [raid] = raidPlan(state);
    const seen = [];
    for (let n = 0; n < 4; n++) {
      seen.push(waveOf(state, raid.nest));
      expect(raidOutlook(state, raid)).toMatchObject({ wave: seen[n], size: WAVES[seen[n]].size, strength: raidStrength(state, raid) });
      state = tick(state, HOUR + MINUTE + n * RAID_MS);
    }
    expect([...seen].sort()).toEqual([0, 1, 1, 2]);
    expect(seen[0]).not.toBe(2);
    expect(raidStrength({ ...state, stations: [] })).toBeLessThan(raidStrength(state));
  });

  it('treffen bei einem Durchbruch nur, was an der Stelle steht, und höchstens so viel, wie Streuner übrig sind', () => {
    let many = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const state = withPost(seed);
      const world = worldFor(seed);
      for (const plan of raidPlan(state)) {
        for (let n = 0; n < 4; n++) {
          const now = { ...state, raidWaves: { [plan.nest]: n } };
          const { hits, wave, size, strength, power, holds, key } = raidOutlook(now, plan);
          if (holds) {
            expect(hits).toEqual([]);
            continue;
          }
          expect(hits[0].key).toBe(key);
          expect(hits.length).toBeLessThanOrEqual(Math.min(WAVES[wave].hits, Math.ceil((1 - power / strength) * size)));
          if (hits.length > 1) many++;
          const last = plan.tiles.at(-1);
          for (const hit of hits) {
            const { x, y } = structureAt(now, hit.key);
            expect(Math.hypot(x - (last % world.w) - 0.5, deltaY(world, Math.floor(last / world.w) + 0.5, y))).toBeLessThan(8);
          }
          // Im Außenposten endet der Weg an dem Gebäude, das er trifft.
          if (plan.target.kind === 'outpost') {
            const { x, y } = structureAt(now, key);
            expect(Math.max(Math.abs(x - (last % world.w) - 0.5), Math.abs(deltaY(world, Math.floor(last / world.w) + 0.5, y)))).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    expect(many).toBeGreaterThan(3);
  });

  it('treffen beim Außenposten ein Gebäude und die Versorgung, trennen ihn aber nicht', () => {
    const state = withPost();
    const draft = { ...state };
    strike(draft, { kind: 'outpost', id: state.outposts[0].id }, 5, 'test');
    expect(draft.supply[state.outposts[0].id]).toBe(90);
    expect(draft.cuts[0].until).toBe(5);
    expect(Object.values(draft.wear)).toEqual([50]);
    expect(isConnected(draft, state.outposts[0])).toBe(true);
  });
});

describe('Straßentürme', () => {
  it('sind je Kernstufe begrenzt, kosten Legierung und Titan und geben Sicht', () => {
    expect([3, 5, 7, 9].map((lvl) => towerLimit(colony(1, lvl)))).toEqual([0, 1, 2, 3]);
    const state = supplied();
    const spot = bestTowerSpot(state);
    const started = startTower(state, spot, 0);
    expect(started.res.alloy).toBe(state.res.alloy - 250);
    expect(started.res.titan).toBe(state.res.titan - 35);
    expect(towerBlocker(started, spot)).toBe('limit');
    expect(towerSpotBlocker(started, spot)).toBe('taken');
    const done = finishBuild(started, 0);
    const { x, y } = towerSpot(done, done.roadTowers[0]);
    expect(inSight(done, worldFor(1), x, y, 0)).toBe(true);
    expect(removeTower(done, done.roadTowers[0].id)).toMatchObject({ roadTowers: [], res: { titan: done.res.titan + 17 } });
  });

  it('stehen nur neben Straße oder Station', () => {
    const state = supplied();
    const [road] = roadTiles(worldFor(1), state.roads);
    expect(towerBlocker(state, road)).toBe('taken');
    expect(towerBlocker(state, (road + 64 * 300) % (64 * 600))).toBe('far');
  });

  it.each(FACTION_IDS)('wehren gut gesetzt und ausgebaut Überfälle ab, das Ergebnis steht vorher fest (%s)', (faction) => {
    let repelled = 0;
    let raids = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let state = supplied(seed, 5, faction);
      const alone = raidPlan(state).map((raid) => raidOutlook(state, raid));
      expect(alone.every((o) => !o.holds)).toBe(true);
      for (let n = 0; n < towerLimit(state); n++) state = finishBuild(startTower(state, bestTowerSpot(state), 0), 0);
      state = { ...state, roadTowers: state.roadTowers.map((t) => ({ ...t, lvl: towerMaxLevel(state) })) };
      const [raid] = raidPlan(state);
      const { holds, strength, power } = raidOutlook(state, raid);
      expect(strength).toBe(raidStrength(state, raid));
      expect(power >= strength).toBe(holds);
      expect(tick(raidAt(state, HOUR), HOUR + MINUTE).raidNews).toMatchObject(holds ? { won: 1, lost: 0 } : { won: 0, lost: 1 });
      for (const r of raidPlan(state)) {
        raids++;
        if (raidOutlook(state, r).holds) repelled++;
      }
    }
    // Mit nur einem Turm hält draußen kaum eine Welle, die übrigen brauchen Geschütze und Wachen.
    expect(repelled / raids).toBeGreaterThan(towerLimit(supplied(1, 5, faction)) > 1 ? 0.5 : 0.15);
  });

  it('haben eine eigene Stufe, unabhängig vom Leitstand', () => {
    let state = finishBuild(startTower(withPost(), bestTowerSpot(withPost()), 0), 0);
    const [{ id }] = state.roadTowers;
    const [raid] = raidPlan(state);
    const power = raidOutlook(state, raid).damage.at(-1);
    // Was die Wachstube allein ausrichtet.
    const rest = raidOutlook({ ...state, roadTowers: [] }, raid).damage.at(-1);
    const command = (s, lvl) => ({
      ...s,
      outposts: s.outposts.map((o) => ({ ...o, buildings: o.buildings.map((b) => (b.type === 'command' ? { ...b, lvl } : b)) })),
    });
    expect(raidOutlook(command(state, 3), raid).damage.at(-1)).toBe(power);

    // Während des Ausbaus gilt die alte Stufe, danach sieben Fünftel davon.
    const building = upgradeTower(state, id, 0);
    expect(state.res.titan - building.res.titan).toBe(70);
    expect(raidOutlook(building, raid).damage.at(-1)).toBe(power);
    expect(towerUpgradeBlocker(building, building.roadTowers[0])).toBe('working');
    state = finishBuild(building, 0);
    expect(state.roadTowers).toMatchObject([{ id, lvl: 2 }]);
    expect(raidOutlook(state, raid).damage.at(-1)).toBeCloseTo(rest + ((power - rest) * 7) / 5);
    expect(towerRefund(state, state.roadTowers[0])).toEqual({ alloy: 375, titan: 52 });

    // Kern 5 erlaubt Stufe 3. Abreißen bricht einen Ausbau mit voller Rückgabe ab.
    expect([4, 5, 7, 9, 10].map((lvl) => towerMaxLevel(colony(1, lvl)))).toEqual([2, 3, 4, 5, 5]);
    state = finishBuild(upgradeTower(state, id, 0), 0);
    expect(towerUpgradeBlocker(state, state.roadTowers[0])).toBe('core');
    const gone = removeTower(building, id, 0);
    expect(towerWork(gone, id)).toBeUndefined();
    expect(gone.res.titan).toBe(building.res.titan + 70 + 17);
  });

  it('hängen an der Versorgung ihres Außenpostens', () => {
    let state = withPost();
    state = finishBuild(startTower(state, bestTowerSpot(state), 0), 0);
    const [tower] = state.roadTowers;
    const [post] = state.outposts;
    expect(towerSupply(state, tower)).toBe(100);
    const weak = { ...state, supply: { [post.id]: 50 } };
    expect(towerSupply(weak, tower)).toBe(50);
    const [raid] = raidPlan(state);
    expect(raidOutlook(weak, raid).power).toBe(Math.floor(raidOutlook(state, raid).damage.at(-1) / 2));
    // Ohne Außenposten zählt, ob die Straße steht.
    const station = finishBuild(startTower(supplied(), bestTowerSpot(supplied()), 0), 0);
    expect(towerSupply(station, station.roadTowers[0])).toBe(100);
    expect(towerSupply({ ...station, roads: {} }, station.roadTowers[0])).toBe(25);
  });
});

describe('Streife', () => {
  it('läuft die gewählte Straße ab, der Wechsel wirkt nach 5 Minuten, ohne die Straße wieder zur Basis', () => {
    let state = withPost();
    const [post] = state.outposts;
    const world = worldFor(1);
    const lode = lodesOf(world, 1)
      .filter((l) => l.kind === 'titan')
      .sort((l, m) => distance(world, post, l) - distance(world, post, m))
      .find((l) => startStation(state, l.key, 0) !== state);
    state = finishBuild(startStation({ ...state, res: { ...state.res, alloy: 1e5, titan: 500 } }, lode.key, 0), 0);
    const { id } = state.stations[0];
    state = finishBuild(startRoad({ ...state, res: { ...state.res, alloy: 1e5 } }, id, [], 0, post.id), 0);
    const roads = roadsFrom(state, state.outposts[0]);
    expect(roads.map((road) => road.id)).toEqual([null, id]);
    const house = (s) => s.outposts[0].buildings.find((b) => b.type === 'guard');
    const at = (s, time) => patrolTiles(s, s.outposts[0], house(s), time);
    const home = sendGuards(state, house(state).id, 'road', null, 0);
    const next = sendGuards(home, house(state).id, 'road', id, HOUR);
    expect(at(next, HOUR + 4 * MINUTE)).toEqual(roads[0].tiles.slice(0, 12));
    expect(at(next, HOUR + 5 * MINUTE)).toEqual(roads[1].tiles.slice(0, 12));
    // Zurück geht sofort, und vom Posten aus gilt die Wahl mit dem Ausrücken.
    expect(at(sendGuards(next, house(state).id, 'road', null, HOUR + MINUTE), HOUR + MINUTE)).toEqual(roads[0].tiles.slice(0, 12));
    const straight = sendGuards(state, house(state).id, 'road', id, 0);
    expect(dutyOf(house(straight), MINUTE)).toBe('post');
    expect(defenders({ ...straight, simTime: 6 * MINUTE }).find((d) => d.kind === 'patrol').rects[0]).toMatchObject({ x: roads[1].tiles[0] % world.w });
    expect(at({ ...next, stations: [] }, 2 * HOUR)).toEqual(roads[0].tiles.slice(0, 12));
  });

  it('wechselt nach 5 Minuten, auch mitten im Überfall, und lässt sich vorher zurücknehmen', () => {
    const state = withPost();
    const guard = () => state.outposts[0].buildings.find((b) => b.type === 'guard');
    const next = sendGuards(state, guard().id, 'road', null, 0);
    const changed = next.outposts[0].buildings.find((b) => b.type === 'guard');
    expect(dutyOf(changed, 4 * MINUTE)).toBe('post');
    expect(dutyOf(changed, 5 * MINUTE)).toBe('road');
    const undone = sendGuards(next, guard().id, 'post', null, MINUTE).outposts[0].buildings.find((b) => b.type === 'guard');
    expect(dutyOf(undone, MINUTE)).toBe('post');
    expect(dutyOf(undone, HOUR)).toBe('post');
    const at = (time) => defenders({ ...next, simTime: time })[0];
    expect(at(0)).toMatchObject({ kind: 'guard' });
    expect(at(6 * MINUTE).kind).toBe('patrol');
    expect(at(6 * MINUTE).rects.length).toBeLessThanOrEqual(12);
    expect(shiftTime(next, 6 * MINUTE, 0).outposts[0].buildings.find((b) => b.type === 'guard').dutyAt).toBe(-MINUTE);
  });
});

describe('Trupp schicken', () => {
  it('macht alles heil, behebt die Unterbrechung und belegt so lange einen Trupp', () => {
    const state = supplied();
    const [station] = state.stations;
    const cut = roadCut(state, planRoad({ ...state, roads: {} }, station).tiles[2]);
    const sent = sendRepair(cut, cut.cuts[0].key, 0);
    const [work] = sent.works;
    expect(sent.res).toEqual(cut.res);
    expect(repairBlocker(sent, cut.cuts[0].key)).toBe('pending');
    const done = tick(sent, work.buildEnd + 10000);
    expect(done.works).toEqual([]);
    expect(isConnected(done, station)).toBe(true);
    expect(done.cuts[0]).toMatchObject({ until: work.buildEnd, fixed: true });
    expect(done.wear).toEqual({});
    expect(repairBlocker(done, cut.cuts[0].key)).toBe('done');
  });
});

describe('Warnung und Rückblick', () => {
  it('warnt 30 Minuten vor der Ankunft, bis man sie gelesen hat', () => {
    const state = raidAt(supplied(), 10 * HOUR);
    expect(raidWarning(state, 9 * HOUR)).toBeNull();
    const warning = raidWarning(state, 9.5 * HOUR);
    expect(warning.arrive).toBe(10 * HOUR);
    expect(raidWarning(readWarning(state, warning), 9.5 * HOUR)).toBeNull();
    // Der nächste vom selben Nest meldet sich wieder.
    const next = { ...readWarning(state, warning), raids: { ...state.raids, [warning.raid.nest]: warning.start + RAID_MS } };
    expect(raidWarning(next, 15.6 * HOUR)).not.toBeNull();
  });

  it('merkt sich, wie es lief, höchstens sechs Überfälle und offline wie online', () => {
    let state = finishBuild(startTower(supplied(), bestTowerSpot(supplied()), 0), 0);
    const [raid] = raidPlan(state);
    const outlook = raidOutlook(state, raid);
    const done = tick(raidAt(state, HOUR), HOUR + MINUTE);
    expect(done.raidLog).toMatchObject([{ at: HOUR, tiles: raid.tiles, holds: outlook.holds, power: outlook.power, target: raid.target }]);
    const [entry] = done.raidLog;
    expect(entry.fire).toHaveLength(raid.tiles.length);
    expect(entry.fire.flat().every((n) => entry.guns[n])).toBe(true);
    // Ein späterer Abriss ändert den Rückblick nicht.
    expect(removeTower(done, done.roadTowers[0].id).raidLog).toBe(done.raidLog);
    expect(parseSave(serialize(done))).toEqual(done);
    state = { ...done, raidPeace: -1e12 };
    for (let n = 1; n < 12; n++) state = shiftTime(state, 6 * HOUR, HOUR + MINUTE);
    expect(state.raidLog).toHaveLength(6);
  });
});

describe('Große Wellen', () => {
  it('hält kein Turm allein auf, auch nicht der stärkste', () => {
    let checked = 0;
    for (const [faction, seed] of FACTION_IDS.flatMap((id) => [1, 2, 3].map((n) => [id, n]))) {
      let state = supplied(seed, 9, faction);
      state = finishBuild(startTower(state, bestTowerSpot(state), 0), 0);
      state = { ...state, roadTowers: state.roadTowers.map((t) => ({ ...t, lvl: 500 })) };
      // Nur Wege, auf denen nicht auch noch die Leute von zu Hause helfen.
      const bare = { ...state, roadTowers: [] };
      const raid = raidPlan(state).find((r) => r.target.kind !== 'base' && raidOutlook(state, r).power > 0 && raidOutlook(bare, r).power === 0);
      if (!raid) continue;
      checked++;
      const seen = [0, 1, 2, 3].map((n) => raidOutlook({ ...state, raidWaves: { [raid.nest]: n } }, raid));
      for (const { wave, holds, power, strength } of seen) {
        expect(holds).toBe(wave === 0);
        if (wave) expect(power / strength).toBeCloseTo(soloOf(state, wave), 1);
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('spielt den neuesten Überfall zuerst ab und nur die mit den eigenen Waffen', () => {
    const state = tick(raidAt(supplied(), HOUR), HOUR + MINUTE + RAID_MS);
    expect(replays(state).map((e) => e.at)).toEqual(state.raidLog.map((e) => e.at).reverse());
    expect(replays({ ...state, faction: 'kael' })).toEqual([]);
  });

  it('angesehene Rückblicke verschwinden, mit dem letzten auch die Meldung, ungesehene nach einem Tag', () => {
    let state = tick(raidAt(supplied(), HOUR), HOUR + MINUTE + RAID_MS);
    const ids = replays(state).map((e) => e.id);
    expect(ids.length).toBeGreaterThan(1);
    for (const [n, id] of ids.entries()) {
      expect(state.raidNews).not.toBeNull();
      state = markSeen(state, id);
      expect(replays(state).map((e) => e.id)).toEqual(ids.slice(n + 1));
    }
    expect(state.raidNews).toBeNull();
    const old = tick(raidAt(supplied(), HOUR), HOUR + MINUTE);
    expect(replays({ ...old, simTime: old.simTime + 25 * HOUR })).toEqual([]);
  });

  it('draußen bringt Verteidigen nichts und raubt niemand etwas', () => {
    for (const faction of FACTION_IDS) {
      const before = raidAt(supplied(1, 5, faction), HOUR);
      const after = tick(before, HOUR + MINUTE);
      expect(after.raidNews).toEqual(expect.not.objectContaining({ stolen: expect.anything() }));
      expect(after.raidNews).not.toHaveProperty('loot');
    }
  });
});

describe('Spielstand', () => {
  it('übernimmt Rückblicke aus Stand 14 als Rudel mit einem Treffer', () => {
    const { raidWaves, ...old } = supplied();
    const wear = { key: 'road:1', hit: [100, 70], guns: [] };
    const loaded = parseSave(serialize({ ...old, v: 14, raidLog: [{ holds: false, wear, tiles: [], damage: [] }, { holds: true, wear, tiles: [], damage: [] }] }));
    expect(loaded).toMatchObject({ v: SAVE_VERSION, raidWaves: {} });
    expect(loaded.raidLog).toMatchObject([
      { wave: 1, size: 5, wear: { hits: [{ key: 'road:1', hit: [100, 70] }] } },
      { wave: 1, size: 5, wear: { hits: [] } },
    ]);
  });

  it('gibt Türmen aus Stand 10 die Stufe des höchsten Leitstands', () => {
    const { raidLog, raidWarned, ...old } = finishBuild(startTower(withPost(), bestTowerSpot(withPost()), 0), 0);
    const [{ lvl, ...tower }] = old.roadTowers;
    old.outposts = old.outposts.map((o) => ({ ...o, buildings: o.buildings.map((b) => (b.type === 'command' ? { ...b, lvl: 3 } : b)) }));
    const loaded = parseSave(serialize({ ...old, v: 10, roadTowers: [tower] }));
    expect(loaded).toMatchObject({ v: SAVE_VERSION, roadTowers: [{ ...tower, lvl: 3 }], raidLog: [], raidWarned: {} });
  });

  it('übersteht Speichern und übernimmt Stand 9 mit einem Tag Ruhe', () => {
    const state = finishBuild(startTower(supplied(), bestTowerSpot(supplied()), 0), 0);
    expect(parseSave(serialize(state))).toEqual(state);
    const { roadTowers, raids, cuts, raidPeace, raidNews, ...old } = supplied();
    const loaded = tick(parseSave(serialize({ ...old, v: 9 })), 2 * HOUR);
    expect(loaded).toMatchObject({ v: SAVE_VERSION, roadTowers: [], cuts: [], raidPeace: 26 * HOUR });
    expect(raidsActive(loaded)).toBe(false);
  });

  it('eine zurückgestellte Uhr verschiebt Überfälle und Unterbrechungen mit', () => {
    const state = tick(raidAt(supplied(), 10 * MINUTE), 11 * MINUTE);
    const back = tick(state, MINUTE);
    expect(back.cuts[0].until).toBe(state.cuts[0].until - 10 * MINUTE);
  });
});
