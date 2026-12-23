import { describe, expect, it } from 'vitest';
import { crewJobs } from '../../src/game/crews.js';
import {
  cancelProbe,
  homeSector,
  neighbourSectors,
  probeBlocker,
  probeCost,
  probeSeconds,
  sectorOf,
  sectorRect,
  startProbe,
} from '../../src/game/explore.js';
import { flood, tilePath } from '../../src/game/paths.js';
import { createWorld, ownHomeIndex, SOLO_SEGMENTS, TERRAIN_TYPES } from '../../src/game/ring.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';
import { shiftTime, tick } from '../../src/game/time.js';
import saved from './fixtures/save-0.6.0.json';

const HOUR = 3600000;
const SEED = 3;
const world = createWorld(SEED, SOLO_SEGMENTS);

function colony(energy = 400) {
  const state = createState(SEED, 0);
  state.res.energy = energy;
  return state;
}
const near = (state) => neighbourSectors(world, state.explored[0])[0];

describe('Dunkle Karte', () => {
  it('beginnt mit dem eigenen Sektor', () => {
    for (let seed = 0; seed < 40; seed++) {
      const ring = createWorld(seed, SOLO_SEGMENTS);
      const home = ring.homes[ownHomeIndex(seed)];
      expect(homeSector(seed)).toBe(home.sector);
      expect(sectorOf(ring, home.x + 16, home.y + 20)).toBe(home.sector);
      expect(createState(seed, 0).explored).toEqual([home.sector]);
    }
  });

  it('grenzt nur über Kanten an, auch über die Naht', () => {
    expect(neighbourSectors(world, '0:0')).toEqual(['0:1', '4:4', '0:2']);
    expect(neighbourSectors(world, '4:5')).toEqual(['4:4', '4:3', '0:1']);
    expect(sectorRect(world, '1:3')).toEqual({ x: 32, y: 160, w: 32, h: 40 });
  });

  it('kostet Energie je erkundetem Sektor und dauert entsprechend, höchstens 60 min', () => {
    const state = colony();
    expect([probeCost(state), probeSeconds(state)]).toEqual([80, 120]);
    const later = { ...state, explored: Array(40).fill('0:0') };
    expect([probeCost(later), probeSeconds(later)]).toEqual([3200, 3600]);
  });

  it('nennt jeden Ablehnungsgrund', () => {
    const state = colony();
    const sector = near(state);
    expect(probeBlocker(state, world, state.explored[0])).toBe('known');
    const far = world.homes.find((h) => h.sector !== state.explored[0] && probeBlocker(state, world, h.sector));
    expect(probeBlocker(state, world, far.sector)).toBe('far');
    expect(probeBlocker(colony(10), world, sector)).toBe('cost');
    const flying = startProbe(state, world, sector, 0);
    expect(probeBlocker(flying, world, sector)).toBe('busy');
    expect(startProbe(flying, world, sector, 0)).toBe(flying);
  });

  it('deckt auf, ohne einen Trupp zu belegen, und gibt beim Zurückrufen alles zurück', () => {
    const state = colony();
    const flying = startProbe(state, world, near(state), 0);
    expect(flying.res.energy).toBe(320);
    expect(crewJobs(flying)).toEqual([]);
    expect(cancelProbe(flying)).toEqual(state);
    expect(tick(flying, 119000).explored).toHaveLength(1);
    const done = tick(flying, 120000);
    expect(done.explored).toEqual([state.explored[0], near(state)]);
    expect(done.probe).toBeNull();
  });

  it('rechnet online wie offline, auch beim Vorspulen und nach 8 Stunden', () => {
    const state = colony();
    let online = startProbe(state, world, near(state), 0);
    const offline = tick(online, HOUR);
    for (let s = 1; s <= 3600; s++) online = tick(online, s * 1000);
    expect(online).toEqual(offline);
    const flying = startProbe(state, world, near(state), 0);
    expect(shiftTime(flying, HOUR, 0).explored).toHaveLength(2);
    expect(tick(flying, 20 * HOUR).probe).toBeNull();
  });

  it('dauert bei zurückgestellter Uhr höchstens ihre volle Zeit', () => {
    const state = startProbe({ ...colony(), lastTick: HOUR, simTime: HOUR }, world, near(colony()), HOUR);
    expect(tick(state, 0).probe).toMatchObject({ start: 0, end: 120000 });
  });

  it('wird mitten im Flug gespeichert und gelesen', () => {
    const state = startProbe(colony(), world, near(colony()), 0);
    expect(parseSave(serialize(state))).toEqual(state);
  });
});

describe('Übernahme aus 0.6.0', () => {
  it('erstattet fertige und laufende Bauwerke und deckt ihre Sektoren auf', () => {
    const loaded = parseSave(JSON.stringify(saved));
    expect(loaded.v).toBe(5);
    expect(loaded.outposts).toEqual([]);
    expect(loaded.res.alloy).toBe(saved.res.alloy + 200);
    expect(loaded.notice).toEqual({ refund: 200 });
    expect(loaded.probe).toBeNull();
    expect(loaded.explored[0]).toBe(homeSector(saved.seed));
    expect(new Set(loaded.explored).size).toBe(loaded.explored.length);
    expect(loaded.explored.length).toBeGreaterThan(1);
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
