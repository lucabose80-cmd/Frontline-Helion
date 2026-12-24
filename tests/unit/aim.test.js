import { describe, expect, it } from 'vitest';
import { angleTo } from '../../src/render/effects/aim.js';
import { turnOf } from '../../src/render/aimedArt.js';
import { worldFor } from '../../src/game/sight.js';

describe('Geschütze drehen sich zum Feind', () => {
  it('in sechzehn Stufen, auch über den Anfang der Welt hinweg', () => {
    const world = worldFor(1);
    const turn = (x, y) => turnOf(angleTo(world, 10, 1, { x, y }));
    expect([turn(10, 0.5), turn(15, 1), turn(10, 6), turn(5, 1)]).toEqual([0, 4, 8, 12]);
    expect(turn(10, world.h - 2)).toBe(0);
    expect(turnOf(2 * Math.PI)).toBe(0);
  });
});
