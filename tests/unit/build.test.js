import { describe, expect, it } from 'vitest';
import {
  activeBuild,
  buildBlocker,
  cancelBuild,
  findAnchor,
  fits,
  skipTime,
  startBuild,
  startUpgrade,
  tick,
  upgradeBlocker,
} from '../../src/game/build.js';
import { BUILD_SECONDS, BUILDABLE, BUILDINGS, MAX_LEVEL } from '../../src/game/buildings.js';
import { createState } from '../../src/game/state.js';

/** Kolonie ohne Sondergelände, damit die Regeln einzeln prüfbar sind. */
function flat() {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  return state;
}

const building = (state, id) => state.base.buildings.find((b) => b.id === id);
const setTile = (state, x, y, t) => (state.base.tiles[y * state.base.w + x] = { t });

describe('Platzieren', () => {
  it('bietet sechs Grundgebäude an, den Kommandokern nicht', () => {
    expect(BUILDABLE).toHaveLength(6);
    expect(BUILDABLE).not.toContain('core');
    expect(buildBlocker(flat().base, 'core', 0, 0)).toBe('type');
  });

  it('lehnt Rand, Überlappung und falsches Gelände ab', () => {
    const state = flat();
    expect(fits(state.base, 'hydro', 11, 0)).toBe(false);
    expect(fits(state.base, 'hydro', 4, 6)).toBe(false); // schneidet den Kern
    setTile(state, 1, 1, 'water');
    expect(fits(state.base, 'habitat', 1, 1)).toBe(false);
    expect(fits(state.base, 'hydro', 0, 0)).toBe(false);
  });

  it('erlaubt auf Fels und Kristall nur den Bohrer, auf Boden keinen', () => {
    const state = flat();
    setTile(state, 0, 0, 'rock');
    setTile(state, 1, 0, 'crystal');
    for (const x of [0, 1]) {
      expect(BUILDABLE.filter((type) => fits(state.base, type, x, 0))).toEqual(['drill']);
    }
    expect(fits(state.base, 'drill', 2, 0)).toBe(false);
  });

  it('schiebt große Gebäude so, dass sie die angetippte Kachel bedecken', () => {
    expect(findAnchor(flat().base, 'hydro', 11, 15)).toEqual({ x: 10, y: 14 });
  });
});

describe('Bautrupp und Bauzeit', () => {
  it('baut in 30 Sekunden auf Stufe 1', () => {
    let state = startBuild(flat(), 'habitat', 0, 0, 1000);
    expect(activeBuild(state.base)).toMatchObject({ type: 'habitat', lvl: 0, buildEnd: 31000 });
    state = tick(state, 30999);
    expect(building(state, 2).lvl).toBe(0);
    state = tick(state, 31000);
    expect(building(state, 2)).toMatchObject({ lvl: 1, buildEnd: null });
    expect(state.lastTick).toBe(31000);
  });

  it('arbeitet nur an einem Auftrag', () => {
    const state = startBuild(flat(), 'habitat', 0, 0, 0);
    expect(buildBlocker(state.base, 'habitat', 1, 0)).toBe('busy');
    expect(startBuild(state, 'habitat', 1, 0, 0)).toBe(state);
    expect(startUpgrade(state, 1, 0)).toBe(state);
  });

  it('hält Gebäude höchstens auf der Stufe des Kommandokerns', () => {
    let state = tick(startBuild(flat(), 'habitat', 0, 0, 0), 30000);
    expect(upgradeBlocker(state.base, building(state, 2))).toBe('core');
    state = skipTime(startUpgrade(state, 1, 30000), 90000, 30000);
    expect(building(state, 1).lvl).toBe(2);
    expect(upgradeBlocker(state.base, building(state, 2))).toBeNull();
    state = startUpgrade(state, 2, 40000);
    expect(building(state, 2).buildEnd).toBe(40000 + BUILD_SECONDS[1] * 1000);
  });

  it('endet bei Stufe 10', () => {
    let state = flat();
    for (let i = 0; i < 20; i++) state = skipTime(startUpgrade(state, 1, 0), 1e9, 0);
    expect(building(state, 1).lvl).toBe(MAX_LEVEL);
    expect(upgradeBlocker(state.base, building(state, 1))).toBe('max');
    expect(BUILD_SECONDS).toHaveLength(MAX_LEVEL);
  });

  it('bricht ab: Neubau verschwindet, Ausbau behält die Stufe', () => {
    const fresh = startBuild(flat(), 'habitat', 0, 0, 0);
    expect(cancelBuild(fresh, 2).base.buildings).toHaveLength(1);
    const upgrading = startUpgrade(flat(), 1, 0);
    expect(building(cancelBuild(upgrading, 1), 1)).toMatchObject({ lvl: 1, buildEnd: null });
  });
});

describe('Gelände', () => {
  it('ist für denselben Seed gleich und für andere verschieden', () => {
    expect(createState(42, 0)).toEqual(createState(42, 0));
    expect(createState(42, 0).base.tiles).not.toEqual(createState(43, 0).base.tiles);
  });

  it('lässt bei jedem Seed Platz für jedes Gebäude und alle Geländearten entstehen', () => {
    for (let seed = 0; seed < 500; seed++) {
      const { base } = createState(seed, 0);
      expect(base.tiles).toHaveLength(12 * 16);
      expect(new Set(base.tiles.map((tile) => tile.t)).size).toBe(5);
      for (const type of BUILDABLE) {
        const spot = base.tiles.some((_, i) => fits(base, type, i % 12, Math.floor(i / 12)));
        expect(spot, `${BUILDINGS[type].name}, Seed ${seed}`).toBe(true);
      }
      expect(base.tiles[7 * 12 + 5].t).toBe('ground');
    }
  });
});
