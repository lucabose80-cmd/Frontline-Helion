import { expect, it } from 'vitest';
import { play } from '../../tools/playtest/bots.mjs';

it('ein Bot baut am ersten Tag und kommt zweimal zum selben Stand', () => {
  const first = play('bauer', 1, 1);
  expect(first.errors).toEqual([]);
  expect(first.state.base.buildings.length).toBeGreaterThan(5);
  expect(play('bauer', 1, 1).state).toEqual(first.state);
});
