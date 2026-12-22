import { describe, expect, it } from 'vitest';
import {
  createSegment,
  createWorld,
  deltaY,
  homeIndex,
  isNeutralSector,
  MAX_PLOT,
  plotOrigin,
  SECTOR,
  SEGMENT,
  SOLO_SEGMENTS,
  TERRAIN_TYPES,
  worldToBase,
  wrapY,
} from '../../src/game/ring.js';
import { distanceTo, shortestPath } from '../../src/game/routes.js';
import { parseSave } from '../../src/game/save.js';
import saved from './fixtures/save-0.2.0.json';

const ROAD = TERRAIN_TYPES.indexOf('road');
const base = { w: 12, h: 16 };

describe('Ringwelt', () => {
  it('ist für denselben Seed gleich und für andere verschieden', () => {
    expect(createWorld(5, SOLO_SEGMENTS)).toEqual(createWorld(5, SOLO_SEGMENTS));
    expect(createSegment(5, 0).terrain).not.toEqual(createSegment(6, 0).terrain);
    const world = createWorld(5, SOLO_SEGMENTS);
    expect([world.w, world.h, world.homes.length]).toEqual([64, 600, 20]);
  });

  it('lässt beim Einschub eines Segments alle anderen unverändert', () => {
    const before = createWorld(9, SOLO_SEGMENTS);
    const after = createWorld(9, [...SOLO_SEGMENTS, 5]);
    const size = SEGMENT.w * SEGMENT.h * SOLO_SEGMENTS.length;
    expect(after.terrain.slice(0, size)).toEqual(before.terrain);
    expect(after.nodes.slice(0, before.nodes.length)).toEqual(before.nodes);
    expect(after.sites.slice(0, before.sites.length)).toEqual(before.sites);
    expect(after.homes.slice(0, 20)).toEqual(before.homes);
    // Nur die Kanten über die Naht ändern sich.
    const changed = before.edges.filter((e, i) => JSON.stringify(e) !== JSON.stringify(after.edges[i]));
    expect(changed).toHaveLength(3);
    expect(changed.every((e) => e.a.startsWith('4:') && e.b.startsWith('0:'))).toBe(true);
  });

  it('erreicht bei 50 Seeds jede Basis und jeden Knoten', () => {
    for (let seed = 0; seed < 50; seed++) {
      const world = createWorld(seed, SOLO_SEGMENTS);
      const linked = new Set([world.nodes[0].key]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const { a, b } of world.edges) {
          if (linked.has(a) !== linked.has(b)) {
            linked.add(a).add(b);
            grew = true;
          }
        }
      }
      expect(linked.size, `Seed ${seed}`).toBe(world.nodes.length);
    }
  });

  it('hält Ziele und fremde Straßen aus jedem Höchst-Baufeld heraus', () => {
    for (let seed = 0; seed < 50; seed++) {
      const world = createWorld(seed, SOLO_SEGMENTS);
      for (const home of world.homes) {
        const left = home.x + MAX_PLOT.x;
        const top = home.y + MAX_PLOT.y;
        for (const site of world.sites) {
          const inside =
            site.x + 2 > left && site.x < left + MAX_PLOT.w && site.y + 2 > top && site.y < top + MAX_PLOT.h;
          expect(inside, `Seed ${seed}, Ziel ${site.key}`).toBe(false);
        }
        // Straße im Höchst-Baufeld liegt nur auf der Höhe der eigenen Zufahrt.
        for (let y = top; y < top + MAX_PLOT.h; y++) {
          for (let x = left; x < left + MAX_PLOT.w; x++) {
            if (world.terrain[y * world.w + x] === ROAD) expect(y - home.y).toBe(20);
          }
        }
      }
    }
  });

  it('gibt jedem der 4 Heimatplätze je Segment genau 2 neutrale Nachbarsektoren', () => {
    const rows = 3 * SOLO_SEGMENTS.length;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < 2; col++) {
        if (isNeutralSector(col, row)) continue;
        let neutral = 0;
        for (const dy of [-1, 0, 1]) {
          for (let c = 0; c < 2; c++) {
            if ((dy !== 0 || c !== col) && isNeutralSector(c, (row + dy + rows) % rows)) neutral++;
          }
        }
        expect(neutral, `Spalte ${col}, Zeile ${row}`).toBe(2);
      }
    }
    expect(createWorld(1, [0]).homes).toHaveLength(4);
  });

  it('läuft in y um', () => {
    const world = createWorld(1, SOLO_SEGMENTS);
    expect([wrapY(world, -1), wrapY(world, 600), wrapY(world, 601)]).toEqual([599, 0, 1]);
    expect([deltaY(world, 598, 2), deltaY(world, 2, 598), deltaY(world, 0, 300)]).toEqual([4, -4, 300]);
    const origin = { x: 10, y: 592 };
    expect(worldToBase(origin, base, world, 10, 592)).toEqual({ x: 0, y: 0 });
    expect(worldToBase(origin, base, world, 21, 7)).toEqual({ x: 11, y: 15 });
    expect(worldToBase(origin, base, world, 21, 8)).toBeNull();
    expect(worldToBase(origin, base, world, 9, 0)).toBeNull();
  });

  it('legt das Baufeld mittig in den Heimatsektor', () => {
    const world = createWorld(3, SOLO_SEGMENTS);
    const home = world.homes[homeIndex(3, world.homes.length)];
    expect(plotOrigin(world, home, base)).toEqual({ x: home.x + 10, y: home.y + 12 });
    expect(SECTOR).toEqual({ w: 32, h: 40 });
  });
});

describe('Wege', () => {
  const world = createWorld(7, SOLO_SEGMENTS);
  const a = world.homes[0];
  const b = world.homes[9];

  it('findet denselben Weg hin und zurück gleich lang', () => {
    const there = shortestPath(world, a.node, b.node);
    expect(there.nodes[0]).toBe(a.node);
    expect(there.nodes.at(-1)).toBe(b.node);
    expect(shortestPath(world, b.node, a.node).length).toBe(there.length);
  });

  it('nimmt um eine Sperre herum einen längeren Weg oder gibt null zurück', () => {
    const path = shortestPath(world, a.node, b.node);
    const detour = shortestPath(world, a.node, b.node, new Set([path.nodes.find((key) => world.nodes.find((n) => n.key === key).kind === 'cross')]));
    expect(detour.length).toBeGreaterThanOrEqual(path.length);
    expect(shortestPath(world, a.node, b.node, new Set([b.node]))).toBeNull();
  });

  it('misst bis zu einem Ziel neben der Straße', () => {
    const own = world.nodes.find((n) => n.key === a.node);
    expect(distanceTo(world, a.node, own.x, own.y)).toBe(0);
    for (const site of world.sites) expect(distanceTo(world, a.node, site.x, site.y)).toBeLessThan(400);
  });
});

it('lädt einen Spielstand aus 0.2.0 und behält Gelände und Gebäude', () => {
  const loaded = parseSave(JSON.stringify(saved));
  expect(loaded.base.tiles).toEqual(saved.base.tiles);
  expect(loaded.base.buildings).toMatchObject(saved.base.buildings);
});
