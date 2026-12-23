import { describe, expect, it } from 'vitest';
import { CORE_CAP, DEPOT_CAP } from '../../src/game/balance.js';
import { buildingStatus, capacity, collect, isFull, nominalOutput, resourceFlow, stored } from '../../src/game/economy.js';
import { mainAction } from '../../src/game/mainAction.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kolonie mit fertigen Gebäuden der Stufe 1 auf ebenem Boden. */
function colony(...types) {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  types.forEach((type, i) => {
    state.base.buildings.push({ id: i + 2, type, x: i * 2, y: 0, lvl: 1, buildEnd: null, crew: null });
  });
  state.res = { food: 0, water: 0, crystal: 0, alloy: 0, energy: 0, credits: 0, data: 0 };
  return state;
}

describe('Produktion', () => {
  it('Bohrer, Reaktor und Schmelze erzeugen in einer Stunde die erwarteten Mengen', () => {
    const state = colony('drill', 'reactor', 'smelter');
    state.res.crystal = 100;
    const after = tick(state, HOUR);
    // 100 + 30 Bohrer − 60 Schmelze
    expect(stored(after, 'crystal')).toBeCloseTo(70, 6);
    // 30 Schmelze + 10 Grundversorgung
    expect(after.pending.alloy).toBeCloseTo(40, 6);
    // 90 + 20 − 8 − 40
    expect(after.res.energy).toBeCloseTo(62, 6);
    // Sechs Leute essen 24 und trinken 12, der Kern liefert 20 und 16.
    expect(after.res.food).toBeCloseTo(0, 6);
    expect(after.people.hungry).toBe(true);
    expect(after.res.water).toBeCloseTo(16 - 12, 6);
  });

  it('gibt Bohrern auf der Kristallader die Hälfte mehr', () => {
    const state = colony('drill');
    state.base.tiles[0] = { t: 'crystal' };
    expect(nominalOutput(state.base.buildings[1], state.base).perHour).toBe(45);
  });

  it('lässt ohne genug Energie alle anteilig laufen', () => {
    const state = colony('drill', 'recycler', 'smelter');
    state.res.crystal = 200;
    // Nur 20 je Stunde vom Kern, gebraucht werden 54.
    const after = tick(state, HOUR);
    expect(after.res.energy).toBeCloseTo(0, 6);
    expect(after.res.water).toBeCloseTo(16 - 12 + 60 * (20 / 54), 4);
    expect(buildingStatus(after, after.base.buildings[1])).toBe('energy');
  });

  it('stoppt die Schmelze bei vollem Lager, sie verbraucht dann nichts', () => {
    const state = colony('smelter');
    state.res = { ...state.res, alloy: CORE_CAP[1], crystal: 100, energy: 100 };
    const after = tick(state, HOUR);
    expect(after.res.crystal).toBe(100);
    expect(stored(after, 'alloy')).toBe(CORE_CAP[1]);
    expect(isFull(after, 'alloy')).toBe(true);
    expect(buildingStatus(after, after.base.buildings[1])).toBe('full');
  });

  it('wird nie negativ, überschreitet die Grenze nicht und kürzt keinen Überschuss', () => {
    let state = colony('drill', 'reactor', 'smelter', 'hydro', 'recycler');
    state.res.alloy = 5000;
    for (let i = 1; i <= 100; i++) {
      state = tick(state, i * HOUR);
      for (const id of ['food', 'water', 'crystal', 'energy']) {
        expect(state.res[id]).toBeGreaterThanOrEqual(0);
        expect(stored(state, id)).toBeLessThanOrEqual(capacity(state.base) + 1e-6);
      }
      expect(state.res.alloy).toBe(5000);
      expect(state.pending.alloy).toBe(0);
    }
  });

  it('zählt das Depot zur Lagergrenze', () => {
    expect(capacity(colony('depot').base)).toBe(CORE_CAP[1] + DEPOT_CAP[1]);
  });

  it('nennt Zugänge und Verbrauch je Ressource, passend zur echten Produktion', () => {
    const state = colony('drill', 'drill', 'reactor', 'smelter');
    state.res.crystal = 100;
    const crystal = resourceFlow(state, 'crystal');
    expect(crystal.income).toEqual([{ type: 'drill', perHour: expect.closeTo(60, 6) }]);
    expect(crystal.spending).toEqual([{ type: 'smelter', perHour: expect.closeTo(-60, 6) }]);
    const energy = resourceFlow(state, 'energy');
    expect(energy.income.map((f) => f.type)).toEqual(['core', 'reactor']);
    expect(energy.net).toBeCloseTo(110 - 56, 6);
    expect(tick(state, HOUR).res.energy).toBeCloseTo(energy.net, 6);
  });

  it('sammelt ein und bietet das als Haupt-Aktion an', () => {
    const state = tick(colony(), HOUR);
    expect(mainAction(state)).toMatchObject({ type: 'collect', amounts: [{ id: 'alloy' }] });
    const after = collect(state);
    expect(after.res.alloy).toBeCloseTo(10, 6);
    expect(mainAction(after)).toEqual({ type: 'crew' });
    expect(collect(after)).toBe(after);
  });
});
