import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RAID_SECONDS_PER_TILE } from '../../src/game/balance.js';
import { startBuild } from '../../src/game/build.js';
import { crewSlots } from '../../src/game/crews.js';
import { FACTION_IDS, rulesOf } from '../../src/game/factions.js';
import { strikes } from '../../src/game/guns.js';
import { lodesOf } from '../../src/game/lodes.js';
import { foundBlocker, startFounding } from '../../src/game/outposts.js';
import { raidEvery, bestTowerSpot, defenders, raidOutlook, raidPlan, raidStrength, towerHits } from '../../src/game/raiders.js';
import { roadCost, roadTiles } from '../../src/game/roads.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { marchSeconds, startRoad, startStation } from '../../src/game/stations.js';
import { linesUse } from '../../src/game/supply.js';
import { finishBuild, tick } from '../../src/game/time.js';
import { startTower, towerCost, towerLimit, towerSupply } from '../../src/game/towers.js';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

/** Station mit Straße, auf Wunsch dazu ein Turm am besten Platz. */
function colony(faction, { seed = 1, tower = false } = {}) {
  let state = { ...createState(seed, 0), faction };
  const world = worldFor(seed);
  state.base.buildings[0].lvl = 5;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 500, energy: 4000, food: 1e6, water: 1e6 });
  state.people.staff = 16 * crewSlots(state);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((l, m) => distance(world, home, l) - distance(world, home, m));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  return tower ? finishBuild(startTower(state, bestTowerSpot(state), 0), 0) : state;
}

/** Dazu ein Außenposten mit Straße, einem Geschützturm und, wo es sie gibt, einer Wachstube. */
function withPost(faction) {
  let state = colony(faction);
  const world = worldFor(1);
  search: for (let y = 0; y < world.h; y++) {
    for (let x = 0; x + 8 <= world.w; x++) {
      if (foundBlocker(state, x, y)) continue;
      state = finishBuild(startFounding(state, x, y, 0), 0);
      break search;
    }
  }
  const [post] = state.outposts;
  state = finishBuild(startRoad(state, post.id, [], 0), 0);
  for (const type of ['turret', 'guard']) {
    for (let i = 0; i < 64; i++) {
      const next = startBuild(state, type, i % 8, Math.floor(i / 8), 0, post.id);
      if (next === state) continue;
      state = finishBuild(next, 0);
      break;
    }
  }
  return state;
}

/** Alle Überfälle zurückgestellt, nur der n-te kommt zur Zeit at an. */
function raidAt(state, n, at) {
  const plan = raidPlan(state);
  const walk = (plan[n].tiles.length - 1) * RAID_SECONDS_PER_TILE * 1000;
  return { ...state, raidPeace: -1e12, raids: Object.fromEntries(plan.map((r, i) => [r.nest, i === n ? at - walk : 1e12])) };
}


const near = (text) => [...text].map((c) => c === '#');
const total = (kind, text, lvl = 1) => strikes(kind, lvl, near(text)).reduce((a, b) => a + b, 0);

describe('Türme und Wachen je Art', () => {
  it('Strahl heizt auf und fängt nach einer Lücke von vorn an', () => {
    const hits = strikes('beam', 1, near('##############.##'));
    expect(hits[0]).toBeCloseTo(6.25);
    expect(hits[1]).toBeGreaterThan(hits[0]);
    expect(Math.max(...hits)).toBeCloseTo(18.75);
    expect(hits[14]).toBe(0);
    expect(hits[15]).toBeCloseTo(hits[0]);
  });

  it('Drohnen jagen sechs Kacheln nach', () => {
    expect(strikes('swarm', 1, near('.##........'))).toEqual([0, 2, 2, 2, 2, 2, 2, 2, 2, 0, 0]);
  });

  it('Hinterhalt schlägt einmal zu, egal wie lang der Weg ist', () => {
    expect(total('ambush', '..#..')).toBe(25);
    expect(total('ambush', '##########')).toBe(25);
    expect(total('ambush', '###....###')).toBe(25);
    expect(total('ambush', '.....')).toBe(0);
  });

  it('Vantas Türme schlagen am Ende des Stücks noch einmal zu, wenn es drei Kacheln lang ist', () => {
    expect(strikes('backstab', 1, near('.#####..##'))).toEqual([0, 0, 0, 25, 0, 8, 0, 0, 0, 0]);
    expect(total('backstab', '##')).toBe(25);
    expect(total('backstab', '###')).toBe(33);
    expect(total('backstab', '...')).toBe(0);
  });

  it('Nester greifen Vanta seltener an als die anderen', () => {
    for (const faction of FACTION_IDS) {
      const every = ['s1', 'home/s1'].map((nest) => raidEvery({ faction }, { nest }) / HOUR);
      expect(every).toEqual(faction === 'vanta' ? [8, 16] : [6, 12]);
    }
  });

  it('Granaten treffen sofort und dann jede dritte Kachel', () => {
    expect(strikes('shell', 1, near('.#######'))).toEqual([0, 15, 0, 0, 15, 0, 0, 15]);
  });

  it('der Ausfall trifft vier Kacheln voll und danach schwächer, Schildträger kämpfen durchgehend gleich', () => {
    expect(strikes('charge', 1, near('.######.'))).toEqual([0, 10, 10, 10, 10, 2.5, 2.5, 0]);
    expect(total('charge', '##########')).toBe(55);
    expect(total('shield', '##########')).toBe(50);
    expect(total('shield', '#####')).toBe(25);
  });

  it('jede Stufe trifft härter', () => {
    for (const kind of ['beam', 'swarm', 'ambush', 'backstab', 'shell', 'charge', 'shield', 'drones']) {
      expect(total(kind, '######', 2)).toBeGreaterThan(total(kind, '######', 1));
    }
  });
});

describe.each(FACTION_IDS)('Regeln draußen: %s', (faction) => {
  it('die Vorhersage stimmt mit dem Ergebnis und die Summe je Kachel mit der Abwehr überein', () => {
    const state = withPost(faction);
    raidPlan(state).forEach((raid, n) => {
      const start = raidAt(state, n, HOUR);
      const outlook = raidOutlook(start, raid);
      expect(outlook.power).toBe(Math.floor(outlook.damage.at(-1) + 1e-9));
      const done = tick(start, HOUR + MINUTE);
      const [entry] = done.raidLog;
      expect(entry).toMatchObject({ holds: outlook.holds, power: outlook.power, faction });
      expect(entry.fights).toHaveLength(entry.guns.length);
      expect(entry.kinds).toHaveLength(entry.guns.length);
    });
  });

  it('rechnet am Stück wie in vielen Schritten und übersteht Speichern', () => {
    const start = raidAt(withPost(faction), 0, 30 * MINUTE);
    let online = start;
    for (let t = 1; t <= 60; t++) online = tick(online, t * MINUTE);
    const offline = tick(start, HOUR);
    for (const part of ['res', 'supply', 'wear', 'raidLog', 'towersDark']) expect(online[part]).toEqual(offline[part]);
    expect(parseSave(serialize(offline))).toEqual(offline);
  });

  it('die Vorschau zeigt nur Kacheln, auf denen ein Turm trifft', () => {
    const state = colony(faction);
    const hits = towerHits(state, bestTowerSpot(state));
    expect(hits.length).toBeGreaterThan(0);
    expect(Math.max(...hits.map((h) => h.power))).toBe(1);
  });
});

describe('Unterschiede', () => {
  const each = (read) => Object.fromEntries(FACTION_IDS.map((id) => [id, read(colony(id))]));

  it('Höchstzahl, Preis und Straßenkosten sind überall anders', () => {
    expect(each(towerLimit)).toEqual({ aurora: 1, ferron: 3, vanta: 2, kael: 3 });
    expect(new Set(Object.values(each((s) => towerCost(s).alloy))).size).toBe(4);
    expect(new Set(Object.values(each((s) => roadCost(s, roadTiles(worldFor(1), s.roads))))).size).toBe(4);
  });

  it('die Straße nimmt Überfällen Stärke, bei Vanta greifen weniger Nester an', () => {
    expect(each(raidStrength)).toEqual({ aurora: 47, ferron: 52, vanta: 52, kael: 42 });
    let fewer = 0;
    for (let seed = 1; seed <= 12; seed++) fewer += raidPlan(colony('kael', { seed })).length - raidPlan(colony('vanta', { seed })).length;
    expect(fewer).toBeGreaterThan(0);
  });

  it('Ferron baut Straßen ohne Bautrupp', () => {
    const crew = (state) => startRoad({ ...state, roads: {} }, state.stations[0].id, [], 0).works[0].crew;
    expect(each(crew)).toEqual({ aurora: 0, ferron: null, vanta: 0, kael: 0 });
  });

  it('auf Auroras Straßen sind die eigenen Leute schneller draußen', () => {
    const march = (faction, seed) => {
      const state = colony(faction, { seed });
      const [{ x, y }] = state.stations;
      return [marchSeconds(state, x, y), marchSeconds({ ...state, roads: {} }, x, y)];
    };
    let faster = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const [road, field] = march('aurora', seed);
      expect(road).toBeLessThanOrEqual(field);
      if (road < field) faster++;
      const [same, plain] = march('kael', seed);
      expect(same).toBe(plain);
    }
    expect(faster).toBeGreaterThan(3);
  });

  it('Auroras Türme brauchen Energie und schießen ohne sie schwach', () => {
    const state = colony('aurora', { tower: true });
    expect(linesUse(state)).toBe(4);
    const [tower] = state.roadTowers;
    expect(towerSupply(state, tower)).toBe(100);
    expect(towerSupply({ ...state, towersDark: true }, tower)).toBe(25);
    const { base } = state;
    const empty = tick({ ...state, base: { ...base, buildings: base.buildings.slice(0, 1) }, res: { ...state.res, energy: 0 } }, MINUTE);
    expect(empty.towersDark).toBe(empty.res.energy === 0);
    expect(linesUse(colony('kael', { tower: true }))).toBe(0);
  });

  it('Kaels Schildträger schützen die Türme, Ferron kommt ohne Wachstube aus', () => {
    const kael = withPost('kael');
    const wears = raidPlan(kael).flatMap((raid) => raidOutlook(kael, raid).shooters.flat()).filter((d) => d.kind === 'turret');
    expect(wears.every((d) => d.wear[0] === d.wear[1])).toBe(true);
    const ferron = withPost('ferron');
    expect(ferron.outposts[0].buildings.map((b) => b.type).sort()).toEqual(['command', 'turret']);
    // Drohnen am Leitstand und am Kern der Hauptbasis.
    expect(defenders(ferron).map((d) => d.fight).sort()).toEqual(['drones', 'drones', 'swarm']);
  });
});

describe('Spielstand und Regeln im Code', () => {
  it('übernimmt Stand 13 als Aurora und sagt es an', () => {
    const { faction, towersDark, ...old } = colony('aurora', { tower: true });
    const loaded = parseSave(serialize({ ...old, v: 13 }));
    expect(loaded).toMatchObject({ faction: 'aurora', towersDark: false, roadTowers: old.roadTowers, roads: old.roads });
    expect(loaded.notice).toMatchObject({ faction: true });
    expect(parseSave(serialize({ ...colony('aurora'), faction: 'unbekannt' }))).toBeNull();
  });

  it('außer in factions.js und names.js fragt keine Regel nach dem Namen einer Fraktion', () => {
    for (const file of readdirSync('src/game')) {
      if (file === 'factions.js' || file === 'names.js') continue;
      const code = readFileSync(`src/game/${file}`, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
      expect(code.match(new RegExp(`['"\`](${FACTION_IDS.join('|')})['"\`]`)), file).toBeNull();
    }
    expect(FACTION_IDS.every((faction) => rulesOf({ faction }))).toBe(true);
  });
});
