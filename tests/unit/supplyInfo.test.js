import { describe, expect, it } from 'vitest';
import { startBuild } from '../../src/game/build.js';
import { crewSlots } from '../../src/game/crews.js';
import { foundBlocker, startFounding, supplyOf } from '../../src/game/outposts.js';
import { roadKey } from '../../src/game/condition.js';
import { lodesOf } from '../../src/game/lodes.js';
import { roadWay, segmentTile } from '../../src/game/roads.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { isTrouble, outpostSupply, stationSupply, supplyOverview, towerSupplyInfo } from '../../src/game/supplyInfo.js';
import { finishBuild, tick } from '../../src/game/time.js';

const HOUR = 3600000;
const MINUTE = 60000;

function colony() {
  const state = createState(1, 0);
  const world = worldFor(1);
  // Kern 5 erlaubt Außenposten, Überfälle stören hier nur.
  state.base.buildings[0].lvl = 5;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  state.people.staff = 16 * crewSlots(state);
  return fill(state);
}
const fill = (state) => ({ ...state, res: { ...state.res, alloy: 1e5, titan: 500, energy: 4000, food: 4000, water: 4000 } });

/** Außenposten mit Turm, auf Wunsch mit Straße. */
function post(road = true) {
  const world = worldFor(1);
  let state = colony();
  search: for (let y = 0; y < world.h; y++) {
    for (let x = 0; x + 8 <= world.w; x++) {
      if (foundBlocker(state, x, y) !== null) continue;
      state = fill(finishBuild(startFounding(state, x, y, 0), 0));
      break search;
    }
  }
  if (road) state = fill(finishBuild(startRoad(state, state.outposts[0].id, [], 0), 0));
  for (let i = 0; i < 64; i++) {
    const next = startBuild(state, 'turret', i % 8, Math.floor(i / 8), 0, state.outposts[0].id);
    if (next !== state) return fill(finishBuild(next, 0));
  }
  throw new Error('kein Platz');
}

function mine() {
  const world = worldFor(1);
  let state = colony();
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, 1)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = fill(finishBuild(startStation(state, lode.key, 0), 0));
  return fill(finishBuild(startRoad(state, state.stations[0].id, [], 0), 0));
}

const low = (state, percent) => ({ ...state, supply: { ...state.supply, [state.outposts[0].id]: percent } });
/** Die erste Straßenkachel zum Ziel ist bis `until` unterbrochen. */
function cut(state, target, until) {
  const { seg, tile } = segmentTile(worldFor(1), roadWay(state, target)[0]);
  const key = roadKey({ seg, tile });
  return { ...state, cuts: [{ key, kind: 'road', seg, tile, at: 0, by: 'x', until }] };
}
/** Der tatsächliche Zeitpunkt, an dem die Versorgung wieder bei 100 % steht. */
function reallyFull(state) {
  let now = state.lastTick;
  while (supplyOf(state, state.outposts[0]) < 100 && now < 20 * HOUR) {
    now += MINUTE;
    state = tick({ ...state, res: { ...state.res, energy: 4000, food: 4000 } }, now);
  }
  return now;
}

describe('Versorgung eines Außenpostens', () => {
  it('nennt den Bedarf, und dass er ankommt', () => {
    const state = post();
    const info = outpostSupply(state, state.outposts[0]);
    expect(info).toMatchObject({ status: 'ok', percent: 100, fullAt: null });
    expect(info.needs).toHaveLength(1);
    expect(info.needs[0].id).toBe('energy');
    expect(info.needs[0].perHour).toBe(12);
    expect(info.needs[0].gets).toBeCloseTo(12);
  });

  it('sagt voraus, wann er wieder voll ist', () => {
    const state = low(post(), 40);
    const info = outpostSupply(state, state.outposts[0]);
    expect(info.status).toBe('filling');
    expect(info.fullAt - state.simTime).toBe(HOUR);
    expect(Math.abs(reallyFull(state) - info.fullAt)).toBeLessThanOrEqual(2 * MINUTE);
  });

  it('rechnet eine Unterbrechung mit ein', () => {
    const base = post();
    const state = cut(base, base.outposts[0], 2 * HOUR);
    const info = outpostSupply(state, state.outposts[0]);
    expect(info).toMatchObject({ status: 'cut', backAt: 2 * HOUR });
    // Zwei Stunden minus 15 je Stunde, danach 30 Punkte auffüllen.
    expect(info.fullAt).toBe(2.5 * HOUR);
    expect(info.needs[0].gets).toBe(0);
    expect(Math.abs(reallyFull(cut(low(base, 99), base.outposts[0], 2 * HOUR)) - info.fullAt)).toBeLessThanOrEqual(3 * MINUTE);
  });

  it('nennt den fehlenden Rohstoff ohne erfundene Zeit', () => {
    const state = low(post(), 40);
    state.base = { ...state.base, buildings: state.base.buildings.map((b) => ({ ...b, lvl: 0 })) };
    state.res = { ...state.res, energy: 0 };
    const info = outpostSupply(state, state.outposts[0]);
    expect(info).toMatchObject({ status: 'short', fullAt: null });
    expect(info.needs[0].gets).toBe(0);
  });

  it('unterscheidet keine Straße und Straße im Bau', () => {
    const state = post(false);
    expect(outpostSupply(state, state.outposts[0])).toMatchObject({ status: 'none', backAt: null, fullAt: null });
    const building = startRoad(state, state.outposts[0].id, [], 0);
    const info = outpostSupply(building, building.outposts[0]);
    expect(info.status).toBe('road');
    expect(info.backAt).toBe(building.works[0].buildEnd);
    expect(info.fullAt).toBeGreaterThan(info.backAt);
  });
});

describe('Stationen, Türme und Übersicht', () => {
  it('Station: läuft, ruht bei vollem Lager, steht bei Unterbrechung', () => {
    const state = { ...mine() };
    state.res = { ...state.res, titan: 0 };
    const [station] = state.stations;
    expect(stationSupply(state, station).status).toBe('ok');
    expect(stationSupply({ ...state, res: { ...state.res, titan: 1e6 } }, station).status).toBe('rest');
    expect(stationSupply(cut(state, station, HOUR), station)).toMatchObject({ status: 'cut', backAt: HOUR });
  });

  it('Turm: nennt den Außenposten, von dem er lebt', () => {
    const state = low(post(), 40);
    const { x, y } = (() => {
      const world = worldFor(1);
      const at = roadWay(state, state.outposts[0])[2];
      return { x: at % world.w, y: Math.floor(at / world.w) };
    })();
    const tower = { id: 'tx', ...segmentTile(worldFor(1), y * worldFor(1).w + x), lvl: 1 };
    const info = towerSupplyInfo(state, tower);
    expect(info).toMatchObject({ from: state.outposts[0].id, percent: 40, status: 'filling' });
    // Aurora braucht Energie für den Turm selbst, Ferron für die Straßen, Kael gar keine.
    const armed = { ...state, roadTowers: [tower] };
    const inFaction = (faction, res = {}) => towerSupplyInfo({ ...armed, faction, ...res }, tower);
    expect(inFaction('aurora').needs).toMatchObject([{ id: 'energy', perHour: 4, road: false }]);
    expect(inFaction('ferron').needs[0].road).toBe(true);
    expect(inFaction('kael').needs).toEqual([]);
    const empty = { towersDark: true, res: { ...state.res, energy: 0 }, base: { ...state.base, buildings: state.base.buildings.map((b) => ({ ...b, lvl: 0 })) } };
    expect(inFaction('aurora', empty)).toMatchObject({ status: 'short', percent: 25, from: null });
    expect(inFaction('ferron', empty).status).toBe('short');
    expect(inFaction('aurora', { towersDark: true }).status).toBe('filling');
  });

  it('stellt das Dringendste nach oben und ändert den Spielstand nicht', () => {
    const base = post();
    const state = cut(base, base.outposts[0], HOUR);
    const before = JSON.stringify(state);
    const [first] = supplyOverview(state);
    expect(first.kind).toBe('outpost');
    expect(isTrouble(first.info)).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
    expect(supplyOverview(colony())).toEqual([]);
  });
});
