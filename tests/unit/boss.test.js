import { describe, expect, it } from 'vitest';
import { BOSS_REST_MS, BOSS_SECONDS_PER_TILE, HOME_RAID_MS, NEST_FILL_MS, RAID_SECONDS_PER_TILE, SHOOT_RANGE } from '../../src/game/balance.js';
import { bossAt, bossesOf, bossSighting, bossTrail } from '../../src/game/boss.js';
import { sectorOf } from '../../src/game/explore.js';
import { createWorld, TERRAIN_TYPES } from '../../src/game/ring.js';
import { homeRaid } from '../../src/game/homeguard.js';
import { changeRoads, tilePoints } from '../../src/game/roads.js';
import { pointAlong } from '../../src/game/route.js';
import { probeAtBoss } from '../../src/components/devBoss.js';
import { probeFate, shooterAt } from '../../src/game/probes.js';
import { distance, plotRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';
import { nestFill } from '../../src/game/nests.js';
import { gathering, marching, nestBeast, packBeast, resident } from '../../src/render/wildlife.js';

const MINUTE = 60000;
const setup = (seed = 1) => ({ state: createState(seed, 0), world: worldFor(seed) });

describe('Wandernder Boss', () => {
  it('bleibt in 20 Welten im eigenen Sektor, auf dem Trockenen und weit weg von allen Baufeldern', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state, world } = setup(seed);
      const plots = world.homes.map((_, index) => plotRect(world, index));
      for (const boss of bossesOf(world)) {
        expect(boss.stops).toHaveLength(5);
        const sector = sectorOf(world, boss.area.x, boss.area.y);
        for (const p of bossTrail(state, world, boss)) {
          expect(world.terrain[Math.floor(p.y) * world.w + Math.floor(p.x)]).not.toBe(TERRAIN_TYPES.indexOf('water'));
          expect(sectorOf(world, Math.floor(p.x), Math.floor(p.y))).toBe(sector);
          expect(Math.min(...plots.map((plot) => distance(world, plot, p)))).toBeGreaterThanOrEqual(7);
        }
      }
    }
  });

  it('läuft ohne Sprünge, rastet überall gleich lang und beginnt die Runde von vorn', () => {
    const { state, world } = setup();
    for (const boss of bossesOf(world).slice(0, 3)) {
      let rest = 0;
      let last = bossAt(state, world, boss, 0);
      for (let t = 1000; t <= boss.period; t += 1000) {
        const here = bossAt(state, world, boss, t);
        expect(distance(world, last, here)).toBeLessThanOrEqual(1.01 / BOSS_SECONDS_PER_TILE);
        if (here.resting) rest += 1000;
        last = here;
      }
      expect(Math.abs(rest - 5 * BOSS_REST_MS)).toBeLessThanOrEqual(5000);
      expect(bossAt(state, world, boss, 12345 + boss.period)).toEqual(bossAt(state, world, boss, 12345));
    }
  });

  it('steht mit angedocktem Segment an derselben Stelle', () => {
    const { state, world } = setup();
    const [first] = world.segmentIds;
    const docked = createWorld(1, [first, 77, ...world.segmentIds.slice(1)]);
    const same = bossesOf(docked).find((b) => b.key === bossesOf(world)[0].key);
    expect(bossAt(state, docked, same, 5 * MINUTE)).toEqual(bossAt(state, world, bossesOf(world)[0], 5 * MINUTE));
  });

  // Der Umweg beginnt auf ganzen Kacheln der Runde, deshalb eine halbe Kachel Spielraum.
  it('geht um eigene Außenposten herum', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const middle = bossAt(state, world, boss, 0);
    const post = { id: 9, x: Math.floor(middle.x) - 4, y: Math.floor(middle.y) - 4, w: 8, h: 8, buildings: [] };
    const built = { ...state, outposts: [post] };
    for (let t = 0; t < boss.period; t += 5000) expect(distance(world, post, bossAt(built, world, boss, t))).toBeGreaterThanOrEqual(3.5);
  });

  it('betritt in 10 Welten keine Straße und geht an Stationen mit Abstand vorbei', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { state, world } = setup(seed);
      const boss = bossesOf(world)[0];
      const round = bossTrail(state, world, boss);
      // Quer über seine Runde: eine Straße durch den halben Sektor und eine Titanmine.
      const cross = round[Math.floor(round.length / 3)];
      const road = Array.from({ length: 14 }, (_, k) => Math.floor(cross.y) * world.w + Math.floor(cross.x) - 7 + k).filter((i) => Math.abs((i % world.w) - cross.x) <= 8);
      const spot = round[Math.floor((2 * round.length) / 3)];
      const mine = { id: 1, x: Math.floor(spot.x) - 1, y: Math.floor(spot.y) - 1, w: 3, h: 3 };
      const built = { ...state, roads: changeRoads(world, {}, road), stations: [mine] };
      const trail = bossTrail(built, world, boss);
      expect(trail.length).toBeGreaterThan(20);
      for (const p of trail) {
        for (const i of road) expect(Math.max(Math.abs((i % world.w) + 0.5 - p.x), Math.abs(Math.floor(i / world.w) + 0.5 - p.y))).toBeGreaterThanOrEqual(2.5);
        expect(distance(world, mine, p)).toBeGreaterThanOrEqual(3.5);
      }
    }
  });

  it('plant um, sobald eine neue Straße im Bau ist, und bleibt dabei, wenn sie fertig ist', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const before = bossTrail(state, world, boss);
    const cross = before[Math.floor(before.length / 3)];
    const tiles = Array.from({ length: 9 }, (_, k) => Math.floor(cross.y) * world.w + Math.floor(cross.x) - 4 + k);
    const building = { ...state, works: [{ id: 1, kind: 'road', station: 1, tiles }] };
    const planned = bossTrail(building, world, boss);
    expect(planned).not.toEqual(before);
    expect(bossTrail({ ...state, roads: changeRoads(world, {}, tiles) }, world, boss)).toEqual(planned);
  });

  it('taucht durch Bauen nicht anderswo auf: abseits des Gebauten steht er wie vorher', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const spot = bossAt(state, world, boss, 0);
    const mine = { id: 1, x: Math.floor(spot.x) - 1, y: Math.floor(spot.y) - 1, w: 3, h: 3 };
    const built = { ...state, stations: [mine] };
    let same = 0;
    let all = 0;
    for (let t = 0; t < boss.period; t += 5000, all++) {
      const before = bossAt(state, world, boss, t);
      if (distance(world, before, bossAt(built, world, boss, t)) < 0.01) same++;
      else expect(distance(world, mine, before)).toBeLessThan(8);
    }
    expect(same / all).toBeGreaterThan(0.6);
  });

  it('läuft auch um Gebautes herum ohne Sprünge', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const spot = bossTrail(state, world, boss)[Math.floor(boss.length / 2)];
    const built = { ...state, stations: [{ id: 1, x: Math.floor(spot.x) - 1, y: Math.floor(spot.y) - 1, w: 3, h: 3 }] };
    let last = bossAt(built, world, boss, 0);
    for (let t = 500; t <= boss.period; t += 500) {
      const here = bossAt(built, world, boss, t);
      expect(distance(world, last, here)).toBeLessThan(0.5);
      last = here;
    }
  });

  it('schießt auf Sonden dort, wo er gerade ist, und nicht mehr an seinem Bau', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const lair = boss.points[0];
    const times = Array.from({ length: 200 }, (_, n) => n * MINUTE);
    const byBoss = (at, t) => shooterAt(state, world, at, t, 'scout')?.by === 'boss';
    const away = times.filter((t) => distance(world, lair, bossAt(state, world, boss, t)) > SHOOT_RANGE.boss + 2);
    expect(away.length).toBeGreaterThan(20);
    expect(away.some((t) => byBoss(bossAt(state, world, boss, t), t))).toBe(true);
    expect(away.some((t) => byBoss(lair, t))).toBe(false);
  });

  it('schläft er, bleibt eine Sonde neben ihm heil', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const asleep = Array.from({ length: 400 }, (_, n) => n * 10000).filter((t) => bossAt(state, world, boss, t).resting);
    expect(asleep.length).toBeGreaterThan(20);
    expect(asleep.some((t) => shooterAt(state, world, bossAt(state, world, boss, t), t, 'scout')?.by === 'boss')).toBe(false);
  });

  it('Test-Modus: geweckt läuft er sofort und schießt auf die Sonde, die vor ihm steht', () => {
    const { state, world } = setup();
    for (const now of [0, 3 * MINUTE, 11 * MINUTE]) {
      const next = probeAtBoss(state, world, { x: 32, y: 60 }, now);
      const { downs, hitSteps } = probeFate(next, world, next.probes[0]);
      expect(hitSteps[0].length).toBeGreaterThan(0);
      expect(downs.every(({ by }) => by === 'boss')).toBe(true);
    }
  });

  it('merkt sich, wo eine Sonde ihn sah, online wie offline', () => {
    const { state, world } = setup();
    const boss = bossesOf(world)[0];
    const at = { x: boss.points[0].x, y: boss.points[0].y };
    const probe = { id: 1, kind: 'scout', side: { x: 0, y: 0 }, leapt: null, points: [at, at], start: 0, hits: [0], done: 0, tiles: 0, returning: false };
    const start = { ...state, immortal: true, probes: [probe] };
    expect(probeFate(start, world, probe).how).toBe('turn');
    let online = start;
    for (let t = 1; t <= 60; t++) online = tick(online, t * MINUTE);
    const offline = tick(start, 60 * MINUTE);
    expect(offline.seen).toEqual(online.seen);
    const time = offline.seen[boss.key];
    expect(time).toBeGreaterThan(0);
    const gone = { ...offline, probes: [] };
    const seen = bossSighting(gone, world, boss, time + 30 * MINUTE);
    expect(seen).toMatchObject({ live: false, at: time });
    expect(distance(world, seen, at)).toBeLessThanOrEqual(6);
    expect(bossSighting(state, world, boss, 0)).toBeNull();
  });
});

describe('Kreaturen am Nest', () => {
  it('sind immer da, laufen ohne Sprünge und tun Verschiedenes', () => {
    const { world } = setup();
    for (const site of world.sites.filter((s) => s.kind === 'nest').slice(0, 4)) {
      const poses = new Set();
      for (let n = 0; n < 4; n++) {
        let last = nestBeast(world, site, n, 1e6);
        for (let t = 1e6; t < 1e6 + 3 * MINUTE; t += 100) {
          const here = nestBeast(world, site, n, t);
          poses.add(here.pose);
          expect(Math.abs(here.x - last.x) + Math.abs(here.y - last.y)).toBeLessThan(0.5);
          expect(distance(world, { x: site.x, y: site.y, w: 2, h: 2 }, here)).toBeLessThanOrEqual(4);
          last = here;
        }
      }
      expect([...poses].sort()).toEqual(['eat', 'look', 'sleep', 'walk']);
    }
  });

  /** Ein Nest, dessen Rudel in zwei Minuten zur Hauptbasis aufbricht. */
  const raidSoon = () => {
    const { world, state } = setup();
    state.base.buildings[0].lvl = 5;
    state.base.buildings.push({ id: 90, type: 'habitat', x: 0, y: 0, lvl: 2, buildEnd: null, crew: null });
    const { nest, tiles } = homeRaid({ ...state, raidPeace: 0 });
    const site = world.sites.find((s) => s.key === nest.replace('home/', ''));
    return { world, site, tiles, state: { ...state, raidPeace: 0, raids: { [nest]: 2 * MINUTE } } };
  };

  it('vor einem Überfall schlüpft das Rudel einzeln aus dem Nest', () => {
    const { world, site, state } = raidSoon();
    expect(gathering(state, site, -1)).toEqual([]);
    expect(gathering(state, site, 2 * MINUTE)).toEqual([]);
    const [pack] = gathering(state, site, 0);
    const out = (t) => Array.from({ length: pack.size }, (_, k) => packBeast(world, site, pack, k, t)).filter(Boolean);
    // Die vier Bewohner sind schon da und ziehen mit.
    expect(pack.herd).toBe(4);
    let last = 5;
    expect(out(0)).toHaveLength(last);
    for (let t = 0; t < 2 * MINUTE; t += 1000) {
      const here = out(t);
      expect(here.length - last).toBeGreaterThanOrEqual(0);
      expect(here.length - last).toBeLessThanOrEqual(1);
      // Wer neu ist, kommt klein aus der Mitte.
      if (here.length > last) {
        const small = here.reduce((a, b) => (b.grow < a.grow ? b : a));
        expect(small.grow).toBeLessThan(0.35);
        expect(distance(world, small, { x: site.x + 1, y: site.y + 1.4 })).toBeLessThan(1.5);
      }
      last = here.length;
    }
    expect(last).toBe(pack.size);
    expect(out(2 * MINUTE - 1).every(({ grow }) => grow === 1)).toBe(true);
  });

  it('nach dem Aufbruch ist das Nest leer und füllt sich einzeln wieder', () => {
    const { world, site, state } = raidSoon();
    const count = (s, t) => [0, 1, 2, 3].filter((n) => resident(s, world, site, n, t)).length;
    expect(count(state, 2 * MINUTE - 1)).toBe(4);
    const seen = [];
    for (let t = 2 * MINUTE; t <= 2 * MINUTE + NEST_FILL_MS; t += NEST_FILL_MS / 8) seen.push(count(state, t));
    expect(seen).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
    // Ist der Überfall abgerechnet, zählt derselbe Aufbruch weiter.
    const [key] = Object.keys(state.raids);
    const later = { ...state, raids: { [key]: 2 * MINUTE + HOME_RAID_MS }, raidWaves: { [key]: 1 } };
    expect(nestFill(later, site.key, 3 * MINUTE)).toBe(nestFill(state, site.key, 3 * MINUTE));
  });

  it('dieselben Tiere ziehen los, ohne Sprung', () => {
    const { world, site, tiles, state } = raidSoon();
    const [pack] = gathering(state, site, 0);
    const points = tilePoints(world, tiles);
    for (let k = 0; k < pack.size; k++) {
      const behind = k * 0.5;
      let last = packBeast(world, site, pack, k, pack.start - 100);
      for (let t = pack.start; t < pack.start + 60000; t += 100) {
        const walked = Math.min(tiles.length - 1, (t - pack.start) / (RAID_SECONDS_PER_TILE * 1000));
        const here = marching(world, pack, k, { on: pointAlong(points, Math.max(0, walked - behind)), walked }, t);
        expect(distance(world, last, here)).toBeLessThan(0.5);
        last = here;
      }
    }
  });
});
