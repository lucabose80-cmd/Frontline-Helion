import { expect, it } from 'vitest';
import { startBuild } from '../../src/game/build.js';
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
