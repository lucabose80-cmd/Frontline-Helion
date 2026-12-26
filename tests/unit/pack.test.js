import { describe, expect, it } from 'vitest';
import { WAVE_ORDER } from '../../src/game/balance.js';
import { wetness } from '../../src/game/dry.js';
import { homeRaid } from '../../src/game/homeguard.js';
import { broodOf } from '../../src/game/nests.js';
import { bigOnes, fightPack, packSpot, SPLASH } from '../../src/game/pack.js';
import { patrolSpot, neutralSectors, patrolOf } from '../../src/game/patrols.js';
import { bestHomeSpot, waveOf, walkMs } from '../../src/game/raiders.js';
import { wrapY } from '../../src/game/ring.js';
import { homePlot, worldFor } from '../../src/game/sight.js';
import { tilePath } from '../../src/game/paths.js';
import { pathLength, pointAlong } from '../../src/game/route.js';
import { createState } from '../../src/game/state.js';
import { beastAt, leavers } from '../../src/render/effects/drawBattle.js';
import { livingOf, raidersAt, staggerFalls } from '../../src/render/effects/raids.js';
import { canFly } from '../../src/render/figures/beast.js';
import { nestBeast } from '../../src/render/wildlife.js';

const HORDE = 2;
/** Ein Verteidiger, der auf jeder Wegkachel gleich viel Schaden macht. */
const gun = (fight, hit, tiles = 10) => ({ fight, hits: Array(tiles).fill(hit) });
const fight = (list, more = {}) => fightPack({ strength: 100, size: 30, wave: HORDE, last: 9, holds: true, fallsAt: 9, list, ...more });
/** Nummern in der Reihenfolge, in der sie fallen. */
const order = ({ falls }) => falls.map((at, n) => [at, n]).filter(([at]) => at !== null).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

describe('Einzelwesen im Kampf', () => {
  it('hält die Abwehr, fallen alle, aber nicht auf einmal', () => {
    for (const kind of ['beam', 'swarm', 'drones', 'charge', 'shield']) {
      const { falls } = fight([gun(kind, 10)]);
      expect(falls.every((at) => at > 0 && at <= 9)).toBe(true);
      expect(new Set(falls).size).toBeGreaterThan(8);
    }
  });

  it('hält sie nicht, fällt nur so viel, wie der Schaden hergibt', () => {
    const { falls } = fight([gun('charge', 5)], { holds: false, fallsAt: -1 });
    const left = falls.filter((at) => at === null).length;
    expect(left).toBeGreaterThan(5);
    expect(left).toBeLessThan(28);
  });

  it('Strahlen holen zuerst die Großen, jeder Turm ein eigenes Ziel', () => {
    const { falls, aims } = fight([gun('beam', 5), gun('beam', 5)]);
    expect(order({ falls }).slice(0, 4).every(([, n]) => n < 5)).toBe(true);
    expect(aims[0][0][0]).not.toBe(aims[1][0][0]);
  });

  it('Schwärme fressen erst die Kleinen weg, der Anführer fällt am Ende', () => {
    const { falls } = fight([gun('swarm', 10)]);
    const last = order({ falls }).slice(-bigOnes(HORDE)).map(([, n]) => n).sort();
    expect(last).toEqual([0, 1, 2, 3, 4]);
  });

  it('Granaten reißen eine ganze Gruppe um, Schläge aus dem Versteck treffen das stärkste Tier', () => {
    const shell = fight([gun('shell', 20)]);
    const together = Math.max(...shell.falls.map((at) => shell.falls.filter((other) => other === at).length));
    expect(together).toBeGreaterThanOrEqual(SPLASH - 1);
    const ambush = fight([gun('ambush', 11)]);
    expect(order(ambush)[0][1]).toBe(0);
  });

  it('große Tiere halten mehr aus und zeigen, wie viel Leben sie noch haben', () => {
    const { wounds } = fight([gun('beam', 10)]);
    expect(wounds).toHaveLength(5);
    expect(wounds[0].length).toBeGreaterThan(3);
    expect(wounds[0].at(-1)[1]).toBe(0);
  });

  it('eine Horde läuft breit, der Anführer vorn', () => {
    const spots = Array.from({ length: 30 }, (_, n) => packSpot(n, 30, HORDE));
    const sides = spots.map(([, side]) => side);
    expect(Math.max(...sides) - Math.min(...sides)).toBeGreaterThan(7);
    expect(spots.every(([behind]) => behind >= spots[0][0])).toBe(true);
  });
});

/** Der nächste Angriff auf die Hauptbasis, Kern 6 mit ein paar Türmen, als Welle wave zur Zeit 0 aufgebrochen. */
function siege(seed, faction, wave, towers = 2) {
  let state = { ...createState(seed, 0), faction, raidPeace: 0 };
  state.base.buildings[0].lvl = 6;
  state.base.buildings.push({ id: 90, type: 'arcology', x: 0, y: 0, lvl: 5, buildEnd: null, crew: null });
  for (let n = 0; n < towers; n++) {
    const spot = bestHomeSpot(state);
    if (spot) state = { ...state, base: { ...state.base, buildings: [...state.base.buildings, { id: 91 + n, type: 'plasma', ...spot, lvl: 3, buildEnd: null, crew: null }] } };
  }
  const raid = homeRaid(state);
  if (!raid) return null;
  const at = WAVE_ORDER.findIndex((_, n) => waveOf({ ...state, raidWaves: { [raid.nest]: n } }, raid.nest) === wave);
  state = { ...state, raids: { ...state.raids, [raid.nest]: 0 }, raidWaves: { ...state.raidWaves, [raid.nest]: at } };
  return { state, raid, world: worldFor(seed) };
}

describe('Tiere und Wasser', () => {
  const wetAt = (state, world, { x, y }) => wetness(state, world).wet[wrapY(world, Math.floor(y)) * world.w + Math.floor(x)];

  it('kein Nest und kein Rastplatz daran liegt im Wasser', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const world = worldFor(seed);
      for (const site of world.sites.filter((s) => s.kind === 'nest')) {
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) expect(wetAt(null, world, { x: site.x + dx, y: site.y + dy })).toBe(0);
        for (let n = 0; n < 34; n++) for (const now of [0, 700, 5000]) expect(wetAt(null, world, nestBeast(world, site, n, now))).toBe(0);
      }
    }
  });

  it('kein Weg führt durchs Wasser, wenn es einen trockenen gibt, und Läufer bleiben auch daneben trocken', () => {
    let [bites, seen, wetWalkers, wetBites, paths, jumps] = [0, 0, 0, 0, 0, 0];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const found = siege(seed, 'aurora', HORDE);
      if (!found) continue;
      const { state, raid, world } = found;
      paths += raid.tiles.filter((i) => wetness(state, world).wet[i]).length;
      const brood = broodOf(raid.nest);
      for (let now = 0; now < 90000; now += 1000) {
        for (const group of raidersAt(state, now)) {
          const scene = { state, world, now, replay: null };
          for (const n of livingOf(group)) {
            if (canFly(brood, n, HORDE)) continue;
            seen++;
            const on = beastAt(scene, group, n);
            wetWalkers += wetAt(state, world, on);
          }
        }
      }
    }
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const found = siege(seed, 'aurora', HORDE, 0);
      if (!found) continue;
      const { state, raid, world } = found;
      const start = walkMs(raid);
      const before = new Map();
      for (let now = start; now < start + 8000; now += 250) {
        for (const group of raidersAt(state, now)) {
          if (group.outlook.holds || group.over < 0) continue;
          const all = leavers({ state, world, now, replay: null }, group);
          for (const on of all) {
            bites++;
            const id = `${group.raid.nest}/${on.n}`;
            const last = before.get(id);
            if (last && !canFly(broodOf(raid.nest), on.n, HORDE) && Math.hypot(on.x - last.x, on.y - last.y) > 3) jumps++;
            before.set(id, on);
            if (!canFly(broodOf(raid.nest), on.n, HORDE)) wetBites += wetAt(state, world, on);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(5000);
    expect(bites).toBeGreaterThan(5000);
    expect(paths).toBe(0);
    expect(wetWalkers).toBe(0);
    expect(wetBites).toBe(0);
    // Niemand springt: In einer Viertelsekunde kommt keiner weiter als ein paar Schritte.
    expect(jumps).toBe(0);
  });

  it('liegt ein Graben mit Lücke bis an den Rand des Baufelds, geht der Weg außen herum zur Lücke', () => {
    let checked = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const found = siege(seed, 'aurora', HORDE, 0);
      if (!found) continue;
      const { state, world } = found;
      const { w, h, buildings } = state.base;
      const around = (x, y) => buildings.some((b) => Math.abs(x - b.x - 0.5) <= 2 && Math.abs(y - b.y - 0.5) <= 2);
      // Nur Wasser ringsum (auch über die oberste Reihe), rechts offen, sonst nackter Boden.
      const tiles = state.base.tiles.map((_, i) => {
        const [x, y] = [i % w, Math.floor(i / w)];
        const rim = (y === 0 || y === h - 2 || x === 1) && x >= 1;
        return { t: rim && !around(x, y) ? 'water' : 'ground' };
      });
      const moated = { ...state, base: { ...state.base, tiles } };
      const raid = homeRaid(moated);
      const { wet } = wetness(moated, world);
      expect(raid.tiles.filter((i) => wet[i])).toEqual([]);
      checked++;
    }
    expect(checked).toBeGreaterThan(4);
  });

  it('auch Wachen, Bautrupps und Reparaturteams gehen um Wasser herum', () => {
    let steps = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const world = worldFor(seed);
      const state = createState(seed, 0);
      const plot = homePlot(state, world);
      const water = wetness(state, world);
      for (const site of world.sites.filter((s) => s.kind === 'nest')) {
        const { points } = tilePath(world, plot, site.x, site.y, water);
        const length = pathLength(points);
        for (let d = 0; d <= length; d += 0.25) {
          steps++;
          expect(wetAt(state, world, pointAlong(points, d))).toBe(0);
        }
      }
    }
    expect(steps).toBeGreaterThan(500);
  });

  it('über eine eigene Straße darf man auch auf dem Wasser', () => {
    const world = worldFor(1);
    const state = createState(1, 0);
    const i = wetness(null, world).wet.findIndex((w) => w);
    const at = { x: (i % world.w) + 0.5, y: Math.floor(i / world.w) + 0.5 };
    const height = world.h / world.segmentIds.length;
    const segment = world.segmentIds[Math.floor(at.y / height)];
    const built = { ...state, roads: { [segment]: [i % (world.w * height)] } };
    expect(wetAt(built, world, at)).toBe(0);
    expect(wetAt(state, world, at)).toBe(1);
  });

  it('Patrouillen laufen um Seen herum', () => {
    for (const seed of [1, 2, 3]) {
      const world = worldFor(seed);
      const state = createState(seed, 0);
      for (const sector of neutralSectors(world).slice(0, 4)) {
        const patrol = patrolOf(world, sector);
        for (let now = 0; now < 600000; now += 1500) expect(wetAt(state, world, patrolSpot(state, world, patrol, now))).toBe(0);
      }
    }
  });
});

describe('Sterben im Bild', () => {
  it('wer im selben Augenblick getroffen wird, fällt trotzdem nacheinander, auch kurz vor dem Ziel', () => {
    for (const at of [2, 9]) {
      const falls = staggerFalls(Array(6).fill(at), { size: 6, wave: 0 }, 9, 4000);
      expect(new Set(falls).size).toBe(6);
      expect(Math.max(...falls)).toBeLessThanOrEqual(9);
      expect(Math.max(...falls) - Math.min(...falls)).toBeLessThan(1);
    }
    expect(staggerFalls([null, 1, 5], { size: 3, wave: 0 }, 9, 4000)).toEqual([null, 1, 5]);
  });
});
