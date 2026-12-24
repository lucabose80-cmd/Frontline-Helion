import { describe, expect, it } from 'vitest';
import { SHOOT_RANGE } from '../../src/game/balance.js';
import { FACTION_IDS, PROBES, rulesOf } from '../../src/game/factions.js';
import { dronesAt, stepMs } from '../../src/game/flight.js';
import { patrolAt, patrolOf, patrolSpot, neutralSectors } from '../../src/game/patrols.js';
import {
  dangerFields,
  freeProbes,
  haltProbe,
  leapProbe,
  homeCentre,
  probeAt,
  probeBlocker,
  probeFate,
  probeHits,
  recallProbe,
  redirectProbe,
  routeDanger,
  startProbe,
} from '../../src/game/probes.js';
import { createWorld, deltaY, SOLO_SEGMENTS } from '../../src/game/ring.js';
import { planRoute, pathLength } from '../../src/game/route.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { aiHomes, inSight, isKnown, lastSeen, revealRect, worldFor } from '../../src/game/sight.js';
import { SAVE_VERSION, createState } from '../../src/game/state.js';
import { shiftTime, tick } from '../../src/game/time.js';
import saved from './fixtures/save-0.6.3.json';

const HOUR = 3600000;
const STAY = PROBES.light.stay;

// immortal: ohne Beschuss, damit Flug und Sicht allein geprüft werden.
function colony(seed = 1, energy = 400, immortal = true) {
  const state = { ...createState(seed, 0), immortal };
  state.res.energy = energy;
  return { state, world: worldFor(seed), home: homeCentre(state, worldFor(seed)) };
}
/** Nach links oder rechts, wo Platz ist, um dx und dy von der Basis weg. */
const beside = (home, dx, dy) => ({ x: home.x < 32 ? home.x + dx : home.x - dx, y: home.y + dy });

/** Eine Stellung und die Stelle daneben, an der eine Sonde unter Beschuss steht. */
function atPosition(seed = 1) {
  const { state, world, home } = colony(seed, 100000, false);
  const site = world.sites.find((s) => s.kind === 'position');
  return { state: { ...state, base: { ...state.base, buildings: [{ ...state.base.buildings[0], lvl: 10 }] } }, world, home, site };
}

describe('Sonde fliegt ihren Weg', () => {
  it('kostet Start und Kacheln und deckt hinter sich auf', () => {
    const { state, world, home } = colony();
    const target = beside(home, 0, 30);
    const flying = startProbe(state, world, [target], 0);
    expect(flying.res.energy).toBe(400 - 50 - 2 * 30);
    expect(isKnown(flying, world, target.x, target.y)).toBe(false);
    const half = tick(flying, 30000);
    expect(isKnown(half, world, home.x, home.y + 20)).toBe(true);
    expect(isKnown(half, world, target.x, target.y)).toBe(false);
    const there = tick(flying, 60000);
    expect(isKnown(there, world, target.x, target.y)).toBe(true);
    expect(inSight(there, world, target.x, target.y, 60000)).toBe(true);
  });

  it('nennt jeden Ablehnungsgrund', () => {
    const { state, world, home } = colony();
    const near = [beside(home, 4, 4)];
    expect(probeBlocker(state, world, [], 0)).toBe('points');
    expect(probeBlocker(state, world, Array(9).fill(near[0]), 0)).toBe('points');
    expect(probeBlocker(state, world, [beside(home, 0, 100)], 0)).toBe('range');
    expect(probeBlocker(colony(1, 10).state, world, near, 0)).toBe('cost');
    const flying = startProbe(state, world, near, 0);
    expect(probeBlocker(flying, world, near, 0)).toBe('none');
    expect(startProbe(flying, world, near, 0)).toBe(flying);
    expect(probeBlocker({ ...state, probeReady: [5000] }, world, near, 0)).toBe('rebuild');
  });

  it('gibt beim Zurückrufen und Umlenken die nicht geflogenen Kacheln zurück', () => {
    const { state, world, home } = colony();
    const flying = tick(startProbe(state, world, [beside(home, 0, 30)], 0), 20000);
    // 10 von 30 Kacheln geflogen.
    const back = recallProbe(flying, world, 1, 20000);
    expect(back.res.energy).toBeCloseTo(flying.res.energy + 40, 5);
    expect(tick(back, 60000).probes).toEqual([]);
    const turned = redirectProbe(flying, world, 1, [beside(home, 0, 10)], 20000);
    expect(turned.res.energy).toBeCloseTo(flying.res.energy + 40, 5);
    const halted = haltProbe(flying, world, 1, 20000);
    expect(probeAt(halted.probes[0], HOUR)).toEqual(probeAt(flying.probes[0], 20000));
  });

  it('bleibt stehen und kehrt nach ihrer Zeit heim', () => {
    const { state, world, home } = colony();
    const flying = startProbe(state, world, [beside(home, 0, 30)], 0);
    expect(tick(flying, STAY - 1000).probes[0].returning).toBe(false);
    expect(tick(flying, STAY + 30000).probes[0].returning).toBe(true);
    expect(tick(flying, STAY + 90000).probes).toEqual([]);
  });

  it('nimmt den kurzen Weg über y = 0 und bleibt an beiden Rändern in der Welt', () => {
    const { world } = colony();
    const route = planRoute(world, [{ x: 2, y: 5 }, { x: -9, y: world.h - 5 }, { x: 99, y: world.h - 5 }]);
    expect(route[1]).toEqual({ x: 0.25, y: -5 });
    expect(route[2]).toEqual({ x: 63.75, y: -5 });
    expect(pathLength(planRoute(world, [{ x: 2, y: 2 }, { x: 2, y: 80 }], 30))).toBe(30);
  });
});

describe('Abschuss', () => {
  it('genau 6 Kacheln unter Beschuss reichen, 5 nicht', () => {
    const { state, world, site } = atPosition();
    const probe = { id: 1, kind: 'light', side: { x: 0, y: 0 }, start: 0, hits: [0], done: 0, tiles: 0, returning: true };
    // Neben der Stellung hin und zurück, alles in Schussweite: up Kacheln hin, down wieder zurück.
    const at = (dy) => ({ x: site.x + 1, y: site.y + 1 + dy });
    const under = (up, down, hits = 0) => ({ ...probe, hits: [hits], points: [at(0), at(up), at(up - down)] });
    const five = probeFate(state, world, under(3, 2));
    expect([five.how, five.hitSteps[0].length]).toEqual(['home', 5]);
    expect(probeFate(state, world, under(3, 3)).how).toBe('shot');
    expect(probeFate(state, world, under(3, 2, 1)).how).toBe('shot');
  });

  it('markiert die Stelle 24 h und braucht 10 min Ersatz', () => {
    const { state, world, site } = atPosition();
    const flying = startProbe(state, world, [{ x: site.x + 1, y: site.y + 1 }], 0);
    expect(flying).not.toBe(state);
    const gone = tick(flying, 20 * 60000);
    expect(gone.probes).toEqual([]);
    expect(gone.probeLosses).toHaveLength(1);
    const { at } = gone.probeLosses[0];
    expect(tick(flying, at).probeReady).toEqual([at + 600000]);
    expect(freeProbes(tick(flying, at), at)).toBe(2);
    expect(freeProbes(gone, 20 * 60000)).toBe(3);
    expect(tick(gone, at + 24 * HOUR).probeLosses).toEqual([]);
  });

  it('behält Treffer beim Umlenken mitten im Flug', () => {
    const { state, world, site } = atPosition();
    const flying = startProbe(state, world, [{ x: site.x + 1, y: site.y + 1 }], 0);
    const fate = probeFate(flying, world, flying.probes[0]);
    const time = fate.hitSteps[0][1] * 2000;
    expect(probeHits(flying, world, flying.probes[0], time)).toEqual([2]);
    const turned = redirectProbe(tick(flying, time), world, 1, [homeCentre(flying, world)], time);
    expect(turned.probes[0].hits).toEqual([2]);
  });

  it('rechnet online wie offline, auch mit Abschuss und mit dem Ende der Zeit', () => {
    for (const [seed, faction] of [[1, 'aurora'], [2, 'aurora'], [3, 'aurora'], [1, 'ferron'], [2, 'ferron'], [1, 'vanta']]) {
      const { state: own, world, home, site } = atPosition(seed);
      const state = { ...own, faction };
      for (const target of [{ x: site.x + 1, y: site.y + 1 }, beside(home, 8, 25)]) {
        const flying = startProbe(state, world, [target], 0);
        let online = flying;
        for (let s = 1; s <= 300; s++) online = tick(online, s * 1000);
        for (const at of [STAY - 1000, STAY + 10000, 9 * HOUR]) online = tick(online, at);
        const offline = tick(flying, 9 * HOUR);
        for (const key of ['known', 'seen', 'probes', 'probeLosses', 'probeReady']) expect(online[key]).toEqual(offline[key]);
      }
    }
  });

  it('zählt bekannte Schussfelder am Weg', () => {
    const { state, world, site, home } = atPosition();
    const way = planRoute(world, [home, { x: site.x + 1, y: site.y + 1 }]);
    expect(dangerFields(state, world, 0).some((f) => f.by === 'position')).toBe(false);
    const known = { ...state, known: revealRect(state.known, world, { x: site.x, y: site.y, w: 2, h: 2 }) };
    const fields = dangerFields(known, world, 0).filter((f) => f.x === site.x + 1 && f.y === site.y + 1);
    expect(routeDanger(world, way, fields, 'light')).toBe(1);
  });

  it('hat Patrouillen, die auf zwei Läufen gleich sind und in ihrer Gegend bleiben', () => {
    const { world } = colony();
    const again = createWorld(1, SOLO_SEGMENTS);
    for (const sector of neutralSectors(world)) {
      const patrol = patrolOf(world, sector);
      expect(patrol.length).toBeGreaterThan(10);
      expect(patrolOf(again, sector)).toEqual(patrol);
      expect(patrolAt(patrol, 123456789)).toEqual(patrolAt(patrolOf(again, sector), 123456789));
    }
  });

  it('laufen um eigene Außenposten herum, ohne zu springen', () => {
    const { state, world } = colony();
    for (const sector of neutralSectors(world)) {
      const patrol = patrolOf(world, sector);
      const middle = patrolAt(patrol, patrol.length * 0.4 * 45000);
      const post = { id: 9, x: Math.floor(middle.x) - 4, y: Math.floor(middle.y) - 4, w: 8, h: 8, buildings: [] };
      const built = { ...state, outposts: [post] };
      const spots = Array.from({ length: 600 }, (_, n) => patrolSpot(built, world, patrol, (patrol.length * 45000 * n) / 600));
      for (const p of spots) expect(Math.max(Math.abs(p.x - post.x - 4), Math.abs(deltaY(world, post.y + 4, p.y)))).toBeGreaterThan(6);
      spots.forEach((p, n) => {
        const next = spots[(n + 1) % 600];
        expect(Math.hypot(next.x - p.x, deltaY(world, p.y, next.y))).toBeLessThan(2.5);
      });
    }
  });
});

describe('Zuletzt gesehen und Spielstand', () => {
  it('merkt sich, wann eine KI-Basis zuletzt in Sicht war', () => {
    const { state, world } = colony(1, 100000);
    const strong = { ...state, base: { ...state.base, buildings: [{ ...state.base.buildings[0], lvl: 10 }] } };
    const i = aiHomes(state.seed)[0];
    const plot = world.homes[i];
    const flying = startProbe(strong, world, [{ x: plot.x + 16, y: plot.y + 20 }], 0);
    expect(flying).not.toBe(strong);
    expect(lastSeen(flying, i)).toBeNull();
    const there = tick(flying, 20 * 60000);
    expect(lastSeen(there, i)).toBeGreaterThan(0);
    // Nach dem Rückruf bleibt der Zeitpunkt stehen.
    const gone = tick(recallProbe(there, world, 1, 20 * 60000), HOUR);
    const later = tick(gone, 2 * HOUR);
    expect(lastSeen(later, i)).toBe(lastSeen(gone, i));
    expect(lastSeen(later, i)).toBeLessThan(30 * 60000);
  });

  it('verschiebt Sonden und Gesehenes beim Vorspulen', () => {
    const { state, world, home } = colony();
    const flying = startProbe(state, world, [beside(home, 0, 30)], 1000);
    const later = shiftTime(flying, HOUR, 1000);
    expect(later.probes[0].start).toBe(1000 - HOUR);
    expect(isKnown(later, world, home.x, home.y + 30)).toBe(true);
    const back = tick({ ...flying, lastTick: HOUR, simTime: HOUR }, 0);
    expect(back.probes[0].start).toBe(1000 - HOUR);
  });

  it('wird mitten im Flug gespeichert und bleibt klein, auch mit ganzer Karte', () => {
    const { state, world, home } = colony();
    const flying = tick(startProbe(state, world, [beside(home, 0, 30)], 0), 30000);
    expect(parseSave(serialize(flying))).toEqual(flying);
    const all = { ...flying, known: revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h }) };
    expect(serialize(all).length).toBeLessThan(40000);
    expect(isKnown(parseSave(serialize(all)), world, 63, 599)).toBe(true);
    expect(isKnown(all, world, 64, 0)).toBe(false);
  });

  it('übernimmt einen Stand aus 0.6.3 mit laufender Sektorsonde', () => {
    const loaded = parseSave(JSON.stringify(saved));
    const world = worldFor(saved.seed);
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.explored).toBeUndefined();
    expect(loaded.probe).toBeUndefined();
    expect(loaded.res.energy).toBeCloseTo(saved.res.energy + 160, 5);
    expect(loaded.notice).toEqual({ refund: 0, energy: 160, people: true, raids: true, faction: true, home: true, probes: true });
    for (const id of saved.explored) {
      const [segment, index] = id.split(':').map(Number);
      expect(isKnown(loaded, world, (index % 2) * 32, segment * 120 + Math.floor(index / 2) * 40)).toBe(true);
    }
  });
});

describe('Jede Fraktion hat eigene Sonden', () => {
  const as = (faction, setup) => ({ ...setup, state: { ...setup.state, faction } });

  it('kosten, fliegen und sehen verschieden', () => {
    const seen = new Set();
    for (const faction of FACTION_IDS) {
      const { state, world, home } = as(faction, colony());
      const flying = startProbe(state, world, [beside(home, 0, 8)], 0);
      const [probe] = flying.probes;
      expect(probe.kind).toBe(rulesOf(state).probe);
      seen.add(JSON.stringify([stepMs(probe), PROBES[probe.kind].sight, PROBES[probe.kind].stay, probe.hits.length]));
    }
    expect(seen.size).toBe(4);
  });

  it('das Schattenauge kommt näher heran, die Lichtsonde wird früher getroffen, genau ab der Grenze', () => {
    const { state, world, site } = atPosition();
    const at = (d) => ({ x: site.x + 1, y: site.y + 1 + d });
    const r = SHOOT_RANGE.position;
    for (const [kind, reach] of [['scout', r], ['light', r + 1], ['shadow', r / 2]]) {
      const stands = (d) => ({ id: 1, kind, side: { x: 0, y: 0 }, points: [at(d), at(d)], start: 0, hits: [0], done: 0, tiles: 0, returning: false });
      expect(probeFate(state, world, stands(reach)).how, kind).toBe('shot');
      expect(probeFate(state, world, stands(reach + 0.25)).downs.some((d) => d.by === 'position'), kind).toBe(false);
    }
  });

  it('das Paar hält Abstand, verliert eine Drohne und fliegt mit der anderen weiter', () => {
    const { state, world, site } = as('ferron', atPosition());
    // Die eine Drohne streift die Stellung, die andere kommt knapp vorbei.
    const x = site.x + 1 + (site.x < 32 ? 5 : -5);
    const probe = { id: 1, kind: 'pair', side: { x: 1, y: 0 }, start: 0, hits: [0, 0], done: 0, tiles: 40, returning: true, leapt: null, points: [{ x, y: site.y - 19 }, { x, y: site.y + 21 }] };
    const [a, b] = dronesAt(probe, 20);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(8, 5);
    const flying = { ...state, probes: [probe] };
    const fate = probeFate(flying, world, probe);
    expect(fate.how).toBe('home');
    expect(fate.downs).toHaveLength(1);
    const time = fate.downs[0].step * 3000;
    const after = tick(flying, time);
    expect(after.probeLosses).toHaveLength(1);
    expect(after.probes[0].hits[fate.downs[0].drone]).toBe(3);
    // Erst zu Hause wird die fehlende Drohne ersetzt, und nur eine.
    expect(after.probeReady).toEqual([]);
    const home = tick(after, fate.until);
    expect(home.probes).toEqual([]);
    expect(home.probeReady).toEqual([fate.until + PROBES.pair.rebuild]);
    expect(home.probeLosses).toHaveLength(1);
    expect(tick(flying, fate.until)).toMatchObject({ probeReady: home.probeReady, probeLosses: home.probeLosses, known: home.known });
  });

  it('die Abwurfsonde fällt nur auf gesehenes Land, sieht weit und kommt nicht zurück', () => {
    const { state, world, home } = as('kael', colony());
    expect(probeBlocker(state, world, [beside(home, 0, 40)], 0)).toBe('dark');
    const edge = beside(home, 0, 14);
    const falling = startProbe(state, world, [edge], 0);
    expect(falling.res.energy).toBe(400 - PROBES.drop.start);
    const { start } = falling.probes[0];
    expect(isKnown(tick(falling, start - 1000), world, edge.x, edge.y + 9)).toBe(false);
    const landed = tick(falling, start);
    expect(isKnown(landed, world, edge.x, edge.y + 9)).toBe(true);
    expect(inSight(landed, world, edge.x, edge.y + 9, start)).toBe(true);
    expect(redirectProbe(landed, world, 1, [home], start)).toBe(landed);
    const over = start + PROBES.drop.stay;
    expect(tick(landed, over)).toMatchObject({ probes: [], probeReady: [over + PROBES.drop.rebuild], probeLosses: [] });
    expect(recallProbe(landed, world, 1, HOUR)).toMatchObject({ probes: [], probeReady: [HOUR + PROBES.drop.rebuild] });
  });

  it('der Lichtsprung geht einmal je Flug, deckt alles auf und überspringt den Beschuss', () => {
    const { state, world, home } = colony();
    const flying = tick(startProbe(state, world, [beside(home, 0, 40)], 0), 20000);
    const jumped = leapProbe(flying, world, 1, 20000);
    expect(probeAt(jumped.probes[0], 20000).y - probeAt(flying.probes[0], 20000).y).toBeCloseTo(12, 5);
    expect(isKnown(jumped, world, home.x, home.y + 22)).toBe(true);
    expect(leapProbe(jumped, world, 1, 21000)).toBe(jumped);
    // Beim Umlenken gibt es für übersprungene Kacheln nichts zurück.
    expect(recallProbe(jumped, world, 1, 20000).res.energy - flying.res.energy).toBeCloseTo(2 * 18, 5);
    expect(tick(jumped, 20000 + 18 * 2000).probes[0].points.at(-1)).toEqual(flying.probes[0].points.at(-1));
    expect(leapProbe({ ...flying, probes: [{ ...flying.probes[0], kind: 'shadow' }] }, world, 1, 20000).probes[0].leapt).toBeNull();
  });

  it('behält ihre Art, wenn die Fraktion wechselt, und alte Sonden fliegen zu Ende', () => {
    const { state, world, home } = as('vanta', colony());
    const flying = { ...startProbe(state, world, [beside(home, 0, 30)], 0), faction: 'kael' };
    expect(tick(flying, 40000).probes[0].kind).toBe('shadow');
    expect(probeAt(flying.probes[0], 40000).y - probeAt(flying.probes[0], 0).y).toBeCloseTo(10, 5);
    const { sorties, ...old } = flying;
    const { kind, side, leapt, ...probe } = old.probes[0];
    const loaded = parseSave(serialize({ ...old, v: 16, probes: [{ ...probe, hits: 2 }], probeLosses: [{ x: 1, y: 1, at: 0, by: 'ai' }] }));
    expect(loaded).toMatchObject({ v: SAVE_VERSION, sorties: [], probes: [{ kind: 'scout', hits: [2] }], probeLosses: [{ kind: 'scout' }] });
    expect(probeAt(loaded.probes[0], 30000).y - probeAt(loaded.probes[0], 0).y).toBeCloseTo(10, 5);
  });
});
