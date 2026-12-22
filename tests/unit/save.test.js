import { expect, it } from 'vitest';
import { startBuild } from '../../src/game/build.js';
import { tick } from '../../src/game/time.js';
import old from './fixtures/save-0.2.0.json';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';

it('speichert und liest denselben Stand, auch mitten im Bau', () => {
  const state = startBuild(createState(7, 0), 'habitat', 4, 7, 0);
  expect(state.base.buildings).toHaveLength(2);
  expect(parseSave(serialize(state))).toEqual(state);
});

it.each([
  ['kein JSON', '{'],
  ['leer', 'null'],
  ['neuere Version', serialize({ ...createState(1, 0), v: SAVE_VERSION + 1 })],
  ['ohne Raster', serialize({ ...createState(1, 0), base: undefined })],
])('verwirft einen Stand: %s', (_, text) => {
  expect(parseSave(text)).toBeNull();
});

it('hebt einen Stand aus 0.2.0 auf die aktuelle Version und behält den laufenden Bau', () => {
  const loaded = parseSave(JSON.stringify(old));
  expect(loaded.v).toBe(SAVE_VERSION);
  expect(loaded.res).toMatchObject({ alloy: 260, crystal: 80, food: 100, credits: 20 });
  expect(loaded.pending).toEqual({ crystal: 0, alloy: 0, credits: 0 });
  expect(loaded.simTime).toBe(old.lastTick);
  expect(loaded.base.buildings[1]).toMatchObject({ lvl: 0, buildEnd: 31000, crew: 0 });
  expect(tick(loaded, 31000).base.buildings[1].lvl).toBe(1);
});
