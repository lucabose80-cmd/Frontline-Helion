import { describe, expect, it } from 'vitest';
import { BURST_BONUS, CHARGE_CAP, COOLING, GLOW_MS, SHIFT_TIME, SIPHON, SURGE, TAPPED_USE } from '../../src/game/balance.js';
import {
  buildCost,
  cancelBuild,
  countOf,
  enqueue,
  startBuild,
  startUpgrade,
} from '../../src/game/build.js';
import { BUILDINGS, RECIPES } from '../../src/game/buildings.js';
import { crewSlots } from '../../src/game/crews.js';
import { canIgnite, capacity, coilCapacity, cooling, ignite, isBursting, nominalUse, resourceFlow, startBurst } from '../../src/game/economy.js';
import { mergeBlocker, mergeBuildings, mergeHints, mergeOptions, splitBuilding } from '../../src/game/merge.js';
import { arrivalIn, foodUse, teamTime } from '../../src/game/people.js';
import { mergeText } from '../../src/components/factionText.js';
import { FACTION_IDS, rulesOf } from '../../src/game/factions.js';
import { homeFighters, homeShare } from '../../src/game/homeguard.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';
import { finishBuild, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Ebene Kolonie mit fertigen Gebäuden [Typ, x, y, Stufe]. */
function colony(core, ...list) {
  const state = createState(1, 0);
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = core;
  for (const [type, x, y, lvl = 1] of list) {
    if (type === 'pump') state.base.tiles[y * state.base.w + x] = { t: 'water' };
    state.base.buildings.push({ id: state.base.nextId++, type, x, y, lvl, buildEnd: null, crew: null });
  }
  state.res.alloy = 2000;
  // 16 Leute je Trupp bauen in der normalen Zeit.
  Object.assign(state.res, { food: 1e6, water: 1e6 });
  state.people.staff = 16 * crewSlots(state);
  return state;
}

const towers = (lvl = 1) => [
  ['habitat', 0, 0, lvl],
  ['habitat', 1, 0, lvl],
  ['habitat', 0, 1, lvl],
  ['habitat', 1, 1, lvl],
];
const start = (state) => {
  const [option] = mergeOptions(state).filter((o) => o.ready);
  return mergeBuildings(state, option.type, option.ids, state.lastTick);
};
/** Verschmelzen und den Bautrupp sofort fertig werden lassen. */
const merge = (state) => finishBuild(start(state), state.lastTick);
const merged = (state) => state.base.buildings.find((b) => b.parts);
const shape = (state) => state.base.buildings.map((b) => `${b.type} ${b.x},${b.y} ${b.lvl}`).sort();

describe('Rezepte finden', () => {
  it.each([
    ['arcology', towers()],
    ['megasmelter', [['smelter', 0, 0], ['smelter', 2, 0]]],
    ['plasmaplant', [['reactor', 0, 0], ['coil', 2, 0]]],
    ['plasmaplant', [['coil', 0, 0], ['reactor', 1, 0]]],
  ])('%s: verschmilzt und trennt wieder an dieselben Plätze', (type, parts) => {
    const state = colony(4, ...parts);
    const one = merge(state);
    expect(merged(one)).toMatchObject({ type, x: 0, y: 0, lvl: 1 });
    expect(one.base.buildings).toHaveLength(2);
    expect(one.res).toEqual(state.res);
    expect(shape(splitBuilding(one, merged(one).id))).toEqual(shape(state));
  });

  it('braucht das volle Rechteck, die Lage quer und die nötige Kernstufe', () => {
    expect(mergeOptions(colony(3, ...towers().slice(1)))).toEqual([]);
    expect(mergeOptions(colony(3, ['smelter', 0, 0], ['smelter', 0, 2]))).toEqual([]);
    expect(mergeOptions(colony(3, ['smelter', 0, 0], ['smelter', 2, 1]))).toEqual([]);
    expect(mergeOptions(colony(2, ...towers()))).toEqual([]);
  });

  it('lehnt falsche Stufe, Baustelle und Warteschlange ab', () => {
    const uneven = colony(3, ...towers().slice(1), ['habitat', 0, 0, 2]);
    expect(mergeOptions(uneven)[0]).toMatchObject({ ready: false, reason: 'level', lvl: 2 });
    expect(mergeBuildings(uneven, 'arcology', mergeOptions(uneven)[0].ids, 0)).toBe(uneven);

    const building = startUpgrade(colony(3, ...towers()), 2, 0);
    expect(mergeOptions(building)[0]).toMatchObject({ ready: false, reason: 'busy' });
    expect(mergeHints(building)).toEqual([]);

    let queued = colony(3, ...towers(), ['fabricator', 4, 0]);
    queued = enqueue(startUpgrade(queued, 6, 0), 2);
    expect(queued.queue).toEqual([2]);
    expect(mergeOptions(queued)[0].reason).toBe('busy');
  });

  it('zeigt Rahmen ohne Überschneidung', () => {
    const state = colony(3, ...towers(), ['habitat', 2, 0], ['habitat', 2, 1]);
    expect(mergeOptions(state)).toHaveLength(2);
    expect(mergeHints(state)).toHaveLength(1);
  });
});

describe('Bauzeit', () => {
  it('braucht einen freien Bautrupp und halb so lang wie der letzte Ausbau', () => {
    const state = colony(4, ...towers(3));
    const busy = start(state);
    expect(merged(busy)).toMatchObject({ merging: true, lvl: 3, crew: 0, buildEnd: 120000 });
    expect(mergeHints(busy)).toEqual([]);
    expect(splitBuilding(busy, merged(busy).id)).toBe(busy);
    const done = tick(busy, 120000);
    expect(merged(done)).toMatchObject({ lvl: 3, buildEnd: null, crew: null });
    expect(merged(done).merging).toBeUndefined();

    const full = startUpgrade(colony(3, ...towers(), ['habitat', 6, 0]), 6, 0);
    const [option] = mergeOptions(full);
    expect(mergeBlocker(full, option)).toBe('crew');
    expect(mergeBuildings(full, option.type, option.ids, 0)).toBe(full);
  });

  it('Abbrechen stellt die Teile ohne Legierung wieder hin', () => {
    const state = colony(3, ...towers(2));
    const busy = start(state);
    const back = cancelBuild(busy, merged(busy).id, 0);
    expect(shape(back)).toEqual(shape(state));
    expect(back.res).toEqual(state.res);
  });

  it('gibt Serienbetrieb und zweite Ladung erst, wenn es fertig ist', () => {
    const smelting = { ...start(colony(4, ['smelter', 0, 0, 4], ['smelter', 2, 0, 4])), faction: 'kael' };
    expect(merged(tick(smelting, 60000)).streakMs).toBeUndefined();
    expect(merged(tick(smelting, 300000)).streakMs).toBeLessThanOrEqual(10000);
    const plant = { ...start(colony(4, ['reactor', 0, 0, 4], ['coil', 2, 0, 4])), faction: 'kael' };
    expect(coilCapacity(plant, merged(plant))).toBe(CHARGE_CAP[4]);
    expect(coilCapacity(plant, merged(tick(plant, 300000)))).toBe(2 * CHARGE_CAP[4]);
  });
});

describe('Verschmolzene Gebäude', () => {
  it('erzeugen und verbrauchen wie ihre Teile und zählen für die Höchstzahl mit', () => {
    const state = colony(4, ['smelter', 0, 0, 3], ['smelter', 2, 0, 3], ['pump', 4, 1, 1]);
    const one = merge(state);
    // Die Pumpe berührt die rechte Schmelze, kühlt danach die ganze Großschmelze.
    expect(cooling(one.base, merged(one))).toBe(COOLING[1]);
    expect(countOf(one.base, 'smelter')).toBe(2);
    const sum = (s) => resourceFlow(s, 'crystal').net;
    expect(sum(one)).toBeCloseTo(sum(state));
    const towersMerged = merge(colony(3, ...towers()));
    expect(countOf(towersMerged.base, 'habitat')).toBe(4);
    expect(startBuild(towersMerged, 'habitat', 5, 5, 0)).toBe(towersMerged);
    expect(capacity(one.base)).toBe(capacity(state.base));
  });

  it('kosten beim Ausbau so viel wie alle Teile, ohne Gewinn beim Abbrechen und Trennen', () => {
    expect(buildCost('arcology', 2)).toBe(4 * buildCost('habitat', 2));
    expect(buildCost('plasmaplant', 0)).toBe(buildCost('reactor', 0) + buildCost('coil', 0));
    const one = merge(colony(3, ...towers()));
    const busy = startUpgrade(one, merged(one).id, 0);
    expect(splitBuilding(busy, merged(busy).id)).toBe(busy);
    const back = cancelBuild(busy, merged(busy).id, 0);
    expect(splitBuilding(back, merged(back).id).res.alloy).toBe(one.res.alloy);
  });

  it('Serienbetrieb: je Stunde 5 % bis 10 %, Stocken und Trennen setzen zurück', () => {
    let state = { ...merge(colony(4, ['smelter', 0, 0], ['smelter', 2, 0], ['reactor', 0, 3, 4])), faction: 'kael' };
    state.res.crystal = 400;
    state.res.alloy = 0;
    const run = tick(state, 3 * HOUR);
    expect(merged(run).streakMs).toBeLessThanOrEqual(2 * HOUR);
    const early = tick(state, HOUR / 2);
    expect(merged(early).streakMs).toBe(HOUR / 2);
    // Ohne Kristall beginnt sie von vorn.
    const dry = tick({ ...early, res: { ...early.res, crystal: 0 }, pending: { ...early.pending, crystal: 0 } }, HOUR);
    expect(merged(dry).streakMs).toBe(0);
    expect(splitBuilding(early, merged(early).id).base.buildings.some((b) => 'streakMs' in b)).toBe(false);
  });

  it('Plasmakraftwerk: zwei Ladungen, Zünden nimmt eine, Trennen kappt auf eine', () => {
    let state = { ...merge(colony(4, ['reactor', 0, 0], ['coil', 2, 0])), faction: 'kael' };
    state.res.energy = capacity(state.base);
    state = tick(state, 8 * HOUR);
    expect(state.charge).toBe(2 * CHARGE_CAP[1]);
    expect(splitBuilding(state, merged(state).id).charge).toBe(CHARGE_CAP[1]);
    expect(ignite(state).charge).toBe(CHARGE_CAP[1]);
  });

  it('rechnet online wie offline und lädt nach dem Speichern', () => {
    const state = start(colony(4, ['smelter', 0, 0], ['smelter', 2, 0], ['drill', 6, 0, 3], ['reactor', 0, 3, 4]));
    let online = state;
    for (let now = 1000; now <= 3 * HOUR; now += 1000) online = tick(online, now);
    expect(tick(state, 3 * HOUR)).toEqual(online);
    expect(parseSave(serialize(online))).toEqual(online);
  });

  it('jedes Rezept ist so groß wie seine Teile', () => {
    for (const type of RECIPES) {
      const area = (t) => BUILDINGS[t].w * BUILDINGS[t].h;
      expect(Object.entries(BUILDINGS[type].of).reduce((s, [part, n]) => s + n * area(part), 0)).toBe(area(type));
    }
  });
});

describe('Eigene Wirkung je Fraktion', () => {
  const as = (faction, state) => ({ ...state, faction });
  /** Großschmelze mit reichlich Kristall und Energie. */
  const melting = (faction, crystal = 1e5, energy = 1e5) => {
    const state = as(faction, merge(colony(4, ['smelter', 0, 0], ['smelter', 2, 0])));
    return { ...state, res: { ...state.res, alloy: 0, crystal, energy }, pending: { ...state.pending, alloy: 0 } };
  };
  const alloy = (state) => state.res.alloy + (state.pending.alloy ?? 0);

  it('keine zwei Fraktionen haben dieselbe Wirkung', () => {
    const effects = FACTION_IDS.flatMap((faction) => Object.values(rulesOf({ faction }).merge));
    expect(new Set(effects).size).toBe(FACTION_IDS.length * RECIPES.length);
    const texts = FACTION_IDS.flatMap((faction) => RECIPES.map((type) => mergeText({ faction }, type)[0]));
    expect(new Set(texts).size).toBe(effects.length);
  });

  it('Angezapfter Strom: Vantas Großschmelze braucht halb so viel Energie und leistet dasselbe', () => {
    const energy = (f) => resourceFlow(melting(f), 'energy').spending.find((e) => e.type === 'megasmelter').perHour;
    expect(energy('vanta')).toBeCloseTo(energy('ferron') * TAPPED_USE);
    expect(alloy(tick(melting('vanta'), HOUR / 2))).toBeCloseTo(alloy(tick(melting('ferron'), HOUR / 2)));
    const listed = (f) => nominalUse(melting(f), merged(melting(f))).find((e) => e.id === 'energy').perHour;
    expect(listed('vanta')).toBe(listed('ferron') * TAPPED_USE);
  });

  it('Überspannung: Während der Zündung kämpft Auroras Basis stärker, bei anderen nicht', () => {
    const power = (faction, lit) => {
      const state = as(faction, merge(colony(4, ['reactor', 0, 0, 4], ['coil', 2, 0, 4], ['guard', 6, 0, 2])));
      return homeShare({ ...state, boostUntil: lit ? state.simTime + HOUR : 0 }, homeFighters(state).find((f) => f.building.type === 'guard'));
    };
    expect(power('aurora', true)).toBeCloseTo(power('aurora', false) * SURGE);
    expect(power('kael', true)).toBe(power('kael', false));
  });

  it('Arkologie: sparen, schneller bauen, schneller einziehen oder mitkämpfen', () => {
    const state = merge(colony(4, ...towers()));
    const alone = splitBuilding(state, merged(state).id);
    const saves = FACTION_IDS.filter((f) => foodUse(as(f, state)) < foodUse(as(f, alone)));
    expect(saves).toEqual(['aurora']);
    // Ferron baut dafür schneller.
    expect(teamTime(as('ferron', state)) / teamTime(as('aurora', state))).toBeCloseTo(SHIFT_TIME);
    expect(teamTime(as('ferron', alone))).toBe(teamTime(as('aurora', alone)));
    const few = { ...state, people: { ...state.people, staff: 4 } };
    expect(arrivalIn(as('vanta', few))).toBe(arrivalIn(as('aurora', few)) / 2);
    const people = (s) => tick(s, HOUR).people.staff;
    expect(people(as('vanta', few))).toBeGreaterThan(people(as('aurora', few)));
    expect(FACTION_IDS.filter((f) => homeFighters(as(f, state)).some((d) => d.building.type === 'arcology'))).toEqual(['kael']);
  });

  it('Stoßbetrieb: auf Tipp zwei Stunden mehr, alle zwölf, auch über eine lange Abwesenheit', () => {
    const state = melting('aurora');
    const id = merged(state).id;
    const lit = startBurst(state, id);
    expect(startBurst(lit, id)).toBe(lit);
    const own = (s) => alloy(tick(s, HOUR / 2)) - alloy(tick({ ...s, base: { ...s.base, buildings: [s.base.buildings[0]] } }, HOUR / 2));
    expect(own(lit) / own(state)).toBeCloseTo(1 + BURST_BONUS, 5);
    expect(isBursting(merged(tick(lit, 2 * HOUR - 10000)))).toBe(true);
    expect(isBursting(merged(tick(lit, 2 * HOUR)))).toBe(false);
    const later = tick(lit, 11 * HOUR);
    expect(startBurst(later, id)).toBe(later);
    const ready = tick(lit, 13 * HOUR);
    expect(startBurst(ready, id)).not.toBe(ready);
    expect(startBurst(melting('kael'), id).base.buildings.some((b) => b.burstMs)).toBe(false);
  });

  it('Nachglühen: sammelt Glut und läuft damit ohne Kristall voll weiter', () => {
    const run = tick(melting('ferron'), 2 * HOUR);
    expect(merged(run).glowMs).toBeGreaterThan(0);
    const dry = { ...run, res: { ...run.res, crystal: 0, alloy: 0 }, pending: { ...run.pending, crystal: 0, alloy: 0 } };
    const hot = { ...dry, base: { ...dry.base, buildings: dry.base.buildings.map((b) => (b.parts ? { ...b, glowMs: GLOW_MS } : b)) } };
    const cold = { ...dry, base: { ...dry.base, buildings: dry.base.buildings.map((b) => (b.parts ? { ...b, glowMs: 0 } : b)) } };
    expect(alloy(tick(hot, 3 * HOUR))).toBeGreaterThan(alloy(tick(cold, 3 * HOUR)) + 30);
    expect(merged(tick(hot, 7 * HOUR)).glowMs).toBeLessThan(HOUR);
  });

  it('Plasmakraftwerk: zwei Ladungen, Selbstzünder oder Kristall aus dem Überschuss', () => {
    const plant = (faction) => {
      const state = as(faction, merge(colony(4, ['reactor', 0, 0, 4], ['coil', 2, 0, 4])));
      return { ...state, res: { ...state.res, energy: capacity(state.base), crystal: 0 }, pending: { ...state.pending, crystal: 0 }, charge: CHARGE_CAP[4] };
    };
    expect(FACTION_IDS.map((f) => coilCapacity(plant(f), merged(plant(f))) / CHARGE_CAP[4])).toEqual([1, 1, 1, 2]);
    const auto = tick(plant('ferron'), 10000);
    expect(auto.boostUntil).toBeGreaterThan(10000);
    expect(tick(plant('vanta'), 10000).boostUntil).toBe(0);
    expect(canIgnite(tick(plant('vanta'), 10000))).toBe(true);
    const crystal = (f) => tick(plant(f), HOUR).res.crystal + tick(plant(f), HOUR).pending.crystal;
    expect(crystal('vanta') - crystal('kael')).toBeGreaterThan(100 * SIPHON);
    expect(resourceFlow(plant('vanta'), 'crystal').income.some((e) => e.type === 'plasmaplant')).toBe(true);
  });
});
