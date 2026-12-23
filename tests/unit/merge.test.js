import { describe, expect, it } from 'vitest';
import { CHARGE_CAP, COOLING } from '../../src/game/balance.js';
import {
  buildCost,
  cancelBuild,
  countOf,
  enqueue,
  startBuild,
  startUpgrade,
} from '../../src/game/build.js';
import { BUILDINGS, RECIPES } from '../../src/game/buildings.js';
import { crewSlots } from '../../src/game/crews.js';
import { capacity, coilCapacity, cooling, ignite, resourceFlow } from '../../src/game/economy.js';
import { mergeBlocker, mergeBuildings, mergeHints, mergeOptions, splitBuilding } from '../../src/game/merge.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';
import { finishBuild, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Ebene Kolonie mit fertigen Gebäuden [Typ, x, y, Stufe]. */
function colony(core, ...list) {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = core;
  for (const [type, x, y, lvl = 1] of list) {
    if (type === 'pump') state.base.tiles[y * state.base.w + x] = { t: 'water' };
    state.base.buildings.push({ id: state.base.nextId++, type, x, y, lvl, buildEnd: null, crew: null });
  }
  state.res.alloy = 2000;
  // 16 Leute je Trupp bauen in der normalen Zeit.
  Object.assign(state.res, { food: 1e6, water: 1e6 });
  state.people.staff = 16 * crewSlots(state);
  return state;
}

const towers = (lvl = 1) => [
  ['habitat', 0, 0, lvl],
  ['habitat', 1, 0, lvl],
  ['habitat', 0, 1, lvl],
  ['habitat', 1, 1, lvl],
];
const start = (state) => {
  const [option] = mergeOptions(state).filter((o) => o.ready);
  return mergeBuildings(state, option.type, option.ids, state.lastTick);
};
/** Verschmelzen und den Bautrupp sofort fertig werden lassen. */
const merge = (state) => finishBuild(start(state), state.lastTick);
const merged = (state) => state.base.buildings.find((b) => b.parts);
const shape = (state) => state.base.buildings.map((b) => `${b.type} ${b.x},${b.y} ${b.lvl}`).sort();

describe('Rezepte finden', () => {
  it.each([
    ['arcology', towers()],
    ['megasmelter', [['smelter', 0, 0], ['smelter', 2, 0]]],
    ['plasmaplant', [['reactor', 0, 0], ['coil', 2, 0]]],
    ['plasmaplant', [['coil', 0, 0], ['reactor', 1, 0]]],
  ])('%s: verschmilzt und trennt wieder an dieselben Plätze', (type, parts) => {
    const state = colony(4, ...parts);
    const one = merge(state);
    expect(merged(one)).toMatchObject({ type, x: 0, y: 0, lvl: 1 });
    expect(one.base.buildings).toHaveLength(2);
    expect(one.res).toEqual(state.res);
    expect(shape(splitBuilding(one, merged(one).id))).toEqual(shape(state));
  });

  it('braucht das volle Rechteck, die Lage quer und die nötige Kernstufe', () => {
    expect(mergeOptions(colony(3, ...towers().slice(1)))).toEqual([]);
    expect(mergeOptions(colony(3, ['smelter', 0, 0], ['smelter', 0, 2]))).toEqual([]);
    expect(mergeOptions(colony(3, ['smelter', 0, 0], ['smelter', 2, 1]))).toEqual([]);
    expect(mergeOptions(colony(2, ...towers()))).toEqual([]);
  });

  it('lehnt falsche Stufe, Baustelle und Warteschlange ab', () => {
    const uneven = colony(3, ...towers().slice(1), ['habitat', 0, 0, 2]);
    expect(mergeOptions(uneven)[0]).toMatchObject({ ready: false, reason: 'level', lvl: 2 });
    expect(mergeBuildings(uneven, 'arcology', mergeOptions(uneven)[0].ids, 0)).toBe(uneven);

    const building = startUpgrade(colony(3, ...towers()), 2, 0);
    expect(mergeOptions(building)[0]).toMatchObject({ ready: false, reason: 'busy' });
    expect(mergeHints(building)).toEqual([]);

    let queued = colony(3, ...towers(), ['fabricator', 4, 0]);
    queued = enqueue(startUpgrade(queued, 6, 0), 2);
    expect(queued.queue).toEqual([2]);
    expect(mergeOptions(queued)[0].reason).toBe('busy');
  });

  it('zeigt Rahmen ohne Überschneidung', () => {
    const state = colony(3, ...towers(), ['habitat', 2, 0], ['habitat', 2, 1]);
    expect(mergeOptions(state)).toHaveLength(2);
    expect(mergeHints(state)).toHaveLength(1);
  });
});

describe('Bauzeit', () => {
  it('braucht einen freien Bautrupp und halb so lang wie der letzte Ausbau', () => {
    const state = colony(4, ...towers(3));
    const busy = start(state);
    expect(merged(busy)).toMatchObject({ merging: true, lvl: 3, crew: 0, buildEnd: 120000 });
    expect(mergeHints(busy)).toEqual([]);
    expect(splitBuilding(busy, merged(busy).id)).toBe(busy);
    const done = tick(busy, 120000);
    expect(merged(done)).toMatchObject({ lvl: 3, buildEnd: null, crew: null });
    expect(merged(done).merging).toBeUndefined();

    const full = startUpgrade(colony(3, ...towers(), ['habitat', 6, 0]), 6, 0);
    const [option] = mergeOptions(full);
    expect(mergeBlocker(full, option)).toBe('crew');
    expect(mergeBuildings(full, option.type, option.ids, 0)).toBe(full);
  });

  it('Abbrechen stellt die Teile ohne Legierung wieder hin', () => {
    const state = colony(3, ...towers(2));
    const busy = start(state);
    const back = cancelBuild(busy, merged(busy).id, 0);
    expect(shape(back)).toEqual(shape(state));
    expect(back.res).toEqual(state.res);
  });

  it('gibt Serienbetrieb und zweite Ladung erst, wenn es fertig ist', () => {
    const smelting = start(colony(4, ['smelter', 0, 0, 4], ['smelter', 2, 0, 4]));
    expect(merged(tick(smelting, 60000)).streakMs).toBeUndefined();
    expect(merged(tick(smelting, 300000)).streakMs).toBeLessThanOrEqual(10000);
    let plant = start(colony(4, ['reactor', 0, 0, 4], ['coil', 2, 0, 4]));
    expect(coilCapacity(merged(plant))).toBe(CHARGE_CAP[4]);
    expect(coilCapacity(merged(tick(plant, 300000)))).toBe(2 * CHARGE_CAP[4]);
  });
});

describe('Verschmolzene Gebäude', () => {
  it('erzeugen und verbrauchen wie ihre Teile und zählen für die Höchstzahl mit', () => {
    const state = colony(4, ['smelter', 0, 0, 3], ['smelter', 2, 0, 3], ['pump', 4, 1, 1]);
    const one = merge(state);
    // Die Pumpe berührt die rechte Schmelze, kühlt danach die ganze Großschmelze.
    expect(cooling(one.base, merged(one))).toBe(COOLING[1]);
    expect(countOf(one.base, 'smelter')).toBe(2);
    const sum = (s) => resourceFlow(s, 'crystal').net;
    expect(sum(one)).toBeCloseTo(sum(state));
    const towersMerged = merge(colony(3, ...towers()));
    expect(countOf(towersMerged.base, 'habitat')).toBe(4);
    expect(startBuild(towersMerged, 'habitat', 5, 5, 0)).toBe(towersMerged);
    expect(capacity(one.base)).toBe(capacity(state.base));
  });

  it('kosten beim Ausbau so viel wie alle Teile, ohne Gewinn beim Abbrechen und Trennen', () => {
    expect(buildCost('arcology', 2)).toBe(4 * buildCost('habitat', 2));
    expect(buildCost('plasmaplant', 0)).toBe(buildCost('reactor', 0) + buildCost('coil', 0));
    const one = merge(colony(3, ...towers()));
    const busy = startUpgrade(one, merged(one).id, 0);
    expect(splitBuilding(busy, merged(busy).id)).toBe(busy);
    const back = cancelBuild(busy, merged(busy).id, 0);
    expect(splitBuilding(back, merged(back).id).res.alloy).toBe(one.res.alloy);
  });

  it('Serienbetrieb: je Stunde 5 % bis 10 %, Stocken und Trennen setzen zurück', () => {
    let state = merge(colony(4, ['smelter', 0, 0], ['smelter', 2, 0], ['reactor', 0, 3, 4]));
    state.res.crystal = 400;
    state.res.alloy = 0;
    const run = tick(state, 3 * HOUR);
    expect(merged(run).streakMs).toBeLessThanOrEqual(2 * HOUR);
    const early = tick(state, HOUR / 2);
    expect(merged(early).streakMs).toBe(HOUR / 2);
    // Ohne Kristall beginnt sie von vorn.
    const dry = tick({ ...early, res: { ...early.res, crystal: 0 }, pending: { ...early.pending, crystal: 0 } }, HOUR);
    expect(merged(dry).streakMs).toBe(0);
    expect(splitBuilding(early, merged(early).id).base.buildings.some((b) => 'streakMs' in b)).toBe(false);
  });

  it('Plasmakraftwerk: zwei Ladungen, Zünden nimmt eine, Trennen kappt auf eine', () => {
    let state = merge(colony(4, ['reactor', 0, 0], ['coil', 2, 0]));
    state.res.energy = capacity(state.base);
    state = tick(state, 8 * HOUR);
    expect(state.charge).toBe(2 * CHARGE_CAP[1]);
    expect(splitBuilding(state, merged(state).id).charge).toBe(CHARGE_CAP[1]);
    expect(ignite(state).charge).toBe(CHARGE_CAP[1]);
  });

  it('rechnet online wie offline und lädt nach dem Speichern', () => {
    const state = start(colony(4, ['smelter', 0, 0], ['smelter', 2, 0], ['drill', 6, 0, 3], ['reactor', 0, 3, 4]));
    let online = state;
    for (let now = 1000; now <= 3 * HOUR; now += 1000) online = tick(online, now);
    expect(tick(state, 3 * HOUR)).toEqual(online);
    expect(parseSave(serialize(online))).toEqual(online);
  });

  it('jedes Rezept ist so groß wie seine Teile', () => {
    for (const type of RECIPES) {
      const area = (t) => BUILDINGS[t].w * BUILDINGS[t].h;
      expect(Object.entries(BUILDINGS[type].of).reduce((s, [part, n]) => s + n * area(part), 0)).toBe(area(type));
    }
  });
});
