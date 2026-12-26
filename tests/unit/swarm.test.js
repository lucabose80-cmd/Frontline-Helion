import { describe, expect, it } from 'vitest';
import { DRONE_COST, HIVE_ROOM, STEP_MS } from '../../src/game/balance.js';
import { buildableIn, buildBlocker, fits, moveBlocker, siteRules, startBuild, startBuildAt, startUpgrade, upgradeBlocker } from '../../src/game/build.js';
import { BUILDINGS } from '../../src/game/buildings.js';
import { crewJobs, dronesBound } from '../../src/game/crews.js';
import { economyOf } from '../../src/game/factions.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState, createTrial, SAVE_VERSION } from '../../src/game/state.js';
import { assignment, freeDrones, siteRoom, slowedBy, swarmRoom } from '../../src/game/swarm.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';
import { factionPixels } from '../../src/render/factionArt.js';
import { ART_TILE } from '../../src/render/buildingArt.js';
import { HOME } from '../../src/game/places.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;

/** Probekolonie auf freiem Boden, der Stock neben dem Kern. */
function flat({ staff = 4, alloy = 1000 } = {}) {
  const state = createTrial(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings = [state.base.buildings[0], { id: 2, type: 'hive', x: 7, y: 7, lvl: 1, buildEnd: null, crew: null }];
  state.base.nextId = 3;
  state.people.staff = staff;
  state.res.alloy = alloy;
  state.raidPeace = 100 * DAY;
  return state;
}

const add = (state, type, x, y, lvl = 1) => {
  state.base.buildings.push({ id: state.base.nextId++, type, x, y, lvl, buildEnd: null, crew: null });
  return state;
};

describe('Probekolonie', () => {
  it('beginnt mit Kern, fertigem Stock, 4 Drohnen und 240 Legierung', () => {
    for (let i = 0; i < 500; i++) {
      const state = createTrial(i * 7919 + 1, 0);
      expect(state.base.buildings.map((b) => [b.type, b.lvl])).toEqual([['core', 1], ['hive', 1]]);
      const hive = state.base.buildings[1];
      expect(Number.isInteger(hive.x) && Number.isInteger(hive.y)).toBe(true);
    }
    const state = createTrial(5, 0);
    expect(state.people.staff).toBe(4);
    expect(state.res).toMatchObject({ alloy: 240, food: 0, water: 0 });
    expect(swarmRoom(state.base)).toBe(4 + HIVE_ROOM[1]);
  });

  it('wird gespeichert und wieder gelesen, alte Stände sind die eigene Basis', () => {
    const state = createTrial(5, 0);
    expect(parseSave(serialize(state))).toEqual(state);
    const { trial, ...old } = createState(5, 0);
    expect(parseSave(serialize({ ...old, v: 20 }))).toMatchObject({ v: SAVE_VERSION, trial: false });
  });

  it('die eigene Basis rechnet auch mit Ferron im Test-Modus genau wie bisher', () => {
    const own = { ...createState(3, 0), faction: 'ferron' };
    expect(economyOf(own)).toBe(economyOf({}));
    expect(buildableIn(HOME, own)).not.toContain('hive');
    expect(buildableIn(HOME, own)).toContain('habitat');
    const later = shiftTime(own, 8 * HOUR, 0);
    expect(later.people.staff).toBeGreaterThanOrEqual(own.people.staff);
    expect(later.people.hatch).toBeUndefined();
  });

  it('kennt weder Wohnturm noch Nahrung und Wasser', () => {
    const state = flat();
    for (const type of ['habitat', 'hydro', 'recycler', 'fabricator']) expect(buildBlocker(state, type, 4, 7)).toBe('type');
    expect(buildableIn(HOME, state)).toContain('hive');
    const later = shiftTime(state, 8 * HOUR, 0);
    expect([later.res.food, later.res.water, later.pending.food ?? 0]).toEqual([0, 0, 0]);
    expect(later.people.hungry).toBe(false);
  });

  it('jedes Gebäude braucht den Anschluss, Bohrer nicht', () => {
    const state = flat();
    expect(buildBlocker(state, 'reactor', 0, 0)).toBe('reach');
    expect(buildBlocker(state, 'drill', 0, 0)).not.toBe('reach');
    // Schräg zählt auch.
    expect(fits(state.base, 'pump', 4, 6, undefined, { ...siteRules(state), perch: false })).toBe(false);
    expect(startBuildAt(state, 'reactor', 0, 0, 0)).toBe(state);
    const built = finishBuild(startBuild(state, 'reactor', 3, 7, 0), 0);
    const reactor = built.base.buildings.at(-1);
    expect(reactor.type).toBe('reactor');
    expect(moveBlocker(built, reactor.id, 0, 0)).toBe('reach');
  });

  it('baut mehrere Neubauten ohne Trupp, solange Drohnen da sind', () => {
    let state = flat({ staff: 4 });
    state = startBuild(state, 'reactor', 3, 7, 0);
    state = startBuild(state, 'drill', 0, 0, 0);
    // Bohrer nur auf Fels: auf Boden passt er nicht.
    state.base.tiles[0] = { t: 'rock' };
    state = startBuild(state, 'drill', 0, 0, 0);
    expect(crewJobs(state).map((j) => j.crew)).toEqual([null, null]);
    expect(dronesBound(state)).toBe(4);
    expect(buildBlocker(state, 'smelter', 5, 5)).toBe('drones');
  });

  it('sagt, wie viele Neubauten noch gleichzeitig gehen', () => {
    expect(siteRoom(flat({ staff: 4 }))).toEqual({ all: 2, idle: 2 });
    expect(siteRoom(flat({ staff: 14 }))).toEqual({ all: 7, idle: 7 });
    expect(siteRoom(flat({ staff: 1 }))).toEqual({ all: 0, idle: 0 });
  });

  it('Bauzeit ist fest das 1,3-Fache, Ausbauten brauchen Trupp und Drohnen', () => {
    let state = startBuild(flat(), 'reactor', 3, 7, 0);
    expect(state.base.buildings.at(-1).buildEnd).toBe(Math.round(30 * 1.3) * 1000);
    state = finishBuild(state, 0);
    state = startUpgrade(state, 1, 0);
    expect(state.base.buildings[0].crew).toBe(0);
    expect(dronesBound(state)).toBe(2);
  });

  it('verteilt an Reaktor, Bohrer, Schmelze; Bauen zieht zuerst die Schmelze ab', () => {
    let state = flat({ staff: 3 });
    add(state, 'reactor', 3, 7);
    state.base.tiles[0] = { t: 'rock' };
    add(state, 'drill', 0, 0);
    add(state, 'smelter', 3, 9);
    expect([...assignment(state).shares.values()]).toEqual([1, 1, 1]);
    expect(slowedBy(state).map((o) => o.type)).toEqual(['drill', 'smelter']);
    const building = startBuild(state, 'depot', 7, 9, 0);
    expect(building).not.toBe(state);
    expect([...assignment(building).shares.values()]).toEqual([1, 0, 0]);
    // Zusammen immer genau der Schwarm.
    expect(assignment(building).working + dronesBound(building) + freeDrones(building)).toBe(building.people.staff);
  });

  it('brütet je freier Drohne alle 2 Minuten und bezahlt jede ganz', () => {
    const state = flat({ staff: 4, alloy: 100 });
    const after = tick(state, 2 * 60000 / 4);
    expect([after.people.staff, after.res.alloy]).toEqual([5, 100 - DRONE_COST]);
  });

  it('wartet ohne Legierung und geht ohne freie Drohne trotzdem weiter', () => {
    const poor = tick(flat({ staff: 4, alloy: 0 }), HOUR);
    expect(poor.people.staff).toBeGreaterThanOrEqual(4);
    const stuck = flat({ staff: 2, alloy: 500 });
    add(stuck, 'reactor', 3, 7, 2);
    expect(freeDrones(stuck)).toBe(0);
    expect(tick(stuck, HOUR).people.staff).toBeGreaterThan(2);
  });

  it('wächst nicht über die Plätze und lässt sich abstellen', () => {
    expect(shiftTime(flat(), 8 * HOUR, 0).people.staff).toBe(swarmRoom(flat().base));
    const off = flat();
    off.people.breed = false;
    expect(shiftTime(off, 8 * HOUR, 0).people.staff).toBe(4);
  });

  it('rechnet online wie offline', () => {
    const state = add(flat({ alloy: 400 }), 'reactor', 3, 7);
    let online = state;
    for (let t = STEP_MS; t <= HOUR; t += STEP_MS) online = tick(online, t);
    const offline = tick(state, HOUR);
    expect(online.people).toEqual(offline.people);
    expect(online.res).toEqual(offline.res);
  });

  it('der Kern geht bis Stufe 5', () => {
    const state = flat({ alloy: 1e5 });
    state.base.buildings[0].lvl = 5;
    expect(upgradeBlocker(state, state.base.buildings[0])).toBe('max');
  });

  it('der Stock hat vier Bilder', () => {
    const { w, h } = BUILDINGS.hive;
    for (let stage = 0; stage < 4; stage++) expect(factionPixels('ferron', 'hive', stage, w * ART_TILE, h * ART_TILE)).toHaveLength(w * h * ART_TILE ** 2);
  });
});
