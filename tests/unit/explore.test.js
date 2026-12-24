import { describe, expect, it } from 'vitest';
import { crewJobs } from '../../src/game/crews.js';
import { homeSector, neighbourSectors, sectorOf, sectorRect } from '../../src/game/explore.js';
import { flood, tilePath } from '../../src/game/paths.js';
import { createWorld, ownHomeIndex, SOLO_SEGMENTS, TERRAIN_TYPES } from '../../src/game/ring.js';
import { parseSave } from '../../src/game/save.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';
import saved from './fixtures/save-0.6.0.json';

const HOUR = 3600000;
const SEED = 3;
const world = createWorld(SEED, SOLO_SEGMENTS);

describe('Dunkle Karte', () => {
  it('beginnt mit dem eigenen Sektor', () => {
    for (let seed = 0; seed < 40; seed++) {
      const ring = createWorld(seed, SOLO_SEGMENTS);
      const home = ring.homes[ownHomeIndex(seed)];
      expect(homeSector(seed)).toBe(home.sector);
      expect(sectorOf(ring, home.x + 16, home.y + 20)).toBe(home.sector);
    }
  });

  it('grenzt nur über Kanten an, auch über die Naht', () => {
    expect(neighbourSectors(world, '0:0')).toEqual(['0:1', '4:4', '0:2']);
    expect(neighbourSectors(world, '4:5')).toEqual(['4:4', '4:3', '0:1']);
    expect(sectorRect(world, '1:3')).toEqual({ x: 32, y: 160, w: 32, h: 40 });
  });

});

describe('Übernahme aus 0.6.0', () => {
  it('erstattet fertige und laufende Bauwerke und deckt ihre Sektoren auf', () => {
    const loaded = parseSave(JSON.stringify(saved));
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.outposts).toEqual([]);
    expect(loaded.res.alloy).toBe(saved.res.alloy + 200);
    expect(loaded.notice).toEqual({ refund: 200, energy: 0, people: true, raids: true, faction: true, home: true, probes: true });
    expect(loaded.probes).toEqual([]);
    expect(loaded.base).toEqual(saved.base);
    expect(tick(loaded, saved.lastTick + HOUR).outposts).toEqual([]);
  });

  it('gibt den frei gewordenen Trupp an die Warteschlange', () => {
    const state = { ...saved, base: { ...saved.base, buildings: [...saved.base.buildings] } };
    state.base.buildings.push({ id: 2, type: 'habitat', x: 4, y: 7, lvl: 1, buildEnd: null, crew: null });
    state.base.nextId = 3;
    state.queue = [2];
    const loaded = parseSave(JSON.stringify(state));
    expect(loaded.queue).toEqual([]);
    expect(crewJobs(loaded).map((job) => job.id)).toContain(2);
  });
});

describe('Kachelwege', () => {
  it('kommt überallhin und rechnet zweimal gleich', () => {
    const first = flood(world, [0]);
    expect(first.cost.every((value) => value < 0x7fffffff)).toBe(true);
    expect(flood(createWorld(SEED, SOLO_SEGMENTS), [0])).toEqual(first);
  });

  it('nimmt Boden vor Wasser und geht über die Naht', () => {
    const flat = { w: 8, h: 40, terrain: new Uint8Array(320) };
    const water = TERRAIN_TYPES.indexOf('water');
    for (let x = 0; x < 7; x++) flat.terrain[20 * 8 + x] = water;
    const round = tilePath(flat, { x: 0, y: 19, w: 1, h: 1 }, 0, 21);
    expect(round.length).toBe(16);
    const seam = tilePath(flat, { x: 0, y: 1, w: 1, h: 1 }, 0, 38);
    expect(seam.length).toBe(3);
    expect(seam.points).toEqual([
      { x: 0.5, y: 1.5 },
      { x: 0.5, y: -1.5 },
    ]);
  });

  it('zählt Zusatzkosten beim Betreten', () => {
    const flat = { w: 4, h: 4, terrain: new Uint8Array(16) };
    expect(flood(flat, [0], (i) => (i === 1 ? 40 : 0)).cost[1]).toBe(41);
  });
});
