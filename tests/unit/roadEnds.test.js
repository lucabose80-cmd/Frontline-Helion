import { expect, it } from 'vitest';
import { worldFor } from '../../src/game/sight.js';
import { roadGates } from '../../src/render/drawOuter.js';
import { dockPixels } from '../../src/render/dockArt.js';
import { EMBLEM_SIZE, emblemPixels } from '../../src/render/emblem.js';
import { roadPixels, yardColor } from '../../src/render/roadArt.js';
import { breakRoad } from '../../src/render/roadBreak.js';
import { trainLength } from '../../src/render/truckArt.js';

const LOOKS = ['aurora', 'ferron', 'vanta', 'kael'];
const world = worldFor(1);
const rect = { x: 20, y: 40, w: 3, h: 3 };
const gates = (...tiles) => {
  const road = new Set(tiles.map(([x, y]) => y * world.w + x));
  return roadGates(world, rect, (i) => road.has(i)).map(({ tile, dir }) => [tile % world.w, Math.floor(tile / world.w), ...dir]);
};

it('eine Straße mündet genau einmal in eine Station', () => {
  // Gerade darauf zu
  expect(gates([21, 37], [21, 38], [21, 39])).toEqual([[21, 39, 0, 1]]);
  // Von der Seite am Rand entlang: Anschluss am Ende, nicht an jeder Kachel
  expect(gates([18, 39], [19, 39], [20, 39], [21, 39])).toEqual([[21, 39, 0, 1]]);
  // Führt sie nur vorbei, in der Mitte
  expect(gates([19, 39], [20, 39], [21, 39], [22, 39], [23, 39])).toEqual([[21, 39, 0, 1]]);
  // Zwei Straßen, zwei Anschlüsse
  expect(gates([19, 41], [18, 41], [23, 42], [24, 42])).toHaveLength(2);
  expect(gates([18, 41])).toEqual([]);
});

it('der Platz unter der Station nimmt den Belag der Straße auf', () => {
  for (const look of LOOKS) {
    for (const lvl of [1, 2, 3]) {
      const colors = (g) => Array.from({ length: 48 * 48 }, (_, i) => yardColor(look, lvl, g, i % 48, Math.floor(i / 48)));
      const open = colors([{ dir: [0, 1], at: 0 }]);
      expect(open.every((c) => c === null || /^#[0-9a-f]{6,8}$/.test(c))).toBe(true);
      expect(open).not.toEqual(colors([]));
    }
  }
});

it('der Zug wird mit jeder Straßenstufe länger', () => {
  for (const look of LOOKS) expect(trainLength(look, 1) < trainLength(look, 2) && trainLength(look, 2) < trainLength(look, 3)).toBe(true);
});

it('jede Fraktion hat ein eigenes Wappen, auch ohne Farbe', () => {
  const shapes = LOOKS.map((look) => {
    const cells = emblemPixels(look);
    expect(cells).toHaveLength(EMBLEM_SIZE * EMBLEM_SIZE);
    return cells.map((c) => (c && c !== '#0a0e17' ? 1 : 0)).join('');
  });
  expect(new Set(shapes).size).toBe(4);
});

it('jede Fraktion hat aus jeder Richtung eine eigene Einfahrt', () => {
  const docks = LOOKS.flatMap((look) => ['front', 'side', 'back'].flatMap((view) => [1, 3].map((lvl) => dockPixels(look, lvl, view))));
  for (const cells of docks) expect(cells.every((c) => c === null || /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  expect(new Set(docks.map(String)).size).toBe(docks.length);
});

it('eine unterbrochene Straße sieht je Fraktion, Stufe und Richtung eigen aus und behält ihren Belag am Rand', () => {
  const seen = new Set();
  for (const look of LOOKS) {
    for (const lvl of [1, 2, 3]) {
      for (const links of [[[1, 0], [-1, 0]], [[0, 1], [0, -1]]]) {
        const whole = roadPixels({ look, lit: true, lvl }, links, false, 1);
        const broken = breakRoad(whole, look, lvl, links, 1);
        expect(broken).toHaveLength(256);
        // Boje und Flugbahn von Ferron sind ganz aus.
        if (look !== 'ferron') expect(broken.some((c, i) => c && c === whole[i])).toBe(true);
        expect(broken).not.toEqual(whole);
        if (look !== 'ferron') seen.add(broken.join());
      }
    }
  }
  expect(seen.size).toBe(18);
});
