import { describe, expect, it } from 'vitest';
import { HOUR_MS, NEST_BARE, NEST_FILL_MS, NEST_WEAK, SPIT_RANGE, WAVES } from '../../src/game/balance.js';
import { bareBonus, broodOf, forceOf, leftAt, nestFill, packShare, packSize, spitOf } from '../../src/game/nests.js';

const HOUR = HOUR_MS;
const colony = (raids, raidWaves = {}, faction = 'aurora') => ({ faction, raids, raidWaves });

describe('Nester', () => {
  it('sind voll, bis das erste Mal alle losziehen, und nach fünf Stunden wieder', () => {
    const state = colony({ a: 6 * HOUR });
    expect(nestFill(state, 'a', 5 * HOUR)).toBe(1);
    expect(nestFill(state, 'a', 6 * HOUR)).toBe(0);
    expect(nestFill(state, 'a', 6 * HOUR + NEST_FILL_MS / 2)).toBe(0.5);
    expect(nestFill(state, 'a', 6 * HOUR + NEST_FILL_MS)).toBe(1);
    expect(nestFill(colony({}), 'a', 0)).toBe(1);
  });

  it('ein Angriff auf die Hauptbasis schwächt den nächsten Überfall aus demselben Nest, umgekehrt auch', () => {
    const state = colony({ a: 11 * HOUR, 'home/a': 10 * HOUR, b: 11 * HOUR });
    const weak = 1 - NEST_WEAK * (1 - HOUR / NEST_FILL_MS);
    expect(packShare(state, 'a')).toBeCloseTo(weak);
    expect(packShare(state, 'b')).toBe(1);
    expect(packShare(state, 'home/a')).toBe(1);
    expect(packSize(state, 'a', 2)).toBe(Math.round(WAVES[2].size * weak));
    // Nach dem ersten Mal war der andere Überfall eine Stunde nach dem vorigen Angriff los.
    expect(packShare(colony(state.raids, { a: 1 }), 'home/a')).toBe(1);
    expect(packShare(colony({ a: 11 * HOUR, 'home/a': 12 * HOUR }), 'home/a')).toBeCloseTo(weak);
  });

  it('das Ergebnis ändert sich nicht, wenn der andere Überfall inzwischen abgerechnet ist', () => {
    const before = colony({ a: 11 * HOUR, 'home/a': 10 * HOUR });
    const after = colony({ a: 11 * HOUR, 'home/a': 22 * HOUR }, { 'home/a': 1 });
    expect(packShare(after, 'a')).toBe(packShare(before, 'a'));
    expect(leftAt(after, 'home/a', 11 * HOUR)).toBe(10 * HOUR);
  });

  it('ein Gegenschlag trifft ein leeres Nest härter', () => {
    const state = colony({ a: 6 * HOUR });
    expect(bareBonus(state, 'a', 0)).toBe(1);
    expect(bareBonus(state, 'a', 6 * HOUR)).toBe(1 + NEST_BARE);
  });

  it('besondere Gegner gibt es nur in der Horde, jede Art mit eigener Regel', () => {
    const [insects, beasts] = [0, 1].map((brood) => ['a', 'b', 'c', 'd', 'e'].find((key) => broodOf(key) === brood));
    for (const wave of [0, 1]) {
      expect([insects, beasts].map((nest) => spitOf(nest, wave))).toEqual([SPIT_RANGE, SPIT_RANGE]);
      expect([insects, beasts].map((nest) => forceOf(nest, wave))).toEqual([WAVES[wave].force, WAVES[wave].force]);
    }
    expect(spitOf(insects, 2)).toBeGreaterThan(spitOf(beasts, 2));
    expect(forceOf(beasts, 2)).toBeGreaterThan(forceOf(`home/${insects}`, 2));
  });
});
