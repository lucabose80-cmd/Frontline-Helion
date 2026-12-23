import { describe, expect, it } from 'vitest';
import { recipeAt, recipeOf } from '../../src/game/buildInfo.js';
import { BUILDABLE, BUILDINGS, OUTPOST_BUILDABLE, RECIPES } from '../../src/game/buildings.js';
import { createState } from '../../src/game/state.js';

/** Ebene ohne Gebäude außer den genannten [Typ, x, y]. */
function field(...list) {
  const { base } = createState(1, 0);
  return {
    ...base,
    tiles: base.tiles.map(() => ({ t: 'ground' })),
    buildings: list.map(([type, x, y], id) => ({ id, type, x, y, lvl: 1, buildEnd: null, crew: null })),
  };
}

describe('Baumenü-Angaben', () => {
  it('jedes baubare Gebäude hat Wirkung und Reiter, jedes Rezept seine Lage', () => {
    for (const id of [...BUILDABLE, ...OUTPOST_BUILDABLE]) {
      expect(BUILDINGS[id].what, id).toBeTruthy();
      expect(['supply', 'industry', 'defense', 'army'], id).toContain(BUILDINGS[id].group);
    }
    for (const id of RECIPES) expect(BUILDINGS[id].how, id).toBeTruthy();
  });

  it('kein Reiter hat mehr als 9 Karten', () => {
    for (const group of ['supply', 'industry', 'defense', 'army']) {
      expect(BUILDABLE.filter((id) => BUILDINGS[id].group === group).length).toBeLessThanOrEqual(9);
    }
  });

  it('kennt das Rezept eines Typs', () => {
    expect(recipeOf('habitat')).toBe('arcology');
    expect(recipeOf('coil')).toBe('plasmaplant');
    expect(recipeOf('depot')).toBeNull();
  });
});

describe('Rezept an einer Stelle', () => {
  it('zählt, was schon richtig steht, egal in welcher Ecke', () => {
    const three = field(['habitat', 5, 5], ['habitat', 6, 5], ['habitat', 5, 6]);
    expect(recipeAt(three, 'habitat', 6, 6)).toEqual({ type: 'arcology', have: 4, need: 4 });
    expect(recipeAt(three, 'habitat', 4, 5)).toEqual({ type: 'arcology', have: 3, need: 4 });
    expect(recipeAt(field(), 'habitat', 0, 0)).toEqual({ type: 'arcology', have: 1, need: 4 });
  });

  it('braucht das ganze Rechteck: fremde Gebäude, Gelände und Rand zählen nicht', () => {
    const base = field(['recycler', 1, 1]);
    expect(recipeAt(base, 'habitat', 0, 0)).toBeNull();
    const rocky = field();
    rocky.tiles[1] = { t: 'rock' };
    expect(recipeAt(rocky, 'habitat', 0, 0)).toBeNull();
    expect(recipeAt(field(), 'smelter', 0, 0)).toEqual({ type: 'megasmelter', have: 1, need: 2 });
  });

  it('Teile, die über das Rechteck ragen oder zu viele sind, passen nicht', () => {
    // Um eine Zeile versetzt ergibt sich keine Großschmelze.
    expect(recipeAt(field(['smelter', 2, 1], ['smelter', 6, 1]), 'smelter', 4, 0)).toBeNull();
    // Zwei Reaktoren sind kein Plasmakraftwerk, Reaktor und Spule schon.
    expect(recipeAt(field(['reactor', 0, 0]), 'coil', 2, 0)).toEqual({ type: 'plasmaplant', have: 2, need: 2 });
    expect(recipeAt(field(['coil', 0, 0]), 'coil', 2, 0)?.have ?? 0).toBeLessThan(2);
  });
});
