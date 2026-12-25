import { describe, expect, it } from 'vitest';
import { buildBlocker, cellFits, startBuild } from '../../src/game/build.js';
import { cancelClear, clearPlan, hiddenIds, remaining, startClear, tileCost, toggleHidden } from '../../src/game/clearing.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { wetness } from '../../src/game/dry.js';
import { wrapY } from '../../src/game/ring.js';
import { homePlot, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { finishClearing, shiftTime, tick } from '../../src/game/time.js';

const rich = (faction, seed = 1) => {
  const state = createState(seed, 0);
  state.faction = faction;
  Object.assign(state.res, { alloy: 1e6, energy: 1e5 });
  return state;
};
const at = (state, i) => [i % state.base.w, Math.floor(i / state.base.w)];
const find = (state, type) => state.base.tiles.findIndex((t, i) => t.t === type && clearPlan(state, ...at(state, i)));
const clearAll = (state) => {
  let next = state;
  for (let round = 0; round < 60; round++) {
    const before = next;
    next.base.tiles.forEach((t, i) => {
      if (t.t === 'rock' || t.t === 'water') next = finishClearing(startClear(next, ...at(next, i), 0), 0);
    });
    if (next === before) break;
  }
  return next;
};

describe('Räumen', () => {
  it('macht aus Fels Boden, nach der Grundzeit mal Trupp, und lässt sich zurückverwandeln', () => {
    const start = rich('vanta');
    const i = find(start, 'rock');
    const [x, y] = at(start, i);
    const plan = clearPlan(start, x, y);
    expect(plan.cost).toEqual({ alloy: 30 });
    let state = startClear(start, x, y, 0);
    expect(state.res.alloy).toBe(start.res.alloy - 30);
    expect(cellFits(state.base, 'drill', x, y)).toBe(false);
    state = tick(state, plan.seconds * 1000);
    expect(state.base.tiles[i]).toMatchObject({ t: 'ground', was: 'rock' });
    state = finishClearing(startClear(state, x, y, state.lastTick), state.lastTick);
    expect(state.base.tiles[i]).toEqual({ t: 'rock' });
  });

  it('gibt beim Abbrechen alles zurück', () => {
    const start = rich('aurora');
    const state = startClear(start, ...at(start, find(start, 'water')), 0);
    const back = cancelClear(state, state.clearing[0].id);
    expect(back.res).toEqual(start.res);
    expect(back.base.tiles).toEqual(start.base.tiles);
  });

  it('lässt immer genug für Bohrer und Pumpen', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const faction of ['aurora', 'ferron']) {
        const start = rich(faction, seed);
        const before = remaining(start.base);
        const after = remaining(clearAll(start).base);
        expect(after.rock).toBeGreaterThanOrEqual(Math.min(8, before.rock));
        expect(after.pumps).toBeGreaterThanOrEqual(Math.min(2, before.pumps));
      }
    }
  });

  it('Aurora nimmt ein Feld, Ferron eine Kolonne ohne Trupp, die nur einmal erntet', () => {
    const wide = (f) => {
      const s = rich(f);
      return clearPlan(s, ...at(s, find(s, 'water'))).tiles.length;
    };
    expect(wide('aurora')).toBeGreaterThan(1);
    expect(wide('aurora')).toBeLessThanOrEqual(4);
    expect(wide('kael')).toBe(1);

    let state = rich('ferron');
    state.res.water = 0;
    const i = find(state, 'water');
    const plan = clearPlan(state, ...at(state, i));
    expect(plan.tiles).toHaveLength(4);
    state = startClear(state, ...at(state, i), 0);
    expect(state.clearing[0].crew).toBeNull();
    // Eine Kachel nach der anderen.
    state = tick(state, plan.parts[0].ms + 100);
    expect(state.clearing[0].tiles).toHaveLength(3);
    state = tick(state, plan.seconds * 1000 + 100);
    expect(state.clearing).toEqual([]);
    expect(state.base.tiles[i]).toMatchObject({ t: 'ground', dug: true });
    const harvested = finishClearing(startClear(state, ...at(state, i), state.lastTick), state.lastTick);
    harvested.res.water = 0;
    expect(finishClearing(startClear(harvested, ...at(state, i), state.lastTick), state.lastTick).res.water).toBe(0);
    expect(tileCost(state, 'rock')).toEqual({ alloy: 15 });
  });

  it('Kael stellt Türme auf Fels, die anderen nicht', () => {
    for (const faction of ['kael', 'aurora']) {
      const state = rich(faction);
      state.base.buildings[0].lvl = 5;
      const [x, y] = at(state, find(state, 'rock'));
      expect(buildBlocker(state, 'plasma', x, y) === null, faction).toBe(faction === 'kael');
      expect(startBuild(state, 'plasma', x, y, 0) !== state, faction).toBe(faction === 'kael');
    }
  });

  it('Vanta versteckt nur, was auf geräumtem Grund steht, höchstens 4 Kacheln', () => {
    let state = rich('vanta');
    const cleared = clearAll(state).base.tiles;
    state.base.tiles = cleared;
    const spots = cleared.flatMap((t, i) => (t.was ? [i] : [])).slice(0, 6);
    spots.forEach((i, n) => {
      const [x, y] = at(state, i);
      state.base.buildings.push({ id: 10 + n, type: 'habitat', x, y, lvl: 1, buildEnd: null, crew: null });
    });
    spots.forEach((_, n) => (state = toggleHidden(state, 10 + n)));
    expect(hiddenIds(state).size).toBe(4);
    expect(hiddenIds({ ...state, faction: 'kael' }).size).toBe(0);
  });

  it('rechnet in Außenposten mit und lädt alte Spielstände', () => {
    const state = createState(1, 0);
    const { clearing, ...old } = state;
    expect(parseSave(serialize({ ...old, v: 17 })).clearing).toEqual([]);
    const running = startClear(rich('aurora'), ...at(state, find(state, 'rock')), 0);
    expect(parseSave(serialize(running)).clearing).toHaveLength(1);
    expect(shiftTime(running, 3600000, 3600000).clearing).toEqual([]);
  });
});

describe('Räumen und die Wege', () => {
  it('macht zugeschüttetes Wasser begehbar, zu Hause und im Außenposten', () => {
    const start = rich('kael');
    const world = worldFor(start.seed);
    const i = find(start, 'water');
    const plot = homePlot(start, world);
    const [x, y] = at(start, i);
    const k = wrapY(world, plot.y + y) * world.w + plot.x + x;
    expect(wetness(start, world).wet[k]).toBe(1);
    const filled = finishClearing(startClear(start, x, y, 0), 0);
    expect(wetness(filled, world).wet[k]).toBe(0);

    const post = { id: 1, x: 2, y: 2, w: 8, h: 8, buildings: [], tiles: Array.from({ length: 64 }, () => ({ t: 'water' })) };
    const j = wrapY(world, 2) * world.w + 2;
    expect(wetness({ ...start, outposts: [post] }, world).wet[j]).toBe(1);
    const dried = { ...post, tiles: post.tiles.map(() => ({ t: 'ground', was: 'water' })) };
    expect(wetness({ ...start, outposts: [dried] }, world).wet[j]).toBe(0);
  });
});
