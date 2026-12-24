import { describe, expect, it } from 'vitest';
import { buildableIn, buildBlocker, countLimit, maxLevel, upgradeBlocker } from '../../src/game/build.js';
import { buildingStatuses, resourceFlow } from '../../src/game/economy.js';
import { FACTION_IDS } from '../../src/game/factions.js';
import { homeFighters, homeRaid, homeShare, nearestAtHome } from '../../src/game/homeguard.js';
import { homePlot, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kern auf Stufe lvl und fertige Gebäude [Typ, Stufe], auf ebenem Boden in einer Reihe. */
function colony(lvl, buildings = [], faction = 'aurora') {
  const state = createState(3, 0);
  const tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  const list = buildings.map(([type, level], i) => ({ id: i + 2, type, x: (i % 6) * 2, y: 10 + 2 * Math.floor(i / 6), lvl: level, buildEnd: null, crew: null }));
  return { ...state, faction, base: { ...state.base, tiles, nextId: 50, buildings: [{ ...state.base.buildings[0], lvl }, ...list] } };
}

describe('Bauen zu Hause', () => {
  it('Turm und Wachstube gibt es ab Kern 4, je Fraktion verschieden viele', () => {
    expect(buildBlocker(colony(3), 'plasma', 0, 0)).toBe('locked');
    expect(buildBlocker(colony(4), 'plasma', 0, 0)).toBe(null);
    expect(buildBlocker(colony(4), 'guard', 0, 0)).toBe(null);
    const limits = (lvl) => FACTION_IDS.map((id) => countLimit('plasma', colony(lvl).base, colony(lvl, [], id)));
    expect(limits(4)).toEqual([2, 6, 4, 6]);
    expect(limits(9)).toEqual([4, 12, 8, 12]);
    expect(FACTION_IDS.filter((id) => buildableIn(0, colony(4, [], id)).includes('guard'))).toEqual(['aurora', 'vanta', 'kael']);
  });

  it('die Wachstube zu Hause steigt mit dem Kern, nicht mit dem Leitstand', () => {
    const state = { ...colony(8, [['guard', 7]]), res: { ...colony(8).res, alloy: 1e9 } };
    expect(maxLevel(state, state.base.buildings[1])).toBe(10);
    expect(upgradeBlocker(state, state.base.buildings[1])).toBe(null);
  });
});

describe('Verteidiger', () => {
  const squads = (lvl, buildings, faction) => homeFighters(colony(lvl, buildings, faction)).map((f) => [f.kind, f.building.type, f.lvl]);

  it('nur fertige Bauten zählen, Ferrons Drohnen starten vom Kern, Kaels Arkologie stellt eine Miliz', () => {
    const all = [['plasma', 3], ['plasma', 0], ['guard', 2], ['arcology', 5], ['arcology', 4]];
    expect(squads(6, all, 'aurora')).toEqual([['turret', 'plasma', 3], ['guard', 'guard', 2]]);
    expect(squads(6, all, 'ferron')).toEqual([['guard', 'core', 4], ['turret', 'plasma', 3]]);
    expect(squads(6, all, 'kael')).toEqual([['turret', 'plasma', 3], ['guard', 'guard', 2], ['guard', 'arcology', 3]]);
    expect(squads(3, [], 'ferron')).toEqual([]);
  });

  it('verbrauchen Energie und Nahrung und stehen in der Übersicht', () => {
    const state = colony(6, [['plasma', 1], ['guard', 1]]);
    const spent = (id, type) => resourceFlow(state, id).spending.find((e) => e.type === type)?.perHour;
    expect(spent('energy', 'plasma')).toBeCloseTo(-6, 5);
    expect(spent('food', 'guard')).toBeCloseTo(-10, 5);
  });

  it('ohne Energie sinkt ihre Kraft anteilig, nie unter 25 %, und steigt danach wieder', () => {
    const start = colony(6, Array.from({ length: 6 }, () => ['plasma', 6]));
    const empty = tick({ ...start, res: { ...start.res, energy: 0 } }, 10000);
    // Der Kern liefert 20 je Stunde, sechs Türme brauchen 72.
    expect(homeShare(empty, homeFighters(empty)[0])).toBeCloseTo((20 / 72) * 100, 3);
    expect(buildingStatuses(empty).get(2)).toBe('energy');
    const twelve = { ...empty, homeSupply: { energy: 2, food: 100 } };
    expect(homeShare(twelve, homeFighters(twelve)[0])).toBe(25);
    const full = tick({ ...empty, res: { ...empty.res, energy: 500 } }, 20000);
    expect(homeShare(full, homeFighters(full)[0])).toBe(100);
  });
});

describe('Schäden in der Basis', () => {
  it('ein beschädigtes Gebäude liefert und verbraucht weniger, Lager und Wohnplätze bleiben', () => {
    const state = { ...colony(6, [['smelter', 3], ['reactor', 3]]), res: { ...colony(6).res, crystal: 1000, energy: 500 } };
    const hurt = { ...state, wear: { 'base:2': 40 } };
    const flow = (s, id) => resourceFlow(s, id);
    const made = (s) => flow(s, 'alloy').income.find((e) => e.type === 'smelter').perHour;
    const used = (s) => flow(s, 'crystal').spending.find((e) => e.type === 'smelter').perHour;
    expect(made(hurt) / made(state)).toBeCloseTo(0.8, 5);
    expect(used(hurt) / used(state)).toBeCloseTo(0.8, 5);
  });

  it('online und offline kommt dasselbe heraus', () => {
    const start = { ...colony(6, [['plasma', 5], ['guard', 4], ['reactor', 2], ['smelter', 3]]), wear: { 'base:2': 30, 'base:5': 20 } };
    let online = start;
    for (let t = 1; t <= 48; t++) online = tick(online, (t * HOUR) / 8);
    expect(online).toEqual(tick(start, 6 * HOUR));
  });
});

describe('Weg zur Basis', () => {
  it('kommt vom Nest, macht nur einzelne Schritte und endet neben dem nächsten Gebäude', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const state = { ...colony(6, [['smelter', 2], ['plasma', 3], ['depot', 1]]), seed };
      const world = worldFor(seed);
      const { tiles, target } = homeRaid(state);
      expect(target).toEqual({ kind: 'base' });
      expect(world.sites.some((s) => s.kind === 'nest' && s.y * world.w + s.x === tiles[0])).toBe(true);
      for (let n = 1; n < tiles.length; n++) {
        const dy = Math.abs(Math.floor(tiles[n] / world.w) - Math.floor(tiles[n - 1] / world.w));
        const dx = Math.abs((tiles[n] % world.w) - (tiles[n - 1] % world.w));
        expect(dx + Math.min(dy, world.h - dy)).toBe(1);
      }
      expect(nearestAtHome(state, tiles.at(-1))[0].steps).toBeLessThanOrEqual(1);
      const plot = homePlot(state, world);
      expect(tiles.at(-1) % world.w).toBeGreaterThanOrEqual(plot.x);
    }
  });

  it('nur mit Kern oder Baustellen gibt es kein Ziel', () => {
    expect(homeRaid(colony(6))).toBe(null);
    expect(homeRaid(colony(6, [['plasma', 0]]))).toBe(null);
  });
});
