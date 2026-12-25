import { describe, expect, it } from 'vitest';
import { moatTiles } from '../../src/components/moat.js';
import { WAVE_ORDER } from '../../src/game/balance.js';
import { wetness } from '../../src/game/dry.js';
import { homeRaid } from '../../src/game/homeguard.js';
import { broodOf } from '../../src/game/nests.js';
import { bestHomeSpot, walkMs, waveOf } from '../../src/game/raiders.js';
import { deltaY, wrapY } from '../../src/game/ring.js';
import { worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';
import { beastAt, leavers } from '../../src/render/effects/drawBattle.js';
import { livingOf, replayAt, replayMs } from '../../src/render/effects/raids.js';
import { canFly } from '../../src/render/figures/beast.js';

const HORDE = 2;

/** Eine volle Basis mit dem Graben aus dem Test-Modus, die Horde ist durchgekommen. */
function stormed(seed, faction) {
  let state = { ...createState(seed, 0), faction, raidPeace: 0 };
  state.base.buildings[0].lvl = 6;
  state.base.buildings.push({ id: 90, type: 'arcology', x: 0, y: 0, lvl: 5, buildEnd: null, crew: null });
  for (const [n, type] of ['habitat', 'reactor', 'drill', 'depot', 'plasma', 'plasma', 'guard', 'hydro'].entries()) {
    const spot = bestHomeSpot(state);
    if (spot) state.base.buildings.push({ id: 80 + n, type, ...spot, lvl: 3, buildEnd: null, crew: null });
  }
  state = { ...state, base: { ...state.base, tiles: moatTiles(state.base) } };
  const raid = homeRaid(state);
  const wave = WAVE_ORDER.findIndex((_, n) => waveOf({ ...state, raidWaves: { [raid.nest]: n } }, raid.nest) === HORDE);
  state = { ...state, raids: { ...state.raids, [raid.nest]: 0 }, raidWaves: { ...state.raidWaves, [raid.nest]: wave } };
  return tick(state, walkMs(raid) + 30000);
}

describe('Horde am Wassergraben, der ganze Rückblick', () => {
  it('Läufer sind nie im Wasser, weder im Anmarsch noch beim Angriff, und springen nicht darüber', () => {
    const bad = [];
    let [seen, bites] = [0, 0];
    for (const faction of ['aurora', 'vanta']) {
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 13]) {
        const state = stormed(seed, faction);
        const entry = state.raidLog.at(-1);
        const world = worldFor(seed);
        const { wet } = wetness(state, world);
        const wetAt = (x, y) => wet[wrapY(world, Math.floor(y)) * world.w + Math.floor(x)];
        expect(entry.tiles.filter((i) => wet[i])).toEqual([]);
        const brood = broodOf(entry.id.slice(0, entry.id.lastIndexOf('/')));
        const last = new Map();
        for (let at = 0; at <= replayMs(state, entry); at += 60) {
          const replay = { entry, start: 0, at, speed: 1 };
          const group = replayAt(state, entry, at);
          const scene = { state, world, now: 0, replay };
          const biting = !entry.holds && group.over >= 0;
          const all = biting ? leavers(scene, group) : livingOf(group).map((n) => ({ n, ...beastAt(scene, group, n) }));
          for (const p of all) {
            if (canFly(brood, p.n, HORDE)) continue;
            seen++;
            if (biting) bites++;
            const where = `${faction} ${seed}, Tier ${p.n}, ${at} ms`;
            if (wetAt(p.x, p.y)) bad.push(`${where}: im Wasser`);
            const before = last.get(p.n);
            if (before?.biting && biting && Math.hypot(p.x - before.x, deltaY(world, before.y, p.y)) > 1.5) bad.push(`${where}: Sprung`);
            last.set(p.n, { ...p, biting });
          }
        }
      }
    }
    expect(bad).toEqual([]);
    expect(seen).toBeGreaterThan(20000);
    expect(bites).toBeGreaterThan(5000);
  }, 60000);
});
