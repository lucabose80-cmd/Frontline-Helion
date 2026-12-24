import { describe, expect, it } from 'vitest';
import { crewSlots } from '../../src/game/crews.js';
import { roadKey } from '../../src/game/condition.js';
import { lodesOf } from '../../src/game/lodes.js';
import { paveOffer, paveWork, startPaving, stretchLevel } from '../../src/game/paving.js';
import { strike } from '../../src/game/raiders.js';
import { healPerHour, repairTime } from '../../src/game/repairs.js';
import { changeRoads, isConnected, roadCost, roadLevel, roadStretch, roadWay, segmentTile } from '../../src/game/roads.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { cancelWork, removalRefund, removeRoad, startRoad, startStation } from '../../src/game/stations.js';
import { finishBuild } from '../../src/game/time.js';

/** Station mit Straße. at: eine Stelle der Straße, tiles: ihr Stück. */
function road(core = 8, seed = 1) {
  const world = worldFor(seed);
  let state = createState(seed, 0);
  state.base.buildings[0].lvl = core;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  state.raidPeace = 1e12;
  state.res.alloy = 1e5;
  state.people.staff = 16 * crewSlots(state);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  const [i] = roadWay(state, state.stations[0]);
  const at = [i % world.w, Math.floor(i / world.w)];
  return { state, world, at, i, tiles: roadStretch(state, ...at) };
}
const paved = (state, at) => finishBuild(startPaving(state, ...at, state.lastTick), state.lastTick);

describe('Straßen ausbauen', () => {
  it('hebt ein ganzes Stück Stufe um Stufe bis 3', () => {
    const { state, at, tiles } = road();
    expect(stretchLevel(state, tiles)).toBe(1);
    const base = roadCost(state, tiles).alloy;
    expect(paveOffer(state, ...at)).toMatchObject({ lvl: 2, cost: { alloy: base * 2 }, blocker: null });
    const two = paved(state, at);
    expect(tiles.every((i) => roadLevel(two, i) === 2)).toBe(true);
    expect(two.res.alloy).toBeCloseTo(state.res.alloy - base * 2, 0);
    expect(paveOffer(two, ...at)).toMatchObject({ lvl: 3, cost: { alloy: base * 4 } });
    const three = paved(two, at);
    expect(tiles.every((i) => roadLevel(three, i) === 3)).toBe(true);
    expect(paveOffer(three, ...at).blocker).toBe('max');
    expect(isConnected(three, three.stations[0])).toBe(true);
  });

  it('braucht Kern 5 und 8, Legierung, einen Trupp und läuft je Stück nur einmal', () => {
    expect(paveOffer(road(4).state, ...road(4).at).blocker).toBe('core');
    const { state, at, tiles } = road(5);
    expect(paveOffer({ ...state, res: { ...state.res, alloy: 1 } }, ...at).blocker).toBe('cost');
    const running = startPaving(state, ...at, 0);
    expect(paveWork(running, tiles)).toMatchObject({ kind: 'pave', lvl: 2 });
    expect(paveOffer(running, ...at).blocker).toBe('working');
    expect(startPaving(running, ...at, 0)).toBe(running);
    expect(paveOffer(paved(state, at), ...at).blocker).toBe('core');
    const back = cancelWork(running, running.works[0].id, 0);
    expect(back.res.alloy).toBe(state.res.alloy);
    expect(stretchLevel(back, tiles)).toBe(1);
  });

  it('bringt bei gemischten Stücken zuerst die niedrigsten Kacheln nach', () => {
    const { state, world, at, tiles } = road();
    const mixed = { ...state, paved: [changeRoads(world, {}, tiles.slice(1)), {}] };
    expect(paveOffer(mixed, ...at)).toMatchObject({ lvl: 2, tiles: [tiles[0]] });
  });

  it('verkürzt Unterbrechung, Heilen und Reparatur: 20, 15 und 10 Minuten', () => {
    const { state, world, at, i } = road();
    const two = paved(state, at);
    const steps = [state, two, paved(two, at)];
    const target = { kind: 'road', ...segmentTile(world, i) };
    const key = roadKey(target);
    const minutes = steps.map((s) => {
      const draft = { ...s, wear: { [key]: 30 } };
      strike(draft, target, 0, 'test');
      return draft.cuts[0].until / 60000;
    });
    expect(minutes).toEqual([20, 15, 10]);
    const pace = steps.map((s) => healPerHour(state, 'station:1') / healPerHour(s, key));
    expect(pace.map((v) => Math.round(v * 100))).toEqual([100, 75, 50]);
    const times = steps.map((s) => repairTime({ ...s, wear: { [key]: 10 } }, key));
    expect(times[0]).toBeGreaterThan(times[1]);
    expect(times[1]).toBeGreaterThan(times[2]);
  });

  it('gibt beim Abreißen die Hälfte aller Stufen zurück und vergisst sie', () => {
    const { state, at, tiles } = road();
    const two = paved(state, at);
    expect(removalRefund(two, ...at).alloy).toBe(Math.floor((roadCost(state, tiles).alloy * 3) / 2));
    // Ein laufender Ausbau kommt voll zurück.
    const running = startPaving(two, ...at, 0);
    const gone = removeRoad(running, ...at, 0);
    expect(gone.works).toEqual([]);
    expect(gone.res.alloy).toBeCloseTo(two.res.alloy + removalRefund(two, ...at).alloy, 5);
    expect(roadLevel(gone, tiles[0])).toBe(1);
  });

  it('übernimmt alte Spielstände mit Stufe 1 und speichert die Stufen', () => {
    const { state, at, tiles } = road();
    const { paved: _, ...rest } = state;
    const loaded = parseSave(JSON.stringify({ ...rest, v: 12 }));
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(stretchLevel(loaded, tiles)).toBe(1);
    expect(stretchLevel(parseSave(serialize(paved(state, at))), tiles)).toBe(2);
  });
});
