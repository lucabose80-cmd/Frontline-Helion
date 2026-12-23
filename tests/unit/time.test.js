import { describe, expect, it } from 'vitest';
import { startBuild } from '../../src/game/build.js';
import { createState } from '../../src/game/state.js';
import { BUILD_SECONDS } from '../../src/game/buildings.js';
import { teamMs } from '../../src/game/people.js';
import { shiftTime, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kern 7 mit drei Aufträgen, zwei davon mit demselben Ende. */
function busy() {
  let state = createState(3, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = 7;
  ['reactor', 'smelter', 'recycler', 'hydro'].forEach((type, i) => {
    state.base.buildings.push({ id: i + 2, type, x: i * 2, y: 0, lvl: 5, buildEnd: null, crew: null });
  });
  state.base.nextId = 6;
  state.res.alloy = 10000;
  for (const x of [0, 1]) state = startBuild(state, 'habitat', x, 4, 0);
  return startBuild(state, 'hydro', 0, 8, 0).base.buildings.length === 8
    ? startBuild(state, 'hydro', 0, 8, 0)
    : startBuild(state, 'depot', 0, 9, 5000);
}

describe('Zeit', () => {
  it('liefert online in 1-s-Schritten exakt dasselbe wie offline in einem Sprung', () => {
    let online = busy();
    expect(online.base.buildings.filter((b) => b.buildEnd !== null)).toHaveLength(3);
    const offline = tick(online, 8 * HOUR);
    for (let s = 1; s <= 8 * 3600; s++) online = tick(online, s * 1000);
    expect(online).toEqual(offline);
  });

  it('bringt nach 20 Stunden so viel wie nach 8, ein Bau nach 10 h ist trotzdem fertig', () => {
    const state = createState(1, 0);
    state.base.buildings.push({ id: 2, type: 'habitat', x: 0, y: 0, lvl: 1, buildEnd: 10 * HOUR, crew: 0 });
    const long = tick(state, 20 * HOUR);
    const eight = tick(state, 8 * HOUR);
    expect(long.res).toEqual(eight.res);
    expect(long.pending).toEqual(eight.pending);
    expect(long.base.buildings[1]).toMatchObject({ lvl: 2, buildEnd: null });
    expect(long.lastTick).toBe(20 * HOUR);
  });

  it('gibt bei zurückgestellter Uhr keinen Ertrag und läuft weiter', () => {
    const state = startBuild(createState(1, 100 * HOUR), 'habitat', 3, 6, 100 * HOUR);
    const back = tick(state, HOUR);
    expect(back.res).toEqual(state.res);
    expect(back.base.buildings[1].buildEnd).toBe(HOUR + teamMs(state, BUILD_SECONDS[0]));
    // Der verlängerte Bau wird nicht auf die alte Zeit gekürzt.
    expect(teamMs(state, BUILD_SECONDS[0])).toBe(48000);
    expect(tick(back, HOUR + 48000).base.buildings[1].lvl).toBe(1);
  });

  it('verändert den übergebenen Stand nicht', () => {
    const state = busy();
    const copy = structuredClone(state);
    tick(state, 8 * HOUR);
    shiftTime(state, HOUR, 0);
    expect(state).toEqual(copy);
  });
});
