import { describe, expect, it } from 'vitest';
import { cancelBuild, findAnchor, startBuild, startUpgrade } from '../../src/game/build.js';
import { finishBuild } from '../../src/game/time.js';
import { BUILDABLE, BUILDINGS } from '../../src/game/buildings.js';
import { createRng } from '../../src/game/rng.js';
import { createState } from '../../src/game/state.js';
import { demoFrame, DEMO_STEPS } from '../../src/render/figures/battle.js';
import {
  buildSites,
  createCrowd,
  figurePosition,
  figureShares,
  MAX_FIGURES,
  stepCrowd,
  STEPS_PER_TILE,
  syncCrowd,
} from '../../src/render/figures/crowd.js';
import { FACTIONS } from '../../src/render/figures/sprites.js';
import { ART, figureCells, FOOT, POSES, ROLES } from '../../src/render/figures/figureArt.js';
import { buildGraph, findPath, nodeXY, workSpots } from '../../src/render/figures/walk.js';

const NOW = 1_000_000;
const HOUR = 3600 * 1000;

/** Baut zufällig, bis (fast) nichts mehr passt. */
function crowded(seed) {
  const rng = createRng(seed);
  let state = createState(seed, NOW);
  for (let i = 0; i < 400; i++) {
    const type = BUILDABLE[rng.int(BUILDABLE.length)];
    const x = rng.int(state.base.w);
    const y = rng.int(state.base.h);
    if (!findAnchor(state.base, type, x, y)) continue;
    state = finishBuild(startBuild(state, type, x, y, NOW), NOW);
  }
  return state;
}

const withStaff = (state, staff) => ({ ...state, people: { ...state.people, staff } });

/** Steht (px, py) in Grafik-Pixeln echt im Inneren eines Gebäudes oder mitten im Wasser? */
function inside(state, { x, y }) {
  const tx = x / STEPS_PER_TILE;
  const ty = y / STEPS_PER_TILE;
  const inBuilding = state.base.buildings.some((b) => {
    const { w, h } = BUILDINGS[b.type];
    return tx > b.x && tx < b.x + w && ty > b.y && ty < b.y + h;
  });
  const wet = (cx, cy) => state.base.tiles[cy * state.base.w + cx]?.t === 'water';
  const around = [
    [Math.ceil(tx) - 1, Math.ceil(ty) - 1],
    [Math.floor(tx), Math.ceil(ty) - 1],
    [Math.ceil(tx) - 1, Math.floor(ty)],
    [Math.floor(tx), Math.floor(ty)],
  ];
  return inBuilding || around.every(([cx, cy]) => wet(cx, cy));
}

function run(crowd, steps, check) {
  for (let i = 0; i < steps; i++) {
    stepCrowd(crowd);
    check?.(crowd);
  }
}

describe('Wege', () => {
  it('erreichen auch dicht bebaut jedes Gebäude', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const state = crowded(seed);
      const graph = buildGraph(state.base);
      for (const building of state.base.buildings) {
        const spots = workSpots(building, graph);
        expect(spots.length, `Seed ${seed}, ${building.type}`).toBeGreaterThan(0);
        expect(new Set(spots).size).toBe(spots.length);
      }
    }
  });

  it('führen nur über freie Kanten', () => {
    const state = crowded(3);
    const graph = buildGraph(state.base);
    const [from] = graph.reachable;
    const to = graph.reachable.at(-1);
    let node = from;
    for (const step of findPath(graph, from, to)) {
      expect(graph.next[node]).toContain(step);
      node = step;
    }
    expect(node).toBe(to);
    // Die Mitte des Kerns (2 × 2) ist zugebaut.
    const core = state.base.buildings.find((b) => b.type === 'core');
    const centre = (core.y + 1) * graph.cols + core.x + 1;
    expect(graph.next[centre]).toEqual([]);
    expect(findPath(graph, from, centre)).toEqual([]);
  });
});

describe('Figuren', () => {
  it('stehen nie in einem Gebäude oder im Wasser und bleiben höchstens 24', () => {
    for (const seed of [1, 7, 23]) {
      const state = startUpgrade(crowded(seed), 1, NOW);
      const crowd = createCrowd(state, seed);
      expect(crowd.figures.length).toBeLessThanOrEqual(MAX_FIGURES);
      run(crowd, 600, () => {
        for (const figure of crowd.figures) expect(inside(state, figurePosition(crowd, figure))).toBe(false);
      });
    }
  });

  it('zeigt so viele Figuren wie Leute und deckelt bei 24, im Test-Modus 100', () => {
    const state = createState(5, NOW);
    expect(createCrowd(state, 5).figures).toHaveLength(6);
    expect(createCrowd(withStaff(state, 11), 5).figures).toHaveLength(11);
    expect(createCrowd(withStaff(state, 60), 5).figures).toHaveLength(MAX_FIGURES);
    expect(createCrowd(state, 5, 100).figures).toHaveLength(100);
  });

  it('Trupp steht beim Öffnen an der Baustelle und bleibt bis zum Ende', () => {
    const state = startBuild(createState(5, NOW), 'hydro', 3, 6, NOW);
    const crowd = createCrowd(state, 5);
    const [site] = buildSites(state);
    const spots = workSpots(site.building, crowd.graph);
    const crew = crowd.figures.filter((f) => f.role === 'crew');
    expect(crew.map((f) => f.node).sort()).toEqual([...spots].sort());
    run(crowd, 600, () => {
      for (const f of crew) expect(f.site).toBe(site.building.id);
    });
    for (const f of crew) expect(f.path.length > 0 || spots.includes(f.node)).toBe(true);
  });

  it('Trupp läuft zur neuen Baustelle und jubelt, wenn sie fertig ist', () => {
    const idle = createState(5, NOW);
    const crowd = createCrowd(idle, 5);
    const state = startBuild(idle, 'habitat', 3, 6, NOW);
    syncCrowd(crowd, state);
    const crew = crowd.figures.filter((f) => f.role === 'crew');
    run(crowd, 40 * STEPS_PER_TILE);
    const spots = workSpots(state.base.buildings.at(-1), crowd.graph);
    expect(crew.some((f) => f.working && spots.includes(f.node))).toBe(true);

    syncCrowd(crowd, finishBuild(state, NOW));
    expect(crew.every((f) => f.cheer > 0 && f.site === null)).toBe(true);
    expect(crowd.flash).not.toBeNull();
    expect(crew.every((f) => f.role === 'resident')).toBe(true);
  });

  it('beim Start eines Auftrags entsteht keine neue Figur, die nächsten Bewohner gehen hin', () => {
    const idle = withStaff(createState(5, NOW), 20);
    const crowd = createCrowd(idle, 5);
    run(crowd, 50);
    const before = crowd.figures.map((f) => f.id).sort();
    syncCrowd(crowd, startBuild(idle, 'habitat', 3, 6, NOW));
    expect(crowd.figures.map((f) => f.id).sort()).toEqual(before);
    // 20 Leute in einem Trupp: vier Figuren an der Baustelle.
    expect(crowd.figures.filter((f) => f.role === 'crew')).toHaveLength(4);
  });

  it('teilt knappe Figuren auf: jede Baustelle mindestens eine, die älteste zuerst mehr', () => {
    const state = createState(5, NOW);
    state.base.buildings[0].lvl = 7;
    const job = (id, start) => ({ id, crew: id, start, march: 10, buildEnd: start + 1e6, kind: 'found', x: 0, y: 0 });
    const works = [job(0, 30), job(1, 10), job(2, 20)];
    const { crews, idle } = figureShares({ ...withStaff(state, 9), works });
    // Drei Leute je Trupp.
    expect([crews.get(1), crews.get(2), crews.get(0), idle]).toEqual([3, 3, 3, 0]);
    const few = figureShares({ ...withStaff(state, 4), works });
    expect([few.crews.get(1), few.crews.get(2), few.crews.get(0), few.idle]).toEqual([2, 1, 1, 0]);
  });

  it('Trupp rennt: auch quer durch die Basis arbeiten nach 8 s alle drei', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const idle = createState(seed, NOW);
      // Die Ecke, die am weitesten weg ist und noch bebaut werden kann.
      const far = idle.base.tiles
        .map((_, i) => ({ x: i % idle.base.w, y: Math.floor(i / idle.base.w) }))
        .filter(({ x, y }) => findAnchor(idle.base, 'habitat', x, y))
        .at(-1);
      const crowd = createCrowd(idle, seed);
      run(crowd, 100);
      syncCrowd(crowd, startBuild(idle, 'habitat', far.x, far.y, NOW));
      const arrived = new Set();
      run(crowd, 80, () => crowd.figures.forEach((f) => f.working && arrived.add(f.id)));
      expect(arrived.size, `Seed ${seed}`).toBe(3);
    }
  });

  it('jubelt nicht nach einem Abbruch', () => {
    const state = startBuild(createState(5, NOW), 'habitat', 3, 6, NOW);
    const crowd = createCrowd(state, 5);
    syncCrowd(crowd, cancelBuild(state, 2));
    expect(crowd.figures.every((f) => f.cheer === 0)).toBe(true);
    expect(crowd.flash).toBeNull();
  });

  it('springen aus zugebauten Ecken heraus', () => {
    const state = crowded(9);
    const bare = createState(9, NOW);
    const crowd = createCrowd(bare, 9, 100);
    run(crowd, 137);
    syncCrowd(crowd, state);
    run(crowd, 200, () => {
      for (const figure of crowd.figures) expect(inside(state, figurePosition(crowd, figure))).toBe(false);
    });
  });

  it('bewegen sich bei gleichem Seed gleich und ändern den Spielstand nicht', () => {
    const state = startUpgrade(crowded(4), 1, NOW);
    const before = JSON.stringify(state);
    const a = createCrowd(state, 4);
    const b = createCrowd(state, 4);
    run(a, 300);
    run(b, 300);
    const positions = (crowd) => crowd.figures.map((f) => figurePosition(crowd, f));
    expect(positions(a)).toEqual(positions(b));
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('Muster', () => {
  it('jede Figur ist gezeichnet, steht auf dem Boden und stößt an keinen Rand', () => {
    for (const faction of Object.keys(FACTIONS)) {
      for (const role of ROLES) {
        for (const pose of POSES) {
          const cells = figureCells(faction, role, pose);
          const used = cells.map((c, i) => c && [i % ART, Math.floor(i / ART)]).filter(Boolean);
          const where = `${faction} ${role} ${pose}`;
          expect(used.length, where).toBeGreaterThan(80);
          expect(Math.max(...used.map(([, y]) => y)), where).toBeLessThanOrEqual(FOOT);
          expect(Math.min(...used.map(([, y]) => y)), where).toBeGreaterThan(0);
          expect(used.every(([x]) => x > 0 && x < ART - 1), where).toBe(true);
        }
      }
    }
  });

  it('jede Fraktion sieht anders aus, auch in Umrissen', () => {
    const shapes = Object.keys(FACTIONS).map((f) => figureCells(f, 'resident', 'stand').map((c) => (c ? 1 : 0)).join(''));
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});

describe('Kampf-Vorführung', () => {
  it('beginnt mit beiden Seiten, endet ohne Kreaturen und hat höchstens 12 Figuren', () => {
    const start = demoFrame(0, 192);
    expect(start.guards.length + start.beasts.length).toBe(12);
    const end = demoFrame(DEMO_STEPS - 1, 192);
    expect(start.guards.every((g) => g.target === null)).toBe(true);
    expect(end.beasts).toHaveLength(0);
    expect(end.guards.length).toBeGreaterThan(0);
  });
});

describe('Trupp draußen', () => {
  const work = { id: 9, crew: 0, start: 1000, march: 10, buildEnd: 60000 };
  const crew = (crowd) => crowd.figures.filter((f) => f.role === 'crew' && f.crew === 0);
  const hidden = (crowd) => crowd.figures.filter((f) => f.hidden);

  it('läuft zum Rand, verschwindet und kommt nach dem Heimweg dort wieder herein', () => {
    const home = { ...createState(1), works: [] };
    const crowd = createCrowd(home, 1);
    const all = crowd.figures.length;
    const away = { ...home, works: [work] };
    syncCrowd(crowd, away, { now: 1000, exits: { 9: { x: 0, y: 0 } } });
    expect(crew(crowd).map((f) => f.leaving)).toEqual([7000, 7000, 7000]);
    expect(crowd.figures).toHaveLength(all);
    stepCrowd(crowd, 2000);
    expect(crowd.figures).toHaveLength(all);
    stepCrowd(crowd, 7000);
    // Zu Hause fehlen genau die drei, die jetzt draußen zu sehen sind.
    expect(crowd.figures).toHaveLength(all - 3);
    expect(figureShares(away).crews.get(0)).toBe(3);
    syncCrowd(crowd, home, { now: 60000 });
    expect(hidden(crowd)).toHaveLength(3);
    stepCrowd(crowd, 71000);
    expect(hidden(crowd)).toHaveLength(0);
    expect(crowd.figures).toHaveLength(all);
  });

  it('ist nach einem Abbruch sofort wieder da', () => {
    const home = { ...createState(1), works: [] };
    const crowd = createCrowd(home, 1);
    syncCrowd(crowd, { ...home, works: [work] }, { now: 1000, exits: { 9: { x: 0, y: 0 } } });
    const all = crowd.figures.length;
    stepCrowd(crowd, 5000);
    syncCrowd(crowd, home, { now: 5000 });
    expect(crowd.figures).toHaveLength(all);
    expect(crowd.figures.every((f) => f.leaving === null && !f.hidden)).toBe(true);
  });

  it('stürzt nicht ab, wenn der Auftrag beginnt, während jemand mitten auf einer Kante am Ausgang steht', () => {
    const home = { ...createState(1), works: [] };
    for (let seed = 1; seed <= 40; seed++) {
      const crowd = createCrowd(home, seed);
      for (let i = 0; i < 3 + (seed % 5); i++) stepCrowd(crowd, 900);
      const figure = crowd.figures.find((f) => f.off > 0) ?? crowd.figures[0];
      const exits = { 9: nodeXY(crowd.graph, figure.node) };
      syncCrowd(crowd, { ...home, works: [work] }, { now: 1000, exits });
      syncCrowd(crowd, home, { now: 2000 });
      for (let i = 0; i < 20; i++) stepCrowd(crowd, 2000);
      expect(crowd.figures.every((f) => crowd.graph.open[f.node])).toBe(true);
    }
  });
});
