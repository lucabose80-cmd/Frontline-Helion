import { SAVE_VERSION } from '../../src/game/state.js';
import { describe, expect, it } from 'vitest';
import { COST } from '../../src/game/balance.js';
import { buildingAt, countLimit } from '../../src/game/build.js';
import { BUILDINGS } from '../../src/game/buildings.js';
import { gunOf, strikes } from '../../src/game/guns.js';
import { defenders, perchBonus, raidOutlook, raidPlan } from '../../src/game/raiders.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';

/** Stand aus Version 18: ebener Boden, Kern auf coreLvl, dazu Gebäude { type, x, y, lvl, ... }. */
function old(coreLvl, buildings, extra = {}) {
  const state = createState(3, 0);
  const tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  const list = buildings.map((b, i) => ({ id: i + 2, buildEnd: null, crew: null, ...b }));
  return { ...state, v: 18, base: { ...state.base, tiles, nextId: 50, buildings: [{ ...state.base.buildings[0], lvl: coreLvl }, ...list] }, ...extra };
}
const tower = (x, y, lvl) => ({ type: 'plasma', x, y, lvl });
const load = (save) => parseSave(serialize(save));
const towers = (state) => state.base.buildings.filter((b) => b.type === 'plasma');
/** Was die kleinen Türme bis Stufe lvl gekostet haben. */
const spent = (lvl) => COST.slice(0, lvl).reduce((sum, c) => sum + 40 * c, 0);
const overlaps = (state) => {
  const cells = state.base.buildings.flatMap((b) => {
    const { w, h } = BUILDINGS[b.type];
    return Array.from({ length: w * h }, (_, n) => `${b.x + (n % w)}/${b.y + Math.floor(n / w)}`);
  });
  return cells.length - new Set(cells).size;
};

describe('Übernahme der kleinen Türme (Spielstand 18 auf 19)', () => {
  it.each([[1, 1], [2, 1], [3, 1], [4, 2], [12, 4]])('aus %i kleinen werden %i große, nichts wird erstattet', (small, big) => {
    const list = Array.from({ length: small }, (_, n) => tower(n % 12, n < 12 ? 0 : 1, 3));
    const state = load(old(9, list));
    expect(towers(state)).toHaveLength(big);
    expect(overlaps(state)).toBe(0);
    expect(state.res.alloy).toBe(old(9, []).res.alloy);
    expect(state.notice.towers).toEqual({ refund: 0 });
  });

  it('der große Turm bekommt die höchste Stufe und den besten Zustand und steht auf dem alten Feld', () => {
    const state = load(old(6, [tower(0, 0, 2), tower(9, 3, 5), tower(5, 0, 1)], { wear: { 'base:2': 90, 'base:3': 40, 'base:4': 70 } }));
    const [big] = towers(state);
    expect(big).toMatchObject({ id: 3, lvl: 5 });
    expect(buildingAt(state.base, 9, 3)).toMatchObject({ id: 3 });
    expect(state.wear).toEqual({ 'base:3': 90 });
  });

  it('ohne Türme ändert sich nichts und es gibt keinen Hinweis', () => {
    const state = load(old(6, []));
    expect(state.v).toBe(SAVE_VERSION);
    expect(state.notice).toBeNull();
  });

  it('laufende und eingereihte Aufträge werden voll erstattet, der Trupp ist wieder frei', () => {
    const save = old(6, [{ ...tower(0, 0, 0), buildEnd: 60000, crew: 0 }, { ...tower(3, 0, 2), buildEnd: 60000, crew: 1 }, tower(6, 0, 3)], { queue: [4] });
    const state = load(save);
    const refund = 40 * COST[0] + 40 * COST[2] + 40 * COST[3];
    expect(state.notice.towers.refund).toBe(refund);
    expect(state.res.alloy).toBe(save.res.alloy + refund);
    expect(state.queue).toEqual([]);
    expect(towers(state)).toEqual([expect.objectContaining({ lvl: 3, buildEnd: null, crew: null })]);
  });

  it('findet ein großer Turm keinen Platz, kommt alles aus seiner Gruppe zurück, auch über die Lagergrenze', () => {
    // Alles belegt bis auf einzelne Kacheln mit den kleinen Türmen.
    const save = old(9, [tower(0, 0, 4), tower(2, 0, 4), tower(4, 0, 2)]);
    save.base.tiles = save.base.tiles.map((tile, i) => ([0, 2, 4].includes(i) || save.base.buildings.some((b) => b.type === 'core' && i % 12 >= b.x && i % 12 < b.x + 2 && Math.floor(i / 12) >= b.y && Math.floor(i / 12) < b.y + 2) ? tile : { t: 'water' }));
    const state = load(save);
    expect(towers(state)).toEqual([]);
    expect(state.notice.towers.refund).toBe(spent(4) * 2 + spent(2));
  });
});

describe('Kraft und Grenzen der großen Türme', () => {
  const at = (faction, buildings, coreLvl = 9) => ({ ...old(coreLvl, buildings), v: 19, faction, raidPeace: 0 });

  it('ein großer Turm schießt genau dreimal so stark wie ein kleiner', () => {
    const state = at('aurora', [{ ...tower(0, 6, 5) }, { type: 'depot', x: 4, y: 10, lvl: 2 }]);
    const [big] = defenders(state).filter((d) => d.kind === 'plasma');
    expect(big.power).toBe(3);
    const raid = raidPlan(state).find((r) => r.target.kind === 'base');
    const { shooters, damage } = raidOutlook(state, raid);
    const n = shooters.findIndex((here) => here.some((d) => d.kind === 'plasma'));
    expect(n).toBeGreaterThanOrEqual(0);
    const small = strikes(gunOf(state).kind, 5, raid.tiles.map((_, i) => shooters[i].some((d) => d.kind === 'plasma')));
    expect(damage.at(-1)).toBeGreaterThan(0);
    const hit = shooters[n].find((d) => d.kind === 'plasma').hits[n];
    expect(hit).toBeCloseTo(small[n] * 3, 6);
  });

  it('Höchstzahl ist ein Drittel der früheren, aufgerundet', () => {
    const limit = (faction, lvl) => countLimit('plasma', at(faction, [], lvl).base, at(faction, [], lvl));
    expect([4, 6, 9].map((lvl) => limit('ferron', lvl))).toEqual([2, 3, 4]);
  });

  it('auf Fels zählt die halbe Grundfläche', () => {
    const state = at('kael', [tower(0, 0, 1)]);
    const rock = (cells) => ({ ...state.base, tiles: state.base.tiles.map((tile, i) => (cells.includes(i) ? { t: 'rock' } : tile)) });
    const building = towers(state)[0];
    expect(perchBonus(state, rock([0]), building)).toBe(0);
    expect(perchBonus(state, rock([0, 13]), building)).toBe(1);
  });
});

describe('Übernahme der Geschütztürme im Außenposten (Spielstand 19 auf 20)', () => {
  const gun = (id, x, y, lvl, more) => ({ id, type: 'turret', x, y, lvl, buildEnd: null, crew: null, ...more });
  const command = { id: 900, type: 'command', x: 3, y: 3, lvl: 5, buildEnd: null, crew: null };
  const post = (towers, patch = {}) => {
    const state = createState(7, 0);
    const tiles = Array.from({ length: 64 }, () => ({ t: 'ground' }));
    return { ...state, v: 19, outposts: [{ id: 800, x: 40, y: 40, w: 8, h: 8, tiles, buildings: [command, ...towers], paid: {} }], ...patch };
  };
  const guns = (state) => state.outposts[0].buildings.filter((b) => b.type === 'turret');

  it('macht aus je zwei einen großen mit höchster Stufe und bestem Zustand, auch aus einem übrigen', () => {
    const state = parseSave(serialize(post([gun(901, 0, 0, 2), gun(902, 7, 0, 5), gun(903, 0, 7, 3)], { wear: { 'post:901': 70, 'post:902': 40, 'post:903': 80 } })));
    expect(guns(state).map((b) => [b.id, b.lvl])).toEqual([[902, 5], [901, 2]]);
    expect(state.wear).toEqual({ 'post:902': 80, 'post:901': 70 });
    expect(state.notice.guns).toEqual({ refund: 0 });
  });

  it('erstattet laufende und eingereihte Aufträge', () => {
    const before = post([gun(901, 0, 0, 0, { buildEnd: 60000, crew: 0 }), gun(902, 7, 0, 2)], { queue: [902] });
    const state = parseSave(serialize(before));
    expect(state.notice.guns.refund).toBe(60 * (COST[0] + COST[2]));
    expect(state.res.alloy).toBe(before.res.alloy + state.notice.guns.refund);
    expect(guns(state).map((b) => b.id)).toEqual([902]);
    expect(state.queue).toEqual([]);
  });

  it('erstattet, was keinen Platz findet', () => {
    const before = post([gun(901, 0, 0, 1), gun(902, 1, 0, 1)]);
    before.outposts[0].tiles = before.outposts[0].tiles.map(() => ({ t: 'water' }));
    const state = parseSave(serialize(before));
    expect(guns(state)).toEqual([]);
    expect(state.notice.guns.refund).toBe(120 * COST[0]);
  });
});
