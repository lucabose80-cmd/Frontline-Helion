import { describe, expect, it } from 'vitest';
import {
  buildBlocker,
  buildCost,
  cancelBuild,
  countLimit,
  findAnchor,
  fits,
  moveBlocker,
  moveBuilding,
  nearestAnchor,
  startBuild,
  startBuildAt,
  startUpgrade,
  upgradeBlocker,
} from '../../src/game/build.js';
import { BUILD_SECONDS, BUILDABLE, BUILDINGS, MAX_LEVEL } from '../../src/game/buildings.js';
import { CORE_CAP } from '../../src/game/balance.js';
import { crewJobs, crewSlots } from '../../src/game/crews.js';
import { createRng } from '../../src/game/rng.js';
import { createState } from '../../src/game/state.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';

/** Kolonie ohne Sondergelände und mit viel Legierung, damit die Regeln einzeln prüfbar sind. */
function flat() {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.res.alloy = 1e6;
  state.res.titan = 1e6;
  Object.assign(state.res, { food: 1e6, water: 1e6 });
  // 16 Leute je Trupp bauen in der normalen Zeit.
  state.people.staff = 16;
  return state;
}

const withCore = (state, lvl) => ((state.base.buildings[0].lvl = lvl), state);

const building = (state, id) => state.base.buildings.find((b) => b.id === id);
const setTile = (state, x, y, t) => (state.base.tiles[y * state.base.w + x] = { t });

describe('Platzieren', () => {
  it('bietet zwölf Gebäude an, den Kommandokern nicht', () => {
    expect(BUILDABLE).toHaveLength(12);
    expect(BUILDABLE).not.toContain('core');
    expect(buildBlocker(flat(), 'core', 0, 0)).toBe('type');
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
    expect(crewJobs(state)).toEqual([{ kind: 'building', id: 2, crew: 0, end: 31000 }]);
    state = tick(state, 30999);
    expect(building(state, 2).lvl).toBe(0);
    state = tick(state, 31000);
    expect(building(state, 2)).toMatchObject({ lvl: 1, buildEnd: null, crew: null });
    expect(state.lastTick).toBe(31000);
  });

  it('arbeitet am Anfang nur an einem Auftrag', () => {
    const state = startBuild(flat(), 'habitat', 0, 0, 0);
    expect(buildBlocker(state, 'habitat', 1, 0)).toBe('busy');
    expect(startBuild(state, 'habitat', 1, 0, 0)).toBe(state);
    expect(startUpgrade(state, 1, 0)).toBe(state);
  });

  it('gibt ab Kern 4 und 7 weitere Trupps', () => {
    for (const [lvl, slots] of [[3, 1], [4, 2], [6, 2], [7, 3]]) {
      expect(crewSlots(withCore(flat(), lvl))).toBe(slots);
    }
    let state = withCore(flat(), 7);
    for (const x of [0, 1, 2]) state = startBuild(state, 'habitat', x, 0, 0);
    expect(crewJobs(state).map((job) => job.crew)).toEqual([0, 1, 2]);
    expect(buildBlocker(state, 'habitat', 3, 0)).toBe('busy');
    expect(upgradeBlocker(state, building(state, 2))).toBe('building');
    // Abbrechen gibt genau diesen Trupp frei.
    state = startBuild(cancelBuild(state, 3), 'habitat', 3, 0, 0);
    expect(crewJobs(state).map((job) => job.crew).sort()).toEqual([0, 1, 2]);
    expect(building(state, 5).crew).toBe(1);
  });

  it('hält Gebäude höchstens auf der Stufe des Kommandokerns', () => {
    let state = tick(startBuild(flat(), 'habitat', 0, 0, 0), 30000);
    expect(upgradeBlocker(state, building(state, 2))).toBe('core');
    state = shiftTime(startUpgrade(state, 1, 30000), 90000, 30000);
    expect(building(state, 1).lvl).toBe(2);
    expect(upgradeBlocker(state, building(state, 2))).toBeNull();
    state = startUpgrade(state, 2, 40000);
    expect(building(state, 2).buildEnd).toBe(40000 + BUILD_SECONDS[1] * 1000);
  });

  it('endet bei Stufe 10', () => {
    let state = flat();
    for (let i = 0; i < 20; i++) state = finishBuild(startUpgrade({ ...state, res: { ...state.res, alloy: 1e6 } }, 1, 0), 0);
    expect(building(state, 1).lvl).toBe(MAX_LEVEL);
    expect(upgradeBlocker(state, building(state, 1))).toBe('max');
    expect(BUILD_SECONDS).toHaveLength(MAX_LEVEL);
  });

  it('bricht ab: Neubau verschwindet, Ausbau behält die Stufe, Kosten kommen zurück', () => {
    const fresh = startBuild(flat(), 'habitat', 0, 0, 0);
    expect(fresh.res.alloy).toBe(1e6 - 20);
    expect(cancelBuild(fresh, 2).base.buildings).toHaveLength(1);
    expect(cancelBuild(fresh, 2).res.alloy).toBe(1e6);
    const upgrading = startUpgrade(flat(), 1, 0);
    expect(building(cancelBuild(upgrading, 1), 1)).toMatchObject({ lvl: 1, buildEnd: null });
    expect(cancelBuild(upgrading, 1).res.alloy).toBe(1e6);
  });
});

describe('Kosten und Höchstzahlen', () => {
  it('lehnt ohne Legierung ab', () => {
    const state = flat();
    state.res.alloy = 19;
    expect(buildBlocker(state, 'habitat', 0, 0)).toBe('cost');
    expect(startBuild(state, 'habitat', 0, 0, 0)).toBe(state);
  });

  it('begrenzt die Anzahl je Typ nach Kernstufe', () => {
    const state = tick(startBuild(flat(), 'recycler', 0, 0, 0), 30000);
    expect(countLimit('recycler', state.base)).toBe(1);
    expect(buildBlocker(state, 'recycler', 1, 0)).toBe('limit');
    expect(countLimit('recycler', withCore(state, 3).base)).toBe(2);
    expect(countLimit('depot', withCore(state, 5).base)).toBe(1);
    expect(countLimit('depot', withCore(state, 6).base)).toBe(2);
  });

  it('hält jede Baukosten-Stufe unter dem Lager des dafür nötigen Kerns', () => {
    for (const type of ['core', ...BUILDABLE]) {
      for (let lvl = type === 'core' ? 1 : 0; lvl < MAX_LEVEL; lvl++) {
        // Ausbau des Kerns mit Lager der jetzigen Stufe, sonst braucht es Kern lvl + 1.
        const core = type === 'core' ? lvl : Math.max(1, lvl + 1);
        expect(buildCost(type, lvl), `${type} ${lvl}`).toBeLessThanOrEqual(CORE_CAP[core]);
      }
    }
  });
});

/** Lässt sich mit höchstens zwei Umzügen irgendwo eine freie 3 × 3-Fläche schaffen? */
function clearsSquare(state) {
  const { w, h } = state.base;
  for (let y = 0; y <= h - 3; y++) {
    for (let x = 0; x <= w - 3; x++) {
      const overlaps = (b, at) => {
        const size = BUILDINGS[b.type];
        return at.x < x + 3 && at.x + size.w > x && at.y < y + 3 && at.y + size.h > y;
      };
      const ground = [0, 1, 2].every((dy) => [0, 1, 2].every((dx) => state.base.tiles[(y + dy) * w + x + dx].t === 'ground'));
      const inside = state.base.buildings.filter((b) => overlaps(b, b));
      if (!ground || inside.length > 2) continue;
      let current = state;
      const moved = inside.every((b) => {
        for (let ny = 0; ny < h; ny++) {
          for (let nx = 0; nx < w; nx++) {
            if (overlaps(b, { x: nx, y: ny }) || moveBlocker(current, b.id, nx, ny)) continue;
            current = moveBuilding(current, b.id, nx, ny);
            return true;
          }
        }
        return false;
      });
      if (moved) return true;
    }
  }
  return false;
}

describe('Versetzen', () => {
  it('versetzt um eine Kachel ins eigene alte Feld und ändert nur x und y', () => {
    const state = tick(startBuild(flat(), 'hydro', 0, 0, 0), 30000);
    const moved = moveBuilding(state, 2, 1, 0);
    expect(building(moved, 2)).toEqual({ ...building(state, 2), x: 1 });
  });

  it('lehnt Kern, Baustelle, fremdes Feld und falsches Gelände ab', () => {
    let state = startBuild(flat(), 'habitat', 0, 0, 0);
    expect(moveBlocker(state, 1, 0, 3)).toBe('unique');
    expect(moveBlocker(state, 2, 1, 0)).toBe('building');
    state = tick(state, 30000);
    expect(moveBlocker(state, 2, 5, 7)).toBe('space');
    setTile(state, 2, 0, 'rock');
    expect(moveBlocker(state, 2, 2, 0)).toBe('space');
    expect(moveBuilding(state, 2, 2, 0)).toBe(state);
  });

  it('platziert das Depot mit fester Ecke und findet die nächste passende', () => {
    const state = startBuildAt(flat(), 'depot', 0, 0, 0);
    expect(building(state, 2)).toMatchObject({ x: 0, y: 0 });
    expect(nearestAnchor(flat().base, 'depot', 5, 7)).not.toBeNull();
  });

  it('schafft nach wildem Bauen durch Versetzen Platz für eine 3 × 3-Fläche', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rng = createRng(seed);
      let state = withCore(createState(seed, 0), 6);
      for (let i = 0; i < 300; i++) {
        state.res.alloy = 1e6;
        const type = BUILDABLE[rng.int(BUILDABLE.length)];
        state = finishBuild(startBuild(state, type, rng.int(12), rng.int(16), 0), 0);
      }
      expect(clearsSquare(state), `Seed ${seed}`).toBe(true);
    }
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
