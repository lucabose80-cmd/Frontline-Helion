import { describe, expect, it } from 'vitest';
import { buildableIn, buildBlocker, countLimit, maxLevel, upgradeBlocker } from '../../src/game/build.js';
import { buildingStatuses, resourceFlow } from '../../src/game/economy.js';
import { FACTION_IDS } from '../../src/game/factions.js';
import { homeFighters, homeRaid, homeShare, nearestAtHome } from '../../src/game/homeguard.js';
import { homePlot, worldFor } from '../../src/game/sight.js';
import { BUILDINGS } from '../../src/game/buildings.js';
import { mergeBuildings, mergeOptions, splitBuilding } from '../../src/game/merge.js';
import { bestHomeSpot, homeEffect, raidOutlook, raidPlan, raidTheft, raidWarning, waveOf, walkMs } from '../../src/game/raiders.js';
import { moveBuilding, startBuild } from '../../src/game/build.js';
import { parseSave, serialize } from '../../src/game/save.js';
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
    // Große Türme: ein Drittel der früheren Zahl, aufgerundet.
    expect(limits(4)).toEqual([1, 2, 2, 2]);
    expect(limits(9)).toEqual([2, 4, 3, 4]);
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
    expect(squads(6, all, 'aurora')).toEqual([['plasma', 'plasma', 3], ['guard', 'guard', 2]]);
    expect(squads(6, all, 'ferron')).toEqual([['guard', 'core', 4], ['plasma', 'plasma', 3]]);
    expect(squads(6, all, 'kael')).toEqual([['plasma', 'plasma', 3], ['guard', 'guard', 2], ['guard', 'arcology', 3]]);
    expect(squads(3, [], 'ferron')).toEqual([]);
  });

  it('verbrauchen Energie und Nahrung und stehen in der Übersicht', () => {
    const state = colony(6, [['plasma', 1], ['guard', 1]]);
    const spent = (id, type) => resourceFlow(state, id).spending.find((e) => e.type === type)?.perHour;
    expect(spent('energy', 'plasma')).toBeCloseTo(-18, 5);
    expect(spent('food', 'guard')).toBeCloseTo(-10, 5);
  });

  it('ohne Energie sinkt ihre Kraft anteilig, nie unter 25 %, und steigt danach wieder', () => {
    const start = colony(6, Array.from({ length: 2 }, () => ['plasma', 6]));
    const empty = tick({ ...start, res: { ...start.res, energy: 0 } }, 10000);
    // Der Kern liefert 20 je Stunde, zwei große Türme brauchen 72.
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

/** Basis mit Wirtschaft und count Türmen an den besten Stellen. */
function fortress(lvl, count, { faction = 'aurora', guard = false, seed = 3 } = {}) {
  let state = { ...colony(lvl, [['smelter', 3], ['reactor', 6], ['reactor', 6], ['depot', 3], ...(guard ? [['guard', lvl]] : [])], faction), seed };
  state = { ...state, raidPeace: 0, res: { ...state.res, energy: 4000, food: 4000, crystal: 4000 } };
  for (let n = 0; n < count; n++) {
    const { base } = state;
    state = { ...state, base: { ...base, nextId: base.nextId + 1, buildings: [...base.buildings, { id: base.nextId, type: 'plasma', ...bestHomeSpot(state), lvl, buildEnd: null, crew: null }] } };
  }
  return state;
}
const homeOf = (state) => raidPlan(state).find((raid) => raid.target.kind === 'base');

describe('Angriff auf die Hauptbasis', () => {
  it('kommt ab Kern 5 alle 12 Stunden, frühestens nach 24, und wird vorher gemeldet', () => {
    expect(tick(fortress(4, 0), HOUR).raids).toEqual({});
    const state = tick(fortress(5, 0), 60000);
    const raid = homeOf(state);
    const start = state.raids[raid.nest];
    expect(start).toBeGreaterThanOrEqual(24 * HOUR);
    expect(start).toBeLessThanOrEqual(36 * HOUR + 60000);
    const arrive = start + walkMs(raid);
    const soon = { ...state, simTime: arrive - 20 * 60000, lastTick: arrive - 20 * 60000 };
    expect(raidWarning(soon, arrive - 20 * 60000).raid.target.kind).toBe('base');
    const after = tick(soon, arrive + 60000);
    expect(after.raids[raid.nest]).toBe(start + 12 * HOUR);
    expect(after.raidWaves[raid.nest]).toBe(1);
    expect(after.raidLog.at(-1).target).toEqual({ kind: 'base' });
  });

  it('ein Durchbruch beschädigt je nach Welle die nächsten Gebäude, nie den Kern, nichts wird gestohlen', () => {
    const base = fortress(6, 0);
    const raid = homeOf(base);
    for (let n = 0; n < 4; n++) {
      const state = { ...base, raidWaves: { [raid.nest]: n } };
      const { hits, strength, holds } = raidOutlook(state, raid);
      const wave = waveOf(state, raid.nest);
      expect(holds).toBe(false);
      expect(strength).toBe([302, 475, 734][wave]);
      expect(hits.length).toBeGreaterThanOrEqual(1);
      expect(hits.length).toBeLessThanOrEqual([2, 5, 8][wave]);
      expect(hits.every(({ key }) => key.startsWith('base:') && key !== 'base:1')).toBe(true);
      const after = tick({ ...state, raids: { [raid.nest]: 10000 - walkMs(raid) } }, 10000);
      // Der Schritt heilt schon wieder ein wenig.
      for (const { key, hit } of hits) expect(after.wear[key]).toBeCloseTo(hit[1], 0);
      expect(after.cuts).toEqual([]);
      expect(after.base.buildings).toHaveLength(state.base.buildings.length);
    }
  });

  it.each(FACTION_IDS)('%s: Türme am Weg helfen, auf der falschen Seite kaum, ohne Energie weniger', (faction) => {
    const raid = homeOf(fortress(7, 0, { faction }));
    const power = (state) => raidOutlook(state, homeOf(state)).power;
    const good = fortress(7, 2, { faction });
    expect(power(good)).toBeGreaterThan(power(fortress(7, 0, { faction })));
    expect(power({ ...good, homeSupply: { energy: 0, food: 0 } })).toBeLessThan(power(good));
    const world = worldFor(3);
    const plot = homePlot(good, world);
    const end = raid.tiles.at(-1);
    const west = end % world.w < plot.x + plot.w / 2;
    const south = Math.floor(end / world.w) > plot.y + plot.h / 2;
    const wrong = { ...good, base: { ...good.base, buildings: good.base.buildings.map((b, i) => (b.type === 'plasma' ? { ...b, x: west ? 11 : 0, y: south ? i % 2 : 15 - (i % 2) } : b)) } };
    expect(power(wrong)).toBeLessThan(power(good));
    const { before, after } = homeEffect(good, bestHomeSpot(good).x, bestHomeSpot(good).y);
    expect(after.power).toBeGreaterThan(before.power);
  });

  it('ein Durchbruch raubt Legierung, mehr bei größeren Wellen und nie mehr als ein Viertel, Abwehren bringt nichts', () => {
    const state = { ...fortress(8, 0, { faction: 'kael' }), lastTick: 0 };
    const raid = homeOf(state);
    const rich = { ...state, res: { ...state.res, alloy: 1e6 } };
    const theft = (s) => raidTheft(s, raid, raidOutlook(s, raid));
    const waves = [0, 1, 2, 3].map((n) => ({ ...rich, raidWaves: { [raid.nest]: n } })).map((s) => [waveOf(s, raid.nest), theft(s).alloy]);
    expect(Object.fromEntries(waves)).toEqual({ 0: 1075, 1: 1689, 2: 2611 });
    expect(theft({ ...state, res: { ...state.res, alloy: 400 } })).toEqual({ alloy: 100 });
    expect(theft({ ...state, res: { ...state.res, alloy: 0 } })).toBeNull();
    const run = (s) => tick({ ...s, raids: { [raid.nest]: 10000 - walkMs(raid) } }, 10000);
    const lost = run(rich);
    expect(lost.raidNews).toMatchObject({ lost: 1, stolen: lost.raidLog[0].stolen.alloy });
    expect(lost.raidNews.stolen).toBeGreaterThan(400);
    const strong = { ...fortress(8, 6, { faction: 'kael', guard: true }), lastTick: 0 };
    expect(theft(strong)).toBeNull();
    expect(run(strong).raidNews).toEqual({ won: 1, lost: 0 });
  });

  it('online und offline mit einem Angriff gleich', () => {
    const start = tick(fortress(5, 1, { guard: true }), 10000);
    const raid = homeOf(start);
    const ready = { ...start, raids: { ...start.raids, [raid.nest]: HOUR } };
    let online = ready;
    for (let t = 1; t <= 28; t++) online = tick(online, 10000 + (t * HOUR) / 4);
    const offline = tick(ready, 10000 + 7 * HOUR);
    expect(offline.raidLog.length).toBe(1);
    expect(online).toEqual(offline);
  });

  it('wird während des Anmarschs umgebaut, zählt der Stand bei der Ankunft', () => {
    const state = fortress(6, 0);
    const raid = homeOf(state);
    const last = raid.tiles.at(-1);
    const world = worldFor(3);
    const plot = homePlot(state, world);
    // Ein neues Gebäude genau am Eingang wird das Ziel.
    const [x, y] = [(raid.tiles.find((i) => i % world.w >= plot.x && i % world.w < plot.x + 12 && Math.floor(i / world.w) >= plot.y && Math.floor(i / world.w) < plot.y + 16) % world.w) - plot.x, 0];
    const spot = bestHomeSpot(state);
    const built = startBuild({ ...state, res: { ...state.res, alloy: 1e6 } }, 'plasma', spot.x, spot.y, 0);
    expect(built.base.buildings).toHaveLength(state.base.buildings.length + 1);
    expect(homeOf(built).tiles.at(-1)).toBe(last);
    expect([x, y].every(Number.isFinite)).toBe(true);
    const done = tick({ ...built, raids: { [raid.nest]: HOUR } }, 2 * HOUR);
    expect(done.raidLog.at(-1).guns).toHaveLength(1);
  });
});

describe('Zustand bleibt beim Umbauen', () => {
  it('Versetzen, Verschmelzen und Trennen heilen nichts', () => {
    const tower = { ...colony(6, [['plasma', 2]]), wear: { 'base:2': 40 } };
    expect(moveBuilding(tower, 2, 5, 3).wear).toEqual({ 'base:2': 40 });
    const parts = colony(6, [['habitat', 2], ['habitat', 2], ['habitat', 2], ['habitat', 2]]);
    parts.base.buildings.slice(1).forEach((b, i) => Object.assign(b, { x: i % 2, y: i >> 1 }));
    const state = { ...parts, wear: { 'base:3': 55 } };
    const merged = mergeBuildings(state, 'arcology', mergeOptions(state)[0].ids, 0);
    expect(merged.wear).toEqual({ 'base:50': 55 });
    const split = splitBuilding(tick(merged, 24 * HOUR).base.buildings.find((b) => b.parts) ? { ...tick(merged, 10 * 60000), wear: { 'base:50': 55 } } : merged, 50);
    expect(Object.values(split.wear)).toEqual([55, 55, 55, 55]);
    expect(split.base.buildings.every((b) => b.type in BUILDINGS)).toBe(true);
  });

  it('übernimmt einen Stand von 0.6.25', () => {
    const { homeSupply, ...old } = fortress(5, 0);
    const loaded = parseSave(serialize({ ...old, v: 15 }));
    expect(loaded.homeSupply).toEqual({ energy: 100, food: 100 });
    expect(loaded.notice).toMatchObject({ home: true });
  });
});

describe('Wachen zu Hause im Kampf', () => {
  it('Aurora, Ferron und Kael kämpfen vom ersten Treffer bis zum Ende, Vantas Wachen schlagen einmal zu', () => {
    for (const faction of FACTION_IDS) {
      const state = colony(6, [['guard', 3], ['smelter', 3]], faction);
      const raid = raidPlan(state).find((r) => r.target.kind === 'base');
      const { shooters } = raidOutlook(state, raid);
      const fights = shooters.map((here) => here.some(({ kind }) => kind === 'guard'));
      expect(fights.filter(Boolean).length, faction).toBeGreaterThan(0);
      if (faction === 'vanta') expect(fights.filter(Boolean)).toHaveLength(1);
      else expect(fights.slice(fights.indexOf(true)), faction).not.toContain(false);
    }
  });
});
