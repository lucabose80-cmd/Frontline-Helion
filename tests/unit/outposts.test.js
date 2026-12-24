import { describe, expect, it } from 'vitest';
import { buildBlocker, cancelBuild, startBuild, startUpgrade, upgradeBlocker, upgradeCost } from '../../src/game/build.js';
import { crewBusy, crewSlots } from '../../src/game/crews.js';
import {
  defense,
  foundBlocker,
  leaveOutpost,
  outpostLimit,
  outsideJobs,
  startFounding,
  supplyOf,
} from '../../src/game/outposts.js';
import { behind, isConnected, neighbours, roadLegs, roadWay, segmentTile } from '../../src/game/roads.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { revealRect, worldFor } from '../../src/game/sight.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { relayTargets, startRoad, stationLimit } from '../../src/game/stations.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kern 5, alles aufgedeckt, reichlich Vorräte. */
function colony(seed = 1, lvl = 5) {
  const state = createState(seed, 0);
  const world = worldFor(seed);
  state.base.buildings[0].lvl = lvl;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 500, energy: 4000, food: 4000, water: 4000 });
  state.people.staff = 16 * crewSlots(state);
  return state;
}

function spot(state) {
  const world = worldFor(state.seed);
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x + 8 <= world.w; x++) if (foundBlocker(state, x, y) === null) return { x, y };
  }
  throw new Error('keine Stelle');
}

function founded(seed = 1, road = true) {
  let state = colony(seed);
  const { x, y } = spot(state);
  state = finishBuild(startFounding(state, x, y, 0), 0);
  Object.assign(state.res, { alloy: 1e5, energy: 4000, food: 4000 });
  if (road) state = finishBuild(startRoad(state, state.outposts[0].id, [], 0), 0);
  return state;
}

/** Turm auf der ersten freien Kachel. */
function withTurret(state) {
  const post = state.outposts[0];
  for (let i = 0; i < 64; i++) {
    const next = startBuild(state, 'turret', i % 8, Math.floor(i / 8), 0, post.id);
    if (next !== state) return finishBuild(next, 0);
  }
  throw new Error('kein Platz');
}

describe('Außenposten gründen', () => {
  it('geht ab Kern 5, kostet Legierung und Titan und belegt einen Trupp', () => {
    expect(outpostLimit(colony(1, 4))).toBe(0);
    const state = colony();
    const { x, y } = spot(state);
    const next = startFounding(state, x, y, 0);
    expect(next.res.alloy).toBe(state.res.alloy - 2500);
    expect(next.res.titan).toBe(state.res.titan - 150);
    expect(crewBusy(next)).toBe(false); // Kern 5 hat zwei Trupps
    expect(next.works[0]).toMatchObject({ kind: 'found', x, y });
    const done = finishBuild(next, 0);
    expect(done.outposts[0].buildings.map((b) => b.type)).toEqual(['command']);
    expect(stationLimit(done)).toBe(stationLimit(state) + 1);
    expect(foundBlocker(done, x, y)).toBe('limit');
  });

  it('geht nicht im Heimatsektor und nicht im Dunkeln', () => {
    const state = colony();
    const { x, y } = spot(state);
    expect(foundBlocker({ ...state, known: {} }, x, y)).toBe('dark');
    expect(foundBlocker(state, 0, 0)).toBe('sector');
  });
});

describe('Bauen im Außenposten', () => {
  it('baut Türme mit Anmarsch und deckelt die Stufe am Leitstand', () => {
    let state = founded();
    const post = state.outposts[0];
    const started = [...Array(64).keys()]
      .map((i) => startBuild(state, 'turret', i % 8, Math.floor(i / 8), 0, post.id))
      .find((next) => next !== state);
    const job = outsideJobs(started)[0];
    const building = started.outposts[0].buildings[1];
    expect(job.march).toBeGreaterThan(0);
    expect(job.buildEnd).toBe((job.march + 30) * 1000);
    expect(cancelBuild(started, building.id).res.alloy).toBe(state.res.alloy);
    state = withTurret(state);
    const turret = state.outposts[0].buildings[1];
    expect(upgradeBlocker(state, turret)).toBe('core');
    expect(buildBlocker(state, 'habitat', 0, 0, post.id)).toBe('type');
    expect(buildBlocker(state, 'turret', 0, 0)).toBe('type');
  });

  it('Leitstand lässt sich bis Stufe 3 ausbauen', () => {
    let state = founded();
    const command = () => state.outposts[0].buildings[0];
    for (let lvl = 2; lvl <= 3; lvl++) state = finishBuild(startUpgrade(state, command().id, 0), 0);
    expect(command().lvl).toBe(3);
    expect(upgradeBlocker(state, command())).toBe('max');
    expect(upgradeCost(state, command())).toEqual({ alloy: 700 });
  });
});

describe('Versorgung', () => {
  it('sinkt ohne Straße um 15 Punkte je Stunde, nie unter 25', () => {
    const state = withTurret(founded(1, false));
    const post = state.outposts[0];
    expect(isConnected(state, post)).toBe(false);
    expect(supplyOf(shiftTime(state, HOUR, 0), post)).toBeCloseTo(85, 0);
    expect(supplyOf(shiftTime(state, 8 * HOUR, 0), post)).toBe(25);
    expect(defense(shiftTime(state, 8 * HOUR, 0), post)).toBe(3);
  });

  it('bleibt voll mit Straße und vollem Lager und verbraucht Energie', () => {
    const state = withTurret(founded());
    const post = state.outposts[0];
    expect(isConnected(state, post)).toBe(true);
    const later = shiftTime(state, HOUR, 0);
    expect(supplyOf(later, post)).toBe(100);
    expect(defense(later, post)).toBe(13);
  });

  it('rechnet am Stück wie in vielen Schritten', () => {
    const state = withTurret(founded(1, false));
    let online = state;
    for (let t = 1; t <= 120; t++) online = tick(online, t * 60000);
    expect(online.supply).toEqual(tick(state, 2 * HOUR).supply);
  });
});

describe('Aufgeben und Spielstand', () => {
  it('gibt die halben Gründungskosten zurück und laufende Bauten ganz', () => {
    const state = founded();
    const post = state.outposts[0];
    const busy = startUpgrade(state, post.buildings[0].id, 0);
    const left = leaveOutpost(busy, post.id, upgradeCost, 0);
    expect(left.outposts).toEqual([]);
    expect(left.res.alloy).toBe(state.res.alloy + 1250);
    expect(left.res.titan).toBe(state.res.titan + 75);
  });

  it('übersteht Speichern und übernimmt Stand 7', () => {
    const state = withTurret(founded());
    expect(parseSave(serialize(state)).outposts).toEqual(state.outposts);
    const old = { ...createState(1, 0), v: 7 };
    delete old.supply;
    expect(parseSave(serialize(old))).toMatchObject({ v: SAVE_VERSION, outposts: [], supply: {} });
  });
});

/** Basis › Posten 1 › Posten 2, die zweite Straße geht vom ersten Posten aus. */
function chain(seed = 1) {
  let state = colony(seed, 7);
  for (let n = 0; n < 2; n++) {
    const { x, y } = spot(state);
    state = finishBuild(startFounding(state, x, y, 0), 0);
    Object.assign(state.res, { alloy: 1e5, titan: 600, energy: 4000, food: 4000 });
  }
  const [near, far] = state.outposts;
  state = finishBuild(startRoad(state, near.id, [], 0), 0);
  return finishBuild(startRoad(state, far.id, [], 0, near.id), 0);
}

const cutAt = (state, tile) => ({
  ...state,
  cuts: [{ key: 'x', kind: 'road', ...segmentTile(worldFor(state.seed), tile), at: 0, by: 'dev', until: state.simTime + 20 * 60000 }],
});

describe('Versorgungskette', () => {
  it.each([1, 2, 3])('führt von der Basis über Posten 1 zu Posten 2 (Seed %i)', (seed) => {
    const state = chain(seed);
    const [near, far] = state.outposts;
    const legs = roadLegs(state, far);
    expect(legs.map((l) => [l.from, l.to])).toEqual([
      [null, near.id],
      [near.id, far.id],
    ]);
    expect(legs.flatMap((l) => l.tiles)).toEqual(roadWay(state, far));
    const world = worldFor(seed);
    for (const { tiles } of legs) {
      for (let n = 1; n < tiles.length; n++) expect(neighbours(world, tiles[n])).toContain(tiles[n - 1]);
    }
    expect(behind(state, near)).toEqual([far.id]);
    expect(behind(state, far)).toEqual([]);
    expect(relayTargets(state, near)).toEqual([]);
  });

  it('eine Lücke vorn trifft alles dahinter, eine hinten nur das Ende', () => {
    const state = chain();
    const [near, far] = state.outposts;
    const [first, second] = roadLegs(state, far);
    const front = cutAt(state, first.tiles[1]);
    expect([near, far].map((o) => isConnected(front, o))).toEqual([false, false]);
    const later = tick(front, 10 * 60000);
    expect(supplyOf(later, near)).toBeLessThan(100);
    expect(supplyOf(later, far)).toBeLessThan(100);
    const back = cutAt(state, second.tiles[0]);
    expect([near, far].map((o) => isConnected(back, o))).toEqual([true, false]);
  });

  it('ohne den Posten in der Mitte ist die Kette unterbrochen', () => {
    const state = chain();
    const [near, far] = state.outposts;
    expect(isConnected(leaveOutpost(state, near.id, () => ({})), far)).toBe(false);
  });
});
