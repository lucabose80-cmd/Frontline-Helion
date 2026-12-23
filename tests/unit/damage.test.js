import { describe, expect, it } from 'vitest';
import { CUT_MS, SCAR_MS } from '../../src/game/balance.js';
import { finishBuild } from '../../src/game/time.js';
import { lodesOf } from '../../src/game/lodes.js';
import { raidPlan, sendRepair, strike } from '../../src/game/raiders.js';
import { crewSlots } from '../../src/game/crews.js';
import { roadWay, segmentTile } from '../../src/game/roads.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { ringGeometry, ringMarks } from '../../src/render/drawRing.js';
import { damageAt, isDamaged, repairersAway, repairTeam } from '../../src/render/effects/damage.js';
import { tick } from '../../src/game/time.js';
import { raiderPoint, raidersAt, replayAt, replayFrom, replayMs } from '../../src/render/effects/raids.js';
import { figureShares } from '../../src/render/figures/crowd.js';

/** Titanstation im Heimatsektor mit Straße, in der Mitte getroffen. */
function damaged(seed = 1) {
  const world = worldFor(seed);
  let state = createState(seed, 0);
  state.base.buildings[0].lvl = 5;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 100 });
  state.people.staff = 8 * crewSlots(state);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  const way = roadWay(state, state.stations[0]);
  strike(state, { kind: 'road', ...segmentTile(world, way[way.length >> 1]) }, 0, 'test');
  return state;
}

describe('Schäden', () => {
  it('zeigen erst den Krater, dann einen Tag lang die geflickte Stelle', () => {
    const state = damaged();
    expect(isDamaged(state)).toBe(true);
    expect(damageAt(state, CUT_MS / 2)[0]).toMatchObject({ phase: 'damaged', progress: 0.5 });
    expect(damageAt(state, CUT_MS)[0].phase).toBe('scar');
    expect(damageAt(state, SCAR_MS)).toEqual([]);
  });

  it('lassen zwei Leute hinlaufen, die genau zum Ende fertig sind', () => {
    const state = damaged();
    const [cut] = state.cuts;
    expect(repairTeam(state, cut, 1000)).toBeNull();
    expect(repairTeam(state, cut, 20100).pose).toBe('walk');
    expect(repairTeam(state, cut, CUT_MS - 1).pose).toBe('build');
    expect(repairTeam(state, cut, CUT_MS + 1).pose).toBe('cheer');
    // Sie fehlen so lange unter den Leuten der Basis, wenn sie von dort kommen.
    expect(repairersAway(state, CUT_MS - 1)).toBe(repairTeam(state, cut, CUT_MS - 1).home ? 2 : 0);
    expect(repairersAway({ seed: 1 }, 0)).toBe(0);
    expect(figureShares(state).total).toBeGreaterThan(2);
  });

  it('überlassen die Arbeit einem geschickten Trupp', () => {
    const state = sendRepair(damaged(), damaged().cuts[0].key, 0);
    expect(state.works).toHaveLength(1);
    expect(repairTeam(state, state.cuts[0], CUT_MS / 2)).toBeNull();
  });

  it('verschwinden mit der abgerissenen Straße', () => {
    expect(damageAt({ ...damaged(), roads: {} }, 1000)).toEqual([]);
  });

  it('werden auf dem Ring zu einem Zeichen mit Zahl, wenn sie nah beieinander liegen', () => {
    const state = damaged();
    const world = worldFor(1);
    strike(state, { kind: 'station', id: state.stations[0].id }, 10, 'test');
    const tiny = ringGeometry({ width: 100, height: 100 }, world, 0);
    expect(ringMarks(tiny, world, state, 1000)).toMatchObject([{ count: 2, repairing: false }]);
    expect(ringMarks(tiny, world, state, CUT_MS + 10)).toEqual([]);
  });
});

describe('Rückblick', () => {
  it('spielt den ganzen Überfall in Sekunden ab und beginnt erst im bekannten Land', () => {
    let state = damaged();
    const [raid] = raidPlan(state);
    state = tick({ ...state, cuts: [], raids: Object.fromEntries(raidPlan(state).map((r, i) => [r.nest, i ? 1e12 : 0])) }, 3600000);
    const [entry] = state.raidLog;
    expect(replayFrom(state, entry)).toBe(0);
    expect(replayAt(state, entry, 0).walked).toBe(0);
    const end = replayAt(state, entry, replayMs(state, entry));
    expect(end.walked).toBe(raid.tiles.length - 1);
    expect(end.over).toBeGreaterThan(0);
    expect(replayMs(state, entry)).toBeLessThan(60000);
    const world = worldFor(1);
    const last = raid.tiles.at(-1);
    const dark = { ...state, known: revealRect({}, world, { x: last % world.w, y: Math.floor(last / world.w), w: 1, h: 1 }) };
    expect(replayAt(dark, entry, 0).walked).toBeGreaterThan(0);
  });
});

describe('Streuner unterwegs', () => {
  it('laufen vom Nest los und stehen zuletzt am Ziel', () => {
    const state = damaged();
    const [raid] = raidPlan(state);
    state.raids = { [raid.nest]: 0 };
    const world = worldFor(1);
    const [start] = raidersAt(state, 0);
    expect(raiderPoint(start)).toEqual({ x: (raid.tiles[0] % world.w) + 0.5, y: Math.floor(raid.tiles[0] / world.w) + 0.5 });
    const [end] = raidersAt(state, 1e7);
    expect(end.walked).toBe(raid.tiles.length - 1);
    expect(end.fading).toBeNull();
    expect(raidersAt(state, -1)).toEqual([]);
  });
});
