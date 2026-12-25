import { describe, expect, it } from 'vitest';
import { startBuild } from '../../src/game/build.js';
import { BUILDINGS } from '../../src/game/buildings.js';
import { foundBlocker, startFounding } from '../../src/game/outposts.js';
import { sendGuards } from '../../src/game/raiders.js';
import { roadTiles } from '../../src/game/roads.js';
import { revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { startRoad } from '../../src/game/stations.js';
import { finishBuild } from '../../src/game/time.js';
import { ATTACKS } from '../../src/render/effects/attacks.js';
import { guardSpots } from '../../src/render/effects/patrol.js';

/** Zeichnet einen ganzen Angriff und gibt alle Klötzchen als Text zurück. */
function paint({ cycle, draw, over }, { power = 0, heat = 0 } = {}) {
  const out = [];
  const ctx = { fillRect: (...rect) => out.push([ctx.fillStyle, ...rect].join()) };
  for (let beat = 0; beat < cycle; beat++) draw(ctx, { from: { x: 0, y: 0 }, to: { x: 80, y: 40 }, u: 1, beat, power, heat });
  // over kennt den Schützen nicht.
  for (let beat = 0; over && beat < cycle; beat++) over(ctx, { to: { x: 80, y: 40 }, u: 1, beat, power, heat });
  return out;
}

describe('Angriffe je Fraktion', () => {
  it('sehen bei Turm, Geschütz und Wachen überall anders aus', () => {
    const seen = Object.values(ATTACKS).flatMap((kind) => ['aurora', 'ferron', 'vanta', 'kael'].map((f) => paint(kind[f]).join('|')));
    expect(new Set(seen).size).toBe(12);
    for (const drawn of seen) expect(drawn).not.toMatch(/NaN|undefined/);
  });

  it('werden mit der Ausbaustufe größer', () => {
    for (const kind of [ATTACKS.tower, ATTACKS.turret]) {
      for (const attack of Object.values(kind)) expect(paint(attack, { power: 2 })).not.toEqual(paint(attack));
    }
  });
});

describe('Streife der Wachen', () => {
  function post() {
    let state = createState(1, 0);
    const world = worldFor(1);
    state.base.buildings[0].lvl = 5;
    state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
    Object.assign(state.res, { alloy: 1e5, titan: 500 });
    search: for (let y = 0; y < world.h; y++) {
      for (let x = 0; x + 8 <= world.w; x++) {
        if (foundBlocker(state, x, y)) continue;
        state = finishBuild(startFounding(state, x, y, 0), 0);
        break search;
      }
    }
    const { id } = state.outposts[0];
    state = finishBuild(startRoad(state, id, [], 0), 0);
    for (let i = 0; i < 64; i++) {
      const next = startBuild(state, 'guard', i % 8, i >> 3, 0, id);
      if (next !== state) return { state: finishBuild(next, 0), world };
    }
    throw new Error('kein Platz');
  }
  const steps = Array.from({ length: 80 }, (_, n) => n * 500);

  it('geht im Posten rundum, ohne Sprünge und nicht durch Gebäude', () => {
    const { state, world } = post();
    const [outpost] = state.outposts;
    const way = steps.map((now) => guardSpots(state, world, outpost, now));
    for (const one of [0, 1]) {
      const xs = way.map((spots) => spots[one].x - outpost.x);
      const ys = way.map((spots) => spots[one].y - outpost.y);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(4);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(4);
      xs.forEach((x, n) => {
        if (n) expect(Math.abs(x - xs[n - 1]) + Math.abs(ys[n] - ys[n - 1])).toBeLessThan(0.8);
        for (const b of outpost.buildings) {
          const { w, h } = BUILDINGS[b.type];
          expect(x > b.x + 0.1 && x < b.x + w - 0.1 && ys[n] > b.y + 0.1 && ys[n] < b.y + h - 0.1).toBe(false);
        }
      });
    }
  });

  it('läuft als Straßenwache auf der Straße hin und her', () => {
    const { state, world } = post();
    const guard = state.outposts[0].buildings.find((b) => b.type === 'guard');
    const later = sendGuards(state, guard.id, 'road', null, 0);
    const HOUR = 3600000;
    const road = new Set(roadTiles(world, state.roads));
    const way = steps.map((now) => guardSpots(later, world, later.outposts[0], HOUR + now)[0]);
    expect(new Set(way.map(({ x, y }) => `${Math.floor(x)}/${Math.floor(y)}`)).size).toBeGreaterThan(3);
    for (const { x, y } of way) expect(road.has(Math.floor(y) * world.w + Math.floor(((x % world.w) + world.w) % world.w))).toBe(true);
  });
});
