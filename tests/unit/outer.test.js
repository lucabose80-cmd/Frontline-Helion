import { describe, expect, it } from 'vitest';
import { startUpgrade, upgradeBlocker, upgradeCost } from '../../src/game/build.js';
import { crewSlots } from '../../src/game/crews.js';
import { lodesOf } from '../../src/game/lodes.js';
import { createWorld, MAX_PLOT, ownHomeIndex, SOLO_SEGMENTS, TERRAIN_TYPES } from '../../src/game/ring.js';
import { insertPoint, isConnected, planRoad, rectTiles, roadStretch } from '../../src/game/roads.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { homePlot, inSight, revealRect, worldFor } from '../../src/game/sight.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import {
  cancelWork,
  leaveStation,
  outerCap,
  removeRoad,
  roadOffer,
  startRoad,
  startStation,
  stationBlocker,
  upgradeStation,
} from '../../src/game/stations.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kolonie mit Kern lvl, alles aufgedeckt, reichlich Vorräte. */
function colony(seed, lvl = 3) {
  const state = createState(seed, 0);
  const world = worldFor(seed);
  state.base.buildings[0].lvl = lvl;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, energy: 1000, food: 1e6, water: 1e6 });
  // Überfälle prüft raiders.test.js.
  state.raidPeace = 1e12;
  // 16 Leute je Trupp bauen in der normalen Zeit.
  state.people.staff = 16 * crewSlots(state);
  return state;
}

/** Die Titan-Fundstelle im eigenen Heimatsektor. */
function homeLode(state) {
  const world = worldFor(state.seed);
  const home = world.homes[ownHomeIndex(state.seed)];
  return lodesOf(world, state.seed).find(
    (l) => l.kind === 'titan' && !l.rich && l.x >= home.x && l.x < home.x + 32 && l.y >= home.y && l.y < home.y + 40,
  );
}

/** Station gebaut und (mit road) angeschlossen. */
function supplied(seed, lvl = 3, road = true) {
  let state = colony(seed, lvl);
  state = finishBuild(startStation(state, homeLode(state).key, 0), 0);
  if (road) state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  return state;
}

describe('Fundstellen', () => {
  it('jedes Segment hat in 200 Welten 4 Titan, 2 reiches Titan und 4 Helium auf freiem Boden', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const world = createWorld(seed, [0]);
      const lodes = lodesOf(world, seed);
      expect(lodes.filter((l) => l.kind === 'titan' && !l.rich)).toHaveLength(4);
      expect(lodes.filter((l) => l.kind === 'titan' && l.rich)).toHaveLength(2);
      expect(lodes.filter((l) => l.kind === 'helium')).toHaveLength(4);
      for (const lode of lodes) {
        for (const i of rectTiles(world, { ...lode, w: 3, h: 3 })) expect(TERRAIN_TYPES[world.terrain[i]]).toBe('ground');
      }
    }
  });

  it('liegen nie im Höchst-Baufeld eines Heimatplatzes und bleiben gleich, wenn ein Segment andockt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const world = createWorld(seed, SOLO_SEGMENTS);
      const lodes = lodesOf(world, seed);
      for (const home of world.homes) {
        const plot = { x: home.x + MAX_PLOT.x, y: home.y + MAX_PLOT.y };
        for (const l of lodes) {
          expect(l.x + 3 > plot.x && l.x < plot.x + MAX_PLOT.w && l.y + 3 > plot.y && l.y < plot.y + MAX_PLOT.h).toBe(false);
        }
      }
      expect(lodesOf(createWorld(seed, [...SOLO_SEGMENTS, 5]), seed).slice(0, lodes.length)).toEqual(lodes);
    }
  });

  it('die eigene Titan-Fundstelle ist in 100 Welten per Straße erreichbar', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const state = supplied(seed, 3, false);
      expect(planRoad(state, state.stations[0]), `Seed ${seed}`).not.toBeNull();
    }
  }, 60000);
});

describe('Station', () => {
  it('braucht Kern 3, kostet 200 Legierung und belegt einen Trupp', () => {
    const low = colony(7, 2);
    expect(stationBlocker(low, homeLode(low))).toBe('core');
    const state = colony(7);
    const next = startStation(state, homeLode(state).key, 0);
    expect(next.res.alloy).toBe(state.res.alloy - 200);
    expect(next.works[0]).toMatchObject({ kind: 'station', crew: 0 });
    expect(next.works[0].buildEnd).toBe((next.works[0].march + 300) * 1000);
    expect(stationBlocker(next, homeLode(next))).toBe('taken');
    expect(upgradeBlocker(next, next.base.buildings[0])).toBe('busy');
    const done = tick(next, next.works[0].buildEnd);
    expect(done.stations[0].lvl).toBe(1);
    expect(done.works).toEqual([]);
  });

  it('Abbrechen gibt alles zurück, Aufgeben die Hälfte', () => {
    const state = colony(7);
    const building = startStation(state, homeLode(state).key, 0);
    const back = cancelWork(building, building.works[0].id);
    expect(back.res.alloy).toBe(state.res.alloy);
    expect(back.stations).toEqual([]);
    const done = supplied(7, 3, false);
    expect(leaveStation(done, done.stations[0].id).res.alloy).toBe(done.res.alloy + 100);
  });

  it('wird höchstens bis zur halben Kernstufe ausgebaut', () => {
    let state = supplied(7, 3, false);
    state = finishBuild(upgradeStation(state, state.stations[0].id, 0), 0);
    expect(state.stations[0].lvl).toBe(2);
    expect(upgradeStation(state, state.stations[0].id, 0)).toBe(state);
  });

  it('liefert ohne Straße nichts, mit Straße 3 Titan je Stunde gegen 8 Energie', () => {
    expect(tick(supplied(7, 3, false), HOUR).res.titan).toBe(0);
    const state = supplied(7);
    expect(isConnected(state, state.stations[0])).toBe(true);
    expect(tick(state, HOUR).res.titan).toBeCloseTo(3, 5);
  });

  it('füllt das Lager nur bis 100 je Kernstufe', () => {
    const state = supplied(7);
    state.res.titan = outerCap(state) - 1;
    expect(tick(state, 5 * HOUR).res.titan).toBe(outerCap(state));
  });

  it('gibt Sicht', () => {
    const state = supplied(7, 3, false);
    const { x, y } = state.stations[0];
    expect(inSight(state, worldFor(7), x - 4, y, 0)).toBe(true);
  });
});

describe('Straße', () => {
  it('führt vom Baufeld lückenlos zur Station, kostet je Kachel und lässt sich abreißen', () => {
    let state = supplied(7, 3, false);
    const offer = roadOffer(state, state.stations[0].id, []);
    expect(offer.blocker).toBeNull();
    const world = worldFor(7);
    const plot = new Set(rectTiles(world, homePlot(state, world)));
    expect(offer.plan.fresh.some((i) => plot.has(i))).toBe(false);
    for (let n = 1; n < offer.plan.tiles.length; n++) {
      const [a, b] = [offer.plan.tiles[n - 1], offer.plan.tiles[n]];
      const dy = Math.abs(Math.floor(a / 64) - Math.floor(b / 64));
      expect(Math.abs((a % 64) - (b % 64)) + Math.min(dy, world.h - dy)).toBe(1);
    }
    const started = startRoad(state, state.stations[0].id, [], 0);
    expect(started.res.alloy).toBe(state.res.alloy - offer.cost.alloy);
    expect(isConnected(started, started.stations[0])).toBe(false);
    state = finishBuild(started, 0);
    expect(isConnected(state, state.stations[0])).toBe(true);
    const [first] = offer.plan.fresh;
    const at = [first % 64, Math.floor(first / 64)];
    expect(roadStretch(state, ...at).length).toBe(offer.plan.fresh.length);
    const gone = removeRoad(state, ...at);
    expect(isConnected(gone, gone.stations[0])).toBe(false);
    expect(gone.res.alloy).toBe(state.res.alloy + Math.floor(offer.cost.alloy / 2));
  });

  it('geht nicht durchs Dunkle', () => {
    const state = supplied(7, 3, false);
    state.known = {};
    expect(planRoad({ ...state }, state.stations[0])).toBeNull();
  });

  it('eine Lücke trennt, auch schräg', () => {
    const state = supplied(7);
    const [segment] = Object.keys(state.roads);
    const cut = { ...state, roads: { ...state.roads, [segment]: state.roads[segment].filter((_, i) => i !== 2) } };
    // Die Kachelliste ist sortiert; irgendeine Lücke auf einem Weg ohne Umweg trennt.
    expect(isConnected(cut, cut.stations[0])).toBe(false);
  });

  it('online wie offline, während sie fertig wird', () => {
    const state = startRoad(supplied(7, 3, false), 1, [], 0);
    let online = state;
    for (let t = 1000; t <= HOUR; t += 1000) online = tick(online, t);
    const offline = tick(state, HOUR);
    expect(offline.res.titan).toBeCloseTo(online.res.titan, 5);
    expect(offline.roads).toEqual(online.roads);
    expect(offline.res.titan).toBeGreaterThan(2);
  });
});

describe('Nachtbetrieb', () => {
  it('läuft mit Helium bis zu 4 Stunden länger', () => {
    const state = supplied(7, 5);
    state.res.helium = 100;
    const after = tick(state, 14 * HOUR);
    expect(after.res.helium).toBeCloseTo(80, 5);
    expect(after.res.titan).toBeCloseTo(36, 5);
  });

  it('läuft nur, solange Helium da ist, und lässt sich abschalten', () => {
    const state = supplied(7, 5);
    state.res.helium = 5;
    expect(tick(state, 14 * HOUR).res.titan).toBeCloseTo(27, 1);
    state.res.helium = 100;
    const off = tick({ ...state, night: false }, 14 * HOUR);
    expect(off.res.titan).toBeCloseTo(24, 5);
    expect(off.res.helium).toBe(100);
  });

  it('der Test-Schalter "Stunden weg" verschiebt auch die Aufträge draußen', () => {
    const state = colony(7);
    const building = startStation(state, homeLode(state).key, 0);
    expect(shiftTime(building, HOUR, 0).stations[0].lvl).toBe(1);
  });
});

describe('Titan am Kommandokern und alte Stände', () => {
  it('ab Stufe 5 kostet der Kern Titan', () => {
    const state = colony(7, 5);
    const core = state.base.buildings[0];
    expect(upgradeCost(state, core)).toMatchObject({ titan: 100 });
    expect(upgradeBlocker(state, core)).toBe('cost');
    state.res.titan = 100;
    expect(startUpgrade(state, core.id, 0).res.titan).toBe(0);
    expect(upgradeCost(colony(7, 4), colony(7, 4).base.buildings[0])).not.toHaveProperty('titan');
  });

  it.each([5, 6])('übernimmt einen Stand 6 mit laufendem Kernausbau auf Stufe %i + 1', (lvl) => {
    const state = colony(7, lvl);
    state.res.titan = 1000;
    const old = JSON.parse(serialize(startUpgrade(state, 1, 0)));
    for (const key of ['stations', 'works', 'roads', 'outerId', 'found', 'night']) delete old[key];
    delete old.res.titan;
    delete old.res.helium;
    old.v = 6;
    const loaded = parseSave(JSON.stringify(old));
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.res.titan).toBe(0);
    expect(upgradeCost(loaded, loaded.base.buildings[0])).not.toHaveProperty('titan');
    const done = finishBuild(loaded, 0).base.buildings[0];
    expect(done.lvl).toBe(lvl + 1);
    expect(done.noTitan).toBeUndefined();
  });

  it('speichert und liest Station und Straße', () => {
    const state = startRoad(supplied(7, 3, false), 1, [], 0);
    expect(parseSave(serialize(state))).toEqual(state);
  });
});

describe('Zwischenpunkte der Straße', () => {
  it('sortiert neue Punkte dort ein, wo der Weg am wenigsten länger wird', () => {
    const world = { h: 600 };
    const from = { x: 0, y: 10 };
    const to = { x: 30, y: 10 };
    const far = insertPoint(world, from, [], to, { x: 20, y: 14 });
    const near = insertPoint(world, from, far.points, to, { x: 8, y: 14 });
    expect(near.index).toBe(0);
    expect(near.points.map((p) => p.x)).toEqual([8, 20]);
  });
});
