import { describe, expect, it } from 'vitest';
import { barrierEffect, convoysAt, tradeRoutes } from '../../src/game/convoys.js';
import { crewJobs } from '../../src/game/crews.js';
import {
  cancelOutpost,
  homeNode,
  openPlaces,
  outpostBlocker,
  outpostLimit,
  places,
  removeOutpost,
  startOutpost,
} from '../../src/game/outposts.js';
import { aiSlots } from '../../src/game/ai.js';
import { createWorld, ownHomeIndex, SOLO_SEGMENTS } from '../../src/game/ring.js';
import { neighbours, routePoints, shortestPath, travelPath } from '../../src/game/routes.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { createState } from '../../src/game/state.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';

const HOUR = 3600000;
const SEED = 3;
const world = createWorld(SEED, SOLO_SEGMENTS);
const aiNodes = aiSlots(ownHomeIndex(SEED), 20).map((i) => world.homes[i].node);

function colony(core = 1, alloy = 1000) {
  const state = createState(SEED, 0);
  state.base.buildings[0].lvl = core;
  state.res.alloy = alloy;
  return state;
}

const open = (state, type) => openPlaces(state, world).filter((p) => p.type === type);

describe('Außenposten und Sperren', () => {
  it('kostet Legierung, belegt einen Trupp und ist nach 2 min fertig', () => {
    const [spot] = open(colony(), 'spot');
    const state = startOutpost(colony(), world, 'outpost', spot.key, 0);
    expect(state.res.alloy).toBe(880);
    expect(crewJobs(state)).toEqual([{ kind: 'outpost', id: 1, crew: 0, end: 120000 }]);
    const done = tick(state, 120000);
    expect(done.outposts[0]).toMatchObject({ lvl: 1, buildEnd: null, crew: null, builtAt: 120000 });
  });

  it('nennt jeden Ablehnungsgrund', () => {
    const state = colony();
    const [spot] = open(state, 'spot');
    const [cross] = open(state, 'cross');
    const far = [...places(world).values()].find(
      (p) => p.type === 'cross' && !openPlaces(state, world).includes(p),
    );
    expect(outpostBlocker(state, world, 'barrier', spot.key)).toBe('type');
    expect(outpostBlocker(state, world, 'outpost', homeNode(state, world))).toBe('type');
    expect(outpostBlocker(state, world, 'outpost', far.key)).toBe('range');
    expect(outpostBlocker(colony(1, 10), world, 'barrier', cross.key)).toBe('cost');
    const built = finishBuild(startOutpost(state, world, 'outpost', spot.key, 0), 0);
    expect(outpostBlocker(built, world, 'outpost', spot.key)).toBe('taken');
    expect(outpostBlocker(built, world, 'barrier', cross.key)).toBe('limit');
    const busy = colony();
    busy.base.buildings[0] = { ...busy.base.buildings[0], buildEnd: HOUR, crew: 0 };
    expect(outpostBlocker(busy, world, 'barrier', cross.key)).toBe('busy');
  });

  it('erlaubt 1, 2, 3 Bauwerke ab Kern 1, 4, 7 und höchstens 2 Sperren', () => {
    expect([1, 4, 7, 10].map((core) => outpostLimit(colony(core)))).toEqual([1, 2, 3, 3]);
    let state = colony(7);
    for (let i = 0; i < 2; i++) {
      state = finishBuild(startOutpost(state, world, 'barrier', open(state, 'cross')[0].key, 0), 0);
    }
    expect(outpostBlocker(state, world, 'barrier', open(state, 'cross')[0].key)).toBe('limit');
    expect(outpostBlocker(state, world, 'outpost', open(state, 'spot')[0].key)).toBeNull();
  });

  it('erweitert die Reichweite erst mit einem fertigen Außenposten', () => {
    const state = colony(4);
    const before = openPlaces(state, world).length;
    let grew = false;
    for (const place of openPlaces(state, world)) {
      const building = startOutpost(state, world, 'outpost', place.key, 0);
      expect(openPlaces(building, world).length).toBe(before - 1);
      grew ||= openPlaces(finishBuild(building, 0), world).length >= before;
    }
    expect(grew).toBe(true);
  });

  it('gibt beim Abbrechen alles zurück, beim Abreißen nichts', () => {
    const [cross] = open(colony(), 'cross');
    const state = startOutpost(colony(), world, 'barrier', cross.key, 0);
    expect(cancelOutpost(state, 1, 0)).toMatchObject({ outposts: [], res: { alloy: 1000 } });
    expect(removeOutpost(state, 1)).toBe(state);
    expect(removeOutpost(finishBuild(state, 0), 1)).toMatchObject({ outposts: [], res: { alloy: 920 } });
  });

  it('rechnet online wie offline, auch beim Vorspulen', () => {
    const [spot] = open(colony(), 'spot');
    let online = startOutpost(colony(), world, 'outpost', spot.key, 0);
    const offline = tick(online, HOUR);
    for (let s = 1; s <= 3600; s++) online = tick(online, s * 1000);
    expect(online).toEqual(offline);
    const skipped = shiftTime(startOutpost(colony(), world, 'outpost', spot.key, 0), HOUR, 0);
    expect(skipped.outposts[0]).toMatchObject({ buildEnd: null, builtAt: 120000 - HOUR });
  });

  it('wird gespeichert, ein Stand der Version 3 bekommt eine leere Liste', () => {
    const [spot] = open(colony(), 'spot');
    const state = startOutpost(colony(), world, 'outpost', spot.key, 0);
    expect(parseSave(serialize(state))).toEqual(state);
    const { outposts, ...old } = colony();
    expect(parseSave(JSON.stringify({ ...old, v: 3 }))).toMatchObject({ v: 4, outposts: [] });
  });
});

describe('Wege und Transporte', () => {
  it('folgt mit dem Linienzug genau den gemalten Straßen, in beide Richtungen', () => {
    const ROAD = 5;
    const road = (p) => {
      const y = ((Math.floor(p.y) % world.h) + world.h) % world.h;
      const x = Math.floor(p.x);
      // In den neutralen Sektormitten sitzt der Boss auf der Straße.
      const boss = world.sites.some((s) => s.kind === 'boss' && x >= s.x && x < s.x + 2 && y >= s.y && y < s.y + 2);
      return boss ? ROAD : world.terrain[y * world.w + x];
    };
    for (const { a, b, length } of world.edges) {
      for (const keys of [[a, b], [b, a]]) {
        const points = routePoints(world, keys);
        let walked = 0;
        for (let i = 1; i < points.length; i++) {
          const dx = Math.sign(points[i].x - points[i - 1].x);
          const dy = Math.sign(points[i].y - points[i - 1].y);
          for (let { x, y } = points[i - 1]; x !== points[i].x || y !== points[i].y; x += dx, y += dy) {
            expect(road({ x, y })).toBe(ROAD);
            walked++;
          }
        }
        expect(walked).toBe(length);
      }
    }
  });

  it('meidet Sperren und geht bei völliger Abriegelung mit Aufschlag hindurch', () => {
    const [from, to] = aiNodes;
    const free = shortestPath(world, from, to);
    const middle = free.nodes.find((k) => places(world).get(k)?.type === 'cross');
    const around = travelPath(world, from, to, new Set([middle]));
    expect(around.nodes).not.toContain(middle);
    expect(around.cost).toBeGreaterThanOrEqual(free.length);
    const closed = new Set(neighbours(world, from));
    const forced = travelPath(world, from, to, closed);
    expect(forced.forced).toBeGreaterThan(0);
    expect(forced.cost).toBe(forced.length * (1 + 0.5 * forced.forced));
  });

  it('hat rund ein Dutzend Transporte unterwegs, allein aus Seed und Uhrzeit', () => {
    const counts = Array.from({ length: 50 }, (_, i) => convoysAt(world, SEED, aiNodes, [], i * 97000).length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...counts)).toBeLessThanOrEqual(14);
    expect(convoysAt(world, SEED, aiNodes, [], 5000)).toEqual(convoysAt(world, SEED, aiNodes, [], 5000));
  });

  it('lässt eine neue Sperre erst ab der nächsten Fahrt wirken', () => {
    const [from, to] = tradeRoutes(aiNodes)[0];
    const node = shortestPath(world, from, to).nodes.find((k) => places(world).get(k)?.type === 'cross');
    const now = 10 * HOUR;
    const before = convoysAt(world, SEED, aiNodes, [], now);
    expect(convoysAt(world, SEED, aiNodes, [{ node, since: now }], now)).toEqual(before);
    const later = now + HOUR;
    expect(convoysAt(world, SEED, aiNodes, [{ node, since: now }], later)).not.toEqual(
      convoysAt(world, SEED, aiNodes, [], later),
    );
  });

  it('beschreibt für die Vorschau den Umweg einer Sperre', () => {
    const effects = [...places(world).values()]
      .filter((p) => p.type === 'cross')
      .map((p) => ({ key: p.key, ...barrierEffect(world, aiNodes, new Set(), p.key) }));
    const busy = effects.find((e) => e.routes > 0 && e.extra > 0);
    expect(busy.before).toContain(busy.key);
    expect(busy.after).not.toContain(busy.key);
    expect(effects.some((e) => e.routes === 0)).toBe(true);
  });
});
