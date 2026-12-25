import { describe, expect, it } from 'vitest';
import { createWorld, SOLO_SEGMENTS, TERRAIN_TYPES, wrapY } from '../../src/game/ring.js';
import { GROUND_PIXELS, groundPixels, PLATES, setBuilt, thingsOn, worldType } from '../../src/render/ground.js';
import { ROCKS, thingPixels } from '../../src/render/groundArt.js';

const world = createWorld(3, SOLO_SEGMENTS);
const typeAt = (x, y) => (x < 0 || x >= world.w ? 'ground' : TERRAIN_TYPES[world.terrain[wrapY(world, y) * world.w + x]]);
const px = GROUND_PIXELS;

/** Eine Kachel aus einem gemalten Stück. */
const tileOf = (image, w, x, y) => Array.from({ length: px }, (_, j) => [...image.slice((y * px + j) * w * px + x * px, (y * px + j) * w * px + (x + 1) * px)]);

describe('Boden', () => {
  it('passt an den Grenzen der Blöcke nahtlos zusammen', () => {
    const big = groundPixels({ typeAt, left: 14, top: 14, w: 4, h: 4 });
    const small = groundPixels({ typeAt, left: 16, top: 16, w: 2, h: 2 });
    expect(tileOf(small, 2, 0, 0)).toEqual(tileOf(big, 4, 2, 2));
    expect(tileOf(small, 2, 1, 1)).toEqual(tileOf(big, 4, 3, 3));
  });

  it('schließt sich am Ende des Rings', () => {
    const end = groundPixels({ typeAt, left: 20, top: world.h, w: 2, h: 1 });
    expect(end).toEqual(groundPixels({ typeAt, left: 20, top: 0, w: 2, h: 1 }));
  });

  it('malt jede Stelle deckend, auch weit weg und mit jeder Bodenplatte', () => {
    for (const area of [{}, { px: 4 }, ...Object.values(PLATES).map((plate) => ({ plate }))]) {
      expect(groundPixels({ typeAt, left: 0, top: 0, w: 6, h: 6, ...area }).every((v) => v >>> 24 === 255)).toBe(true);
    }
  });

  it('jede Fraktion hat eigene Bodenplatten', () => {
    const images = Object.values(PLATES).map((plate) => groundPixels({ typeAt: () => 'ground', left: 0, top: 0, w: 2, h: 2, plate }).join());
    expect(new Set(images).size).toBe(4);
  });

  it('malt den Rand eines Baufelds wie die Karte daneben', () => {
    const plate = PLATES.kael;
    const around = groundPixels({ typeAt, left: 14, top: 14, w: 8, h: 8, plate, rim: 2 });
    const map = groundPixels({ typeAt, left: 14, top: 14, w: 8, h: 8 });
    for (const [x, y] of [[0, 0], [1, 4], [7, 7]]) expect(tileOf(around, 8, x, y)).toEqual(tileOf(map, 8, x, y));
    expect(tileOf(around, 8, 4, 4)).not.toEqual(tileOf(map, 8, 4, 4));
  });

  it('zeigt jede Kachel, auf der man nicht bauen kann', () => {
    const covered = new Set();
    for (let y = 0; y < 60; y++) {
      for (let x = 0; x < world.w; x++) {
        if (typeAt(x, y) === 'water') {
          // Die Mitte einer Wasserkachel ist immer Wasser, kein Ufer.
          const image = groundPixels({ typeAt, left: x, top: y, w: 1, h: 1 });
          expect(image[8 * px + 8] & 255).toBeLessThan((image[8 * px + 8] >>> 16) & 255);
        }
        for (const { art, x: left, y: top } of thingsOn(typeAt, x, y)) {
          const { size } = thingPixels(art);
          for (let j = Math.floor(top + 0.5); j < top + size / px - 0.3; j++) for (let i = Math.floor(left + 0.6); i < left + size / px - 0.3; i++) covered.add(`${i},${j}`);
        }
      }
    }
    for (let y = 1; y < 58; y++) for (let x = 1; x < world.w - 1; x++) if (typeAt(x, y) === 'rock') expect(covered.has(`${x},${y}`), `${x},${y}`).toBe(true);
  });

  it('räumt Fels und Kristall weg, wo draußen gebaut ist, Wasser bleibt', () => {
    const tiles = ['rock', 'crystal', 'water'].map((type) => world.terrain.indexOf(TERRAIN_TYPES.indexOf(type)));
    const seen = () => tiles.map((i) => worldType(world)(i % world.w, Math.floor(i / world.w)));
    setBuilt(world, tiles);
    expect(seen()).toEqual(['ground', 'ground', 'water']);
    setBuilt(world, []);
    expect(seen()).toEqual(['rock', 'crystal', 'water']);
  });

  it('hält Felsen neben Bauten auf ihrer eigenen Kachel', () => {
    const i = world.terrain.indexOf(TERRAIN_TYPES.indexOf('rock'), world.w * 3 + 3);
    const [x, y] = [i % world.w, Math.floor(i / world.w)];
    setBuilt(world, [i - 1]);
    const [thing] = thingsOn(worldType(world), x, y);
    expect(thing).toMatchObject({ x, y });
    expect(thingPixels(thing.art).size).toBe(px);
    setBuilt(world, []);
    expect(thingsOn(worldType(world), x, y)[0]?.art).not.toBe(thing.art);
  });

  it('lässt neben Bodenplatten kein Wasser auf den Bauplatz laufen', () => {
    // Bläulich und hell ist nur Wasser oder Schaum, keine Platte.
    const blue = (v) => ((v >>> 16) & 255) > 100;
    const area = { typeAt: (x, y) => (x === 10 && y === 10 ? 'water' : 'ground'), left: 9, top: 9, w: 3, h: 3, plate: PLATES.kael };
    const image = groundPixels(area);
    const wet = (x, y) => tileOf(image, 3, x, y).flat().filter(blue).length;
    expect(wet(1, 1)).toBeGreaterThan(80);
    for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) expect(wet(x, y), `${x},${y}`).toBe(0);
  });

  it('kennt zu jeder Form ein Bild', () => {
    for (const [name, count] of Object.entries(ROCKS)) for (let n = 0; n < count; n++) expect(thingPixels(name + n).cells.some(Boolean)).toBe(true);
    expect(thingPixels('leucht').cells.some(Boolean)).toBe(true);
  });
});
