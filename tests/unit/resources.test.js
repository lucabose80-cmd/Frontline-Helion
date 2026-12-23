import { describe, expect, it } from 'vitest';
import { addResources, createResources, RESOURCES } from '../../src/game/resources.js';

describe('Ressourcen', () => {
  it('startet mit neun Ressourcen auf 0', () => {
    expect(RESOURCES).toHaveLength(9);
    expect(Object.values(createResources())).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('verrechnet Änderungen, ohne den alten Stand zu verändern', () => {
    const before = { ...createResources(), food: 10 };
    const after = addResources(before, { food: 5, water: 3 });
    expect(after).toMatchObject({ food: 15, water: 3 });
    expect(before).toMatchObject({ food: 10, water: 0 });
  });

  it('fällt nie unter 0', () => {
    expect(addResources(createResources(), { food: -5 }).food).toBe(0);
  });

  it('lehnt unbekannte Ressourcen und ungültige Mengen ab', () => {
    expect(() => addResources(createResources(), { gold: 1 })).toThrow('gold');
    expect(() => addResources(createResources(), { food: NaN })).toThrow('food');
  });
});
