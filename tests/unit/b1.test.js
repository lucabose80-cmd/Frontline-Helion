import { SAVE_VERSION } from '../../src/game/state.js';
import { describe, expect, it } from 'vitest';
import { BOOST_MIN, CHARGE_CAP, COOLING } from '../../src/game/balance.js';
import {
  buildBlocker,
  buildCost,
  cancelBuild,
  countLimit,
  dequeue,
  enqueue,
  moveBuilding,
  queueBlocker,
  startUpgrade,
  upgradeBlocker,
} from '../../src/game/build.js';
import { BUILD_SECONDS } from '../../src/game/buildings.js';
import { crewSlots } from '../../src/game/crews.js';
import { teamMs } from '../../src/game/people.js';
import { canIgnite, ignite, nominalOutput, stored } from '../../src/game/economy.js';
import { mainAction } from '../../src/game/mainAction.js';
import { parseSave } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';
import { shiftTime, tick } from '../../src/game/time.js';
import { buildGraph, workSpots } from '../../src/render/figures/walk.js';

const HOUR = 3600000;

/** Ebene Kolonie mit fertigen Gebäuden [Typ, x, y, Stufe] und viel Legierung. */
function colony(core, ...list) {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = core;
  for (const [type, x, y, lvl = 1] of list) {
    if (type === 'pump') state.base.tiles[y * state.base.w + x] = { t: 'water' };
    state.base.buildings.push({ id: state.base.nextId++, type, x, y, lvl, buildEnd: null, crew: null });
  }
  state.res.alloy = 100000;
  // 16 Leute je Trupp bauen in der normalen Zeit.
  Object.assign(state.res, { food: 1e6, water: 1e6 });
  state.people.staff = 16 * crewSlots(state);
  return state;
}

const byId = (state, id) => state.base.buildings.find((b) => b.id === id);

/** Kern 3, Fabrikator Stufe 10 (drei Plätze), drei Wohntürme; Turm 3 (id 3) wird ausgebaut. */
function queued() {
  let state = colony(4, ['fabricator', 0, 0, 10], ['habitat', 3, 0], ['habitat', 4, 0], ['habitat', 5, 0], ['habitat', 6, 0], ['habitat', 7, 0], ['habitat', 8, 0]);
  state.res.alloy = 10000;
  state = startUpgrade(state, 3, 0);
  state = startUpgrade(state, 4, 0);
  return [5, 6, 7].reduce((s, id) => enqueue(s, id), state);
}

describe('Freischaltung und Höchstzahlen', () => {
  it('sperrt Pumpe, Fabrikator und Spule bis zur nötigen Kernstufe', () => {
    const state = colony(1);
    state.base.tiles[0] = { t: 'water' };
    expect(buildBlocker(state, 'pump', 0, 0)).toBe('locked');
    expect(buildBlocker(colony(2), 'fabricator', 0, 0)).toBe('locked');
    expect(buildBlocker(colony(3), 'coil', 0, 0)).toBe('locked');
    expect(buildBlocker(colony(3), 'fabricator', 0, 0)).toBeNull();
    expect(buildBlocker(colony(4), 'coil', 0, 0)).toBeNull();
    expect([2, 5, 6].map((lvl) => countLimit('pump', colony(lvl).base))).toEqual([1, 1, 2]);
    expect(countLimit('coil', colony(10).base)).toBe(1);
  });
});

describe('Warteschlange', () => {
  it('bezahlt beim Einreihen und gibt beim Herausnehmen alles zurück', () => {
    const state = queued();
    expect(state.queue).toEqual([5, 6, 7]);
    expect(state.res.alloy).toBe(10000 - 5 * buildCost('habitat', 1));
    expect(upgradeBlocker(state, byId(state, 5))).toBe('queued');
    expect(queueBlocker(state, byId(state, 5))).toBe('queued');
    expect(queueBlocker(state, byId(state, 3))).toBe('building');
    expect(queueBlocker(state, byId(state, 8))).toBe('full');
    const out = dequeue(state, 6);
    expect(out.queue).toEqual([5, 7]);
    expect(out.res.alloy).toBe(state.res.alloy + buildCost('habitat', 1));
  });

  it('nennt, warum nicht eingereiht werden kann', () => {
    const none = startUpgrade(colony(4, ['habitat', 0, 0], ['habitat', 1, 0]), 2, 0);
    const busy = startUpgrade(none, 3, 0);
    expect(queueBlocker(busy, byId(busy, 1))).toBe('none');
    const free = colony(4, ['fabricator', 0, 0]);
    expect(queueBlocker(free, byId(free, 1))).toBe('free');
  });

  it('startet nach 20 h Abwesenheit nacheinander, jeweils zum Ende des Vorgängers', () => {
    const step = BUILD_SECONDS[1] * 1000;
    let state = colony(3, ['fabricator', 0, 0, 10], ['habitat', 3, 0], ['habitat', 4, 0], ['habitat', 5, 0], ['habitat', 6, 0]);
    state = startUpgrade(state, 3, 0);
    state = [4, 5, 6].reduce((s, id) => enqueue(s, id), state);
    const half = tick(state, step * 1.5);
    expect(byId(half, 4).buildEnd).toBe(2 * step);
    const later = tick(state, 20 * HOUR);
    expect([3, 4, 5, 6].map((id) => byId(later, id).lvl)).toEqual([2, 2, 2, 2]);
    expect(later.queue).toEqual([]);
  });

  it('füllt bei einem Kernausbau auf 4 beide Trupps', () => {
    let state = colony(3, ['fabricator', 0, 0, 10], ['habitat', 3, 0], ['habitat', 4, 0]);
    state = startUpgrade(state, 1, 0);
    state = enqueue(enqueue(state, 3), 4);
    const end = BUILD_SECONDS[3] * 1000;
    const after = tick(state, end);
    expect([byId(after, 3), byId(after, 4)].map((b) => [b.buildEnd, b.crew])).toEqual([
      // Ab jetzt teilen sich die Leute auf zwei Trupps auf.
      [end + teamMs(after, BUILD_SECONDS[1]), 0],
      [end + teamMs(after, BUILD_SECONDS[1]), 1],
    ]);
    expect(teamMs(after, BUILD_SECONDS[1])).toBeGreaterThan(BUILD_SECONDS[1] * 1000);
    expect(state.queue).toEqual([3, 4]);
  });

  it('lässt beim Abbrechen den nächsten sofort nachrücken, ohne Legierung zu verlieren', () => {
    const state = queued();
    const after = cancelBuild(state, 3, 5000);
    expect(after.queue).toEqual([6, 7]);
    expect(byId(after, 5).buildEnd).toBe(5000 + BUILD_SECONDS[1] * 1000);
    expect(after.res.alloy).toBe(state.res.alloy + buildCost('habitat', 1));
    for (const id of after.queue) expect(byId(after, id).buildEnd).toBeNull();
  });
});

describe('Kühlpumpe', () => {
  const output = (state) => nominalOutput(byId(state, 2), state.base).perHour;

  it('gibt berührenden Schmelzen mehr Legierung bei gleichem Verbrauch, auch schräg', () => {
    const plain = colony(6, ['smelter', 2, 2], ['reactor', 6, 6]);
    const cooled = colony(6, ['smelter', 2, 2], ['reactor', 6, 6], ['pump', 4, 4]);
    plain.res.crystal = cooled.res.crystal = 300;
    plain.res.alloy = cooled.res.alloy = 0;
    expect(output(cooled)).toBeCloseTo(output(plain) * (1 + COOLING[1]), 9);
    const [a, b] = [tick(plain, HOUR), tick(cooled, HOUR)];
    expect(b.res.crystal).toBeCloseTo(a.res.crystal, 6);
    expect(stored(b, 'alloy') - stored(a, 'alloy')).toBeCloseTo(30 * COOLING[1], 6);
  });

  it('zählt nur die stärkste Pumpe und wirkt nach dem Versetzen nicht mehr', () => {
    const state = colony(6, ['smelter', 2, 2], ['pump', 1, 1, 5], ['pump', 4, 4, 2]);
    expect(output(state)).toBeCloseTo(30 * (1 + COOLING[5]), 9);
    state.base.tiles[10 * 12 + 10] = { t: 'water' };
    expect(output(moveBuilding(state, 3, 10, 10))).toBeCloseTo(30 * (1 + COOLING[2]), 9);
  });

  it('bleibt für Figuren erreichbar oder wird ohne Fehler ausgelassen', () => {
    const state = colony(2, ['pump', 3, 3]);
    expect(workSpots(byId(state, 2), buildGraph(state.base)).length).toBeGreaterThan(0);
    for (let y = 2; y <= 4; y++) for (let x = 2; x <= 4; x++) state.base.tiles[y * 12 + x] = { t: 'water' };
    expect(workSpots(byId(state, 2), buildGraph(state.base))).toEqual([]);
  });
});

describe('Überladungsspule', () => {
  const full = () => {
    const state = colony(4, ['coil', 0, 0], ['drill', 2, 0], ['reactor', 4, 0]);
    state.res = { ...state.res, energy: 2200 };
    state.charge = CHARGE_CAP[1];
    return state;
  };

  it('lädt nur mit Energie, die nicht mehr ins Lager passt', () => {
    const state = colony(4, ['coil', 0, 0]);
    expect(tick(state, HOUR).charge).toBe(0);
    state.res.energy = 2200;
    const after = tick(state, HOUR);
    expect(after.charge).toBeCloseTo(20, 6);
    expect(after.res.energy).toBeCloseTo(2200, 6);
  });

  it('zündet nur voll und verdreifacht dann für die Dauer die Produktion', () => {
    const empty = colony(4, ['coil', 0, 0]);
    expect(ignite(empty)).toBe(empty);
    const state = ignite(full());
    expect(state.charge).toBe(0);
    expect(canIgnite(state)).toBe(false);
    const during = tick(state, BOOST_MIN[1] * 60000);
    expect(during.pending.crystal).toBeCloseTo((30 * 3 * BOOST_MIN[1]) / 60, 6);
    const after = tick(during, BOOST_MIN[1] * 60000 + HOUR);
    expect(after.pending.crystal - during.pending.crystal).toBeCloseTo(30, 6);
  });

  it('bietet das Zünden vor kleinen, aber nach großen Beträgen im Ausgang an', () => {
    const state = full();
    state.pending.crystal = 10;
    expect(mainAction(state)).toEqual({ type: 'ignite' });
    state.pending.crystal = 500;
    expect(mainAction(state).type).toBe('collect');
  });

  it('kürzt die Zündung bei zurückgestellter Uhr höchstens auf die volle Dauer', () => {
    const state = ignite(tick(full(), 10 * HOUR));
    expect(tick(state, HOUR).boostUntil).toBe(HOUR + BOOST_MIN[1] * 60000);
    expect(shiftTime(state, HOUR, 10 * HOUR).boostUntil).toBeLessThan(10 * HOUR);
  });
});

it('rechnet mit Reihe, zwei Trupps und Zündung online wie offline', () => {
  let online = queued();
  online.base.buildings.push(
    { id: 20, type: 'coil', x: 0, y: 8, lvl: 3, buildEnd: null, crew: null },
    { id: 21, type: 'smelter', x: 2, y: 8, lvl: 3, buildEnd: null, crew: null },
    { id: 22, type: 'reactor', x: 5, y: 10, lvl: 3, buildEnd: null, crew: null },
  );
  online.charge = CHARGE_CAP[3];
  online.res.crystal = 50;
  online = ignite(online);
  const offline = tick(online, 3 * HOUR);
  for (let s = 1; s <= 3 * 3600; s++) online = tick(online, s * 1000);
  expect(online).toEqual(offline);
});

it('übernimmt einen Stand aus 0.4.x mit laufendem Bau', () => {
  const { queue, charge, boostUntil, ...old } = startUpgrade(colony(3, ['habitat', 0, 0]), 2, 0);
  const loaded = parseSave(JSON.stringify({ ...old, v: 2 }));
  expect(loaded).toMatchObject({ v: SAVE_VERSION, queue: [], charge: 0, boostUntil: 0 });
  expect(byId(tick(loaded, HOUR), 2).lvl).toBe(2);
});
