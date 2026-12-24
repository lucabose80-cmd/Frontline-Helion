import { describe, expect, it } from 'vitest';
import { ARRIVAL_MIN_BASE, FOOD_HEAD } from '../../src/game/balance.js';
import { enqueue, startBuild, startUpgrade } from '../../src/game/build.js';
import { BUILD_SECONDS } from '../../src/game/buildings.js';
import { resourceFlow } from '../../src/game/economy.js';
import { foodUse, housing, sizeFactor, teamMs, teamSize, teamTime, waterUse } from '../../src/game/people.js';
import { parseSave } from '../../src/game/save.js';
import { createState, SAVE_VERSION } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';

const HOUR = 3600000;
const ARRIVAL = ARRIVAL_MIN_BASE * 60000;

/** Ebene Kolonie mit fertigen Gebäuden [Typ, x, y, Stufe]. */
function colony(core, ...list) {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = core;
  for (const [type, x, y, lvl = 1] of list) {
    state.base.buildings.push({ id: state.base.nextId++, type, x, y, lvl, buildEnd: null, crew: null });
  }
  Object.assign(state.res, { alloy: 1e5, food: 1000, water: 1000 });
  return state;
}
const staffed = (state, staff, more) => ({ ...state, people: { ...state.people, staff, ...more } });
const byId = (state, id) => state.base.buildings.find((b) => b.id === id);

describe('Wohnplätze', () => {
  it('kommen vom Kern, den Wohntürmen und der Arkologie (vier Türme)', () => {
    expect(housing(colony(1).base)).toBe(6);
    expect(housing(colony(4, ['habitat', 0, 0, 2], ['habitat', 1, 0, 1]).base)).toBe(12 + 3 + 2);
    expect(housing(colony(4, ['arcology', 0, 0, 3]).base)).toBe(12 + 4 * 4);
  });

  it('zählen im Ausbau die alte Stufe und im Neubau nichts', () => {
    const state = colony(4, ['habitat', 0, 0, 2]);
    expect(housing(startUpgrade(state, 2, 0).base)).toBe(housing(state.base));
    expect(housing(startBuild(state, 'habitat', 3, 0, 0).base)).toBe(housing(state.base));
  });
});

describe('Bauzeit', () => {
  it('folgt der Truppgröße, an und zwischen den Stützstellen', () => {
    expect([1, 2, 6, 10, 16, 24, 40, 99].map(sizeFactor)).toEqual([2, 2, 1.6, 1.3, 1, 0.8, 0.55, 0.55]);
    expect(sizeFactor(4)).toBeCloseTo(1.8, 9);
    expect(sizeFactor(20)).toBeCloseTo(0.9, 9);
  });

  it('teilt die Leute auf die Trupps auf, mindestens zwei je Trupp', () => {
    expect(teamSize(staffed(colony(3), 15))).toBe(15);
    expect(teamSize(staffed(colony(4), 15))).toBe(7);
    expect(teamSize(staffed(colony(7), 3))).toBe(2);
  });

  it('ist bei Hunger anderthalbmal so lang, höchstens das 2,5-fache', () => {
    expect(teamTime(staffed(colony(3), 16, { hungry: true }))).toBe(1.5);
    expect(teamTime(staffed(colony(3), 2, { hungry: true }))).toBe(2.5);
  });

  it('steht beim Start fest: Wer später einzieht, verkürzt nichts', () => {
    const state = startUpgrade(staffed(colony(4), 12), 1, 0);
    const later = tick(state, 3 * ARRIVAL / 2);
    expect(byId(later, 1).buildEnd).toBe(byId(state, 1).buildEnd);
    expect(byId(state, 1).buildMs).toBe(teamMs(state, BUILD_SECONDS[4]));
  });

  it('nimmt aus der Warteschlange die Truppgröße beim Nachrücken', () => {
    // Bis zum Nachrücken zieht noch jemand ein.
    let state = staffed(colony(3, ['fabricator', 0, 0, 1], ['habitat', 4, 0, 2]), 11, { arrivalMs: ARRIVAL - 20000 });
    state = enqueue(startUpgrade(state, 2, 0), 3);
    const after = tick(state, byId(state, 2).buildEnd);
    expect(after.people.staff).toBe(12);
    expect(byId(after, 3).buildMs).toBe(teamMs(after, BUILD_SECONDS[2]));
    expect(byId(after, 3).buildMs).toBeLessThan(teamMs(state, BUILD_SECONDS[2]));
  });
});

describe('Zuzug, Essen und Trinken', () => {
  it('bringt alle 10 Minuten jemanden, bis alle Plätze belegt sind', () => {
    const state = staffed(colony(3), 8); // 10 Plätze
    expect(tick(state, ARRIVAL - 10000).people.staff).toBe(8);
    expect(tick(state, ARRIVAL).people.staff).toBe(9);
    expect(tick(state, HOUR).people).toMatchObject({ staff: 10, arrivalMs: 0 });
  });

  it('verbraucht je Kopf Nahrung und Wasser, in der Arkologie ein Viertel weniger Nahrung', () => {
    expect(foodUse(staffed(colony(3), 10))).toBe(10 * FOOD_HEAD);
    const state = staffed(colony(3, ['arcology', 0, 0, 1]), 10); // 8 wohnen in der Arkologie
    expect(foodUse(state)).toBe((2 + 8 * 0.75) * FOOD_HEAD);
    expect(resourceFlow(state, 'food').spending).toEqual([{ type: 'people', perHour: expect.closeTo(-foodUse(state), 6) }]);
    expect(resourceFlow(state, 'water').spending).toEqual([{ type: 'people', perHour: expect.closeTo(-waterUse(state), 6) }]);
  });

  it('Hunger und Durst stoppen den Zuzug, aber niemand geht', () => {
    for (const empty of ['food', 'water']) {
      const state = staffed(colony(3), 9);
      state.res[empty] = 0;
      // Der Kern allein reicht für neun Leute nicht.
      const after = tick(state, 5 * HOUR);
      expect(after.people, empty).toMatchObject({ staff: 9, hungry: true });
    }
  });

  it('8 Stunden offline sind gleich 8 Stunden in Sekunden, mit Zuzug, Hunger und Warteschlange', () => {
    let state = staffed(colony(4, ['fabricator', 0, 0, 10], ['habitat', 4, 0, 3], ['habitat', 5, 0, 3], ['recycler', 6, 0], ['habitat', 7, 0, 3]), 14);
    // Reicht erst, geht unterwegs aus.
    state.res.food = 150;
    state = startUpgrade(startUpgrade(state, 1, 0), 3, 0);
    state = [4, 6].reduce((s, id) => enqueue(s, id), state);
    const offline = tick(state, 8 * HOUR);
    expect(offline.people.hungry).toBe(true);
    expect(offline.people.staff).toBeGreaterThan(14);
    expect(offline.queue).toEqual([]);
    let online = state;
    for (let s = 1; s <= 8 * 3600; s++) online = tick(online, s * 1000);
    expect(online).toEqual(offline);
  });
});

describe('Übernahme aus 0.6.9', () => {
  it('füllt die Wohnplätze, meldet sich und behält das Ende laufender Aufträge', () => {
    const old = colony(5, ['habitat', 0, 0, 3]);
    delete old.people;
    old.v = 8;
    old.base.buildings[1] = { ...old.base.buildings[1], buildEnd: 400000, crew: 0 };
    const loaded = parseSave(JSON.stringify(old));
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.people).toEqual({ staff: 18, arrivalMs: 0, hungry: false });
    expect(loaded.notice).toEqual({ people: true, raids: true, faction: true, home: true, probes: true });
    expect(byId(loaded, 2)).toMatchObject({ buildEnd: 400000, buildMs: BUILD_SECONDS[3] * 1000 });
    const done = byId(tick(loaded, 400000), 2);
    expect(done).toMatchObject({ lvl: 4, buildEnd: null });
    expect(done.buildMs).toBeUndefined();
  });

  it('verwirft einen Stand ohne gültige Leute', () => {
    expect(parseSave(JSON.stringify({ ...createState(1, 0), people: null }))).toBeNull();
  });
});
