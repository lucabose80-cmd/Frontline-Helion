import { expect, it } from 'vitest';
import { BUILDINGS } from '../../src/game/buildings.js';
import { selectionRect } from '../../src/render/drawBase.js';
import { createState } from '../../src/game/state.js';
import { ART_TILE, buildingOps } from '../../src/render/buildingArt.js';

it.each(Object.keys(BUILDINGS))('%s hat ein Pixelbild, das die Gasse für Figuren frei lässt', (type) => {
  const ops = buildingOps(type, '#4fe3ff');
  expect(ops).not.toBeNull();
  const { w, h } = BUILDINGS[type];
  for (const [, x, y, width, height] of ops) {
    expect([x, y, width, height].every(Number.isInteger)).toBe(true);
    expect(Math.min(width, height)).toBeGreaterThan(0);
    expect(x).toBeGreaterThanOrEqual(2);
    expect(x + width).toBeLessThanOrEqual(w * ART_TILE - 2);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(h * ART_TILE);
  }
});

it('die Auswahl umfasst das ganze Gebäude, egal welche Kachel angetippt wurde', () => {
  const { base } = createState(1, 0);
  for (const [x, y] of [[5, 7], [6, 7], [5, 8], [6, 8]]) {
    expect(selectionRect(base, { x, y })).toEqual({ x: 5, y: 7, w: 2, h: 2 });
  }
  expect(selectionRect(base, { x: 3, y: 6 })).toEqual({ x: 3, y: 6, w: 1, h: 1 });
});
