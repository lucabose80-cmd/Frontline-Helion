import { lodesOf } from '../../src/game/lodes.js';
import { raidPlan } from '../../src/game/raiders.js';
import { serialize } from '../../src/game/save.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { finishBuild } from '../../src/game/time.js';

const HOUR = 3600000;

/** Aurora mit Wachstube, Großschmelze und Titanmine. In zwei Stunden bricht ein Nest zur Straße auf. */
export function raidingAurora(now) {
  let state = createState(1, now);
  const world = worldFor(1);
  const add = (id, type, x, y, extra) => state.base.buildings.push({ id, type, x, y, lvl: 4, buildEnd: null, crew: null, ...extra });
  state.base.buildings[0].lvl = 7;
  add(90, 'guard', 0, 0);
  add(91, 'megasmelter', 0, 3, { parts: [{ type: 'smelter', dx: 0, dy: 0 }, { type: 'smelter', dx: 2, dy: 0 }] });
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 500, energy: 1e5, food: 1e5, water: 1e5 });
  state.raidPeace = now - 9 * HOUR;
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, 1)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, now), now);
  state = finishBuild(startRoad(state, state.stations[0].id, [], now), now);
  Object.assign(state.res, { alloy: 900, energy: 900, food: 900, water: 900, crystal: 900 });
  const plan = raidPlan(state);
  state.raids = Object.fromEntries(plan.map((raid) => [raid.nest, now + 2 * HOUR]));
  const site = world.sites.find((s) => s.key === plan.find((raid) => raid.target.kind !== 'base').nest);
  return { save: serialize(state), nest: { x: site.x + 1, y: site.y + 1 }, smelter: { x: home.x + 1.5, y: home.y + 4 } };
}
