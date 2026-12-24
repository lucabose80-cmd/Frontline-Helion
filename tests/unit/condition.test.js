import { describe, expect, it } from 'vitest';
import { conditionOf, dimOf, outputOf, stageOf, strengthShare } from '../../src/game/condition.js';
import { lodesOf } from '../../src/game/lodes.js';
import { lineOutput, repairTime, roadOutput, sendRepair } from '../../src/game/repairs.js';
import { roadWay, segmentTile } from '../../src/game/roads.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { finishBuild, tick } from '../../src/game/time.js';
import { crewSlots } from '../../src/game/crews.js';

const HOUR = 3600000;

/** Titanstation mit Straße. Der Kern bleibt unter Stufe 5, also kommt kein Überfall dazwischen. */
function connected(seed = 1) {
  const world = worldFor(seed);
  let state = createState(seed, 0);
  state.base.buildings[0].lvl = 4;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 100 });
  state.people.staff = 8 * crewSlots(state);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  return finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
}
const roadKeys = (state) => roadWay(state, state.stations[0]).map((i) => {
  const { seg, tile } = segmentTile(worldFor(state.seed), i);
  return `road:${seg}:${tile}`;
});

describe('Zustand', () => {
  it('hat vier Stufen mit festen Grenzen', () => {
    expect([100, 75, 74.9, 50, 49.9, 25, 24.9, 0].map(stageOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect([100, 75, 74, 50, 49].map(dimOf)).toEqual([0, 0, 1, 1, 2]);
  });

  it('schwächt die Abwehr, aber nie unter ein Viertel', () => {
    const state = { wear: { 'tower:1': 10 } };
    expect(outputOf(state, 'tower:1')).toBe(0.6);
    expect(strengthShare(state, 'tower:1', 100)).toBe(60);
    expect(strengthShare(state, 'tower:1', 25)).toBe(25);
  });

  it('zählt beim Ertrag die Station mal die schlechteste Kachel der Straße', () => {
    const state = connected();
    const id = `station:${state.stations[0].id}`;
    const keys = roadKeys(state);
    expect(lineOutput(state, state.stations[0], id)).toBe(1);
    const worn = { ...state, wear: { [id]: 60, [keys[0]]: 60, [keys.at(-1)]: 20 } };
    expect(roadOutput(worn, state.stations[0])).toBe(0.6);
    expect(lineOutput(worn, state.stations[0], id)).toBeCloseTo(0.54);
  });
});

describe('Heilen', () => {
  it('geht mit 5 Punkten je Stunde und offline wie online', () => {
    const state = connected();
    const id = `station:${state.stations[0].id}`;
    const worn = { ...state, wear: { [id]: 40 } };
    let online = worn;
    for (let n = 1; n <= 40; n++) online = tick(online, (n * 4 * HOUR) / 40);
    const offline = tick(worn, 4 * HOUR);
    expect(conditionOf(offline, id)).toBeCloseTo(60, 0);
    expect(offline.wear).toEqual(online.wear);
    expect(tick(offline, 11.9 * HOUR).wear).not.toEqual({});
  });

  it('braucht die Verbindung zur Basis', () => {
    const state = connected();
    const id = `station:${state.stations[0].id}`;
    const alone = tick({ ...state, roads: {}, wear: { [id]: 40 } }, 2 * HOUR);
    expect(conditionOf(alone, id)).toBe(40);
  });

  it('vergisst Schäden an Abgerissenem', () => {
    const state = connected();
    expect(tick({ ...state, stations: [], wear: { [`station:${state.stations[0].id}`]: 40 } }, HOUR).wear).toEqual({});
  });

  it('erledigt ein Trupp für das ganze Straßenstück, schwere Schäden dauern länger', () => {
    const state = connected();
    const keys = roadKeys(state);
    const light = { ...state, wear: { [keys[1]]: 70 } };
    const heavy = { ...state, wear: { [keys[1]]: 70, [keys[3]]: 10 } };
    expect(repairTime(heavy, keys[1])).toBeGreaterThan(repairTime(light, keys[1]));
    const sent = sendRepair(heavy, keys[1], 0);
    expect(tick(sent, sent.works[0].buildEnd + 10000).wear).toEqual({});
  });
});

describe('Spielstand', () => {
  it('übersteht Speichern, Stand 11 kommt heil und mit seinem Rückblick an', () => {
    const state = { ...connected(), wear: { 'base:1': 40 } };
    expect(parseSave(serialize(state)).wear).toEqual({ 'base:1': 40 });
    const { wear, ...old } = connected();
    expect(parseSave(serialize({ ...old, v: 11 }))).toMatchObject({ v: SAVE_VERSION, wear: {}, stations: old.stations });
  });
});
