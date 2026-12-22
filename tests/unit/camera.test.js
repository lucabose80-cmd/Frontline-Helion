import { describe, expect, it } from 'vitest';
import {
  clampCamera,
  homeCamera,
  MAX_TILE,
  minTile,
  pan,
  screenToWorld,
  settle,
  worldToScreen,
  zoomAt,
} from '../../src/render/camera.js';

const world = { w: 64, h: 600 };
const view = { width: 390, height: 500 };
const camera = { x: 30, y: 100, tile: 20 };

describe('Kamera', () => {
  it('rechnet Bildschirm und Welt ineinander um, auch über die Naht', () => {
    for (const y of [100, 2, 598]) {
      const at = { ...camera, y };
      const point = screenToWorld(at, view, world, 37, 411);
      const back = worldToScreen(at, view, world, point.x, point.y);
      expect([back.x, back.y]).toEqual([expect.closeTo(37), expect.closeTo(411)]);
    }
  });

  it('lässt beim Zoomen die Stelle unter dem Finger liegen', () => {
    const before = screenToWorld(camera, view, world, 100, 120);
    const after = screenToWorld(zoomAt(camera, view, world, 1.6, 100, 120), view, world, 100, 120);
    expect(after).toEqual({ x: expect.closeTo(before.x), y: expect.closeTo(before.y) });
  });

  it('hält Zoom und Ränder ein', () => {
    expect(zoomAt(camera, view, world, 100, 0, 0).tile).toBe(MAX_TILE);
    const far = zoomAt(camera, view, world, 0.001, 0, 0);
    expect(far.tile).toBeCloseTo(390 / 66);
    expect(far.x).toBe(32);
    expect(minTile({ width: 1024 }, world)).toBe(8);
    expect(pan(camera, view, world, 1e6, 0).x).toBeCloseTo(390 / 20 / 2 - 1);
    expect(pan(camera, view, world, -1e6, 0).x).toBeCloseTo(65 - 390 / 20 / 2);
  });

  it('führt einmal um den Ring zurück an den Start', () => {
    let at = camera;
    for (let i = 0; i < 60; i++) at = pan(at, view, world, 0, -10 * at.tile);
    expect(at.y).toBeCloseTo(camera.y);
  });

  it('rundet auf ganze Gerätepixel, nie unter den kleinsten Zoom', () => {
    expect(settle({ ...camera, tile: 20.3 }, view, world, 3).tile).toBeCloseTo(61 / 3);
    const far = settle(clampCamera({ ...camera, tile: 1 }, view, world), view, world, 2);
    expect(far.tile).toBeGreaterThanOrEqual(390 / 66);
    expect(far.tile * 2).toBe(Math.round(far.tile * 2));
  });

  it('startet mit dem Baufeld in der Mitte und mindestens 24 px je Kachel', () => {
    const start = homeCamera({ x: 10, y: 12 }, { w: 12, h: 16 }, { width: 320, height: 450 }, world);
    expect(start).toEqual({ x: 16, y: 20, tile: 24 });
  });
});
