import { describe, expect, it } from 'vitest';
import { SORTIE_EVERY_MS, SORTIE_MS } from '../../src/game/balance.js';
import { FACTION_IDS } from '../../src/game/factions.js';
import { hitOf } from '../../src/game/guns.js';
import { homeFighters } from '../../src/game/homeguard.js';
import { lodesOf } from '../../src/game/lodes.js';
import { guardsAway, raidOutlook, raidPlan, raidStrength, walkMs } from '../../src/game/raiders.js';
import { siteOf } from '../../src/game/nests.js';
import { HOME } from '../../src/game/places.js';
import { parseSave, serialize } from '../../src/game/save.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { SORTIE_HITS, sortieOffer, startSortie } from '../../src/game/sortie.js';
import { createState } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { finishBuild, shiftTime, tick } from '../../src/game/time.js';

const HOUR = 3600000;

/** Kolonie mit Titanstation, Straße und Wachstube zu Hause. Der erste Überfall bricht in zwei Stunden auf. */
function colony(lvl = 1) {
  let state = createState(1, 0);
  const world = worldFor(1);
  state.base.buildings[0].lvl = 5;
  state.base.buildings.push({ id: 90, type: 'guard', x: 0, y: 0, lvl, buildEnd: null, crew: null });
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 500, energy: 1e5, food: 1e6, water: 1e6 });
  state.raidPeace = -9 * HOUR;
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, 1)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  const plan = raidPlan(state);
  state.raids = Object.fromEntries(plan.map((r) => [r.nest, 2 * HOUR]));
  return { state, raid: plan.find((r) => r.target.kind !== 'base') };
}

describe('Gegenschlag', () => {
  it('schwächt genau den nächsten Überfall, danach nicht mehr', () => {
    const { state, raid } = colony();
    const before = raidStrength(state, raid);
    const sent = startSortie(state, raid.nest, 0);
    const power = SORTIE_HITS * hitOf('charge', 1);
    expect(sent.sorties).toEqual([{ nest: raid.nest, house: 90, place: 0, start: 0, raid: 2 * HOUR, power }].map((s) => ({ ...s, place: sent.sorties[0].place })));
    expect(raidStrength(sent, raid)).toBe(Math.max(0, before - power));
    // Einer je Überfall, und die Wache ruht.
    expect(sortieOffer(sent, raid.nest, HOUR).blocker).toBe('done');
    expect(startSortie(sent, raid.nest, HOUR)).toBe(sent);
    const after = tick(sent, 2 * HOUR + walkMs(raid) + 10000);
    expect(after.raids[raid.nest]).toBeGreaterThan(2 * HOUR);
    expect(raidStrength(after, raid)).toBeGreaterThanOrEqual(raidStrength({ ...after, sorties: [] }, raid));
    expect(sortieOffer(after, raid.nest, after.lastTick).blocker).toBe('rest');
    expect(sortieOffer(after, raid.nest, SORTIE_EVERY_MS).blocker).not.toBe('rest');
  });

  it('lässt einen kleinen Überfall ganz ausfallen, online wie offline', () => {
    const { state, raid } = colony(10);
    const sent = startSortie(state, raid.nest, 0);
    expect(raidOutlook(sent, raid)).toMatchObject({ strength: 0, holds: true, hits: [] });
    const end = 2 * HOUR + walkMs(raid) + 60000;
    let online = sent;
    for (let t = 0; t <= end; t += 60000) online = tick(online, t);
    online = tick(online, end);
    const offline = tick(sent, end);
    expect(offline.raidNews.off).toBe(1);
    expect(offline.raidLog.some((r) => r.target.kind !== 'base')).toBe(false);
    for (const key of ['raids', 'raidNews', 'sorties', 'raidWaves', 'wear']) expect(online[key]).toEqual(offline[key]);
  });

  it('fehlt so lange bei der Abwehr und ist dann wieder da', () => {
    const { state, raid } = colony();
    const sent = startSortie(state, raid.nest, 0);
    const guards = (s) => homeFighters(s).filter((f) => f.kind === 'guard').length;
    expect(guards(state)).toBe(1);
    expect(guards(sent)).toBe(0);
    expect(guards(tick(sent, 2 * SORTIE_MS - 10000))).toBe(0);
    expect(guards(tick(sent, 2 * SORTIE_MS))).toBe(1);
  });

  it('nennt, warum es nicht geht', () => {
    const { state, raid } = colony();
    const { nest } = raid;
    const why = (s, now = 0) => sortieOffer(s, nest, now)?.blocker;
    expect(why(state)).toBeNull();
    expect(why({ ...state, known: {} })).toBe('unseen');
    expect(why({ ...state, base: { ...state.base, buildings: state.base.buildings.filter((b) => b.type !== 'guard') } })).toBe('house');
    expect(why(state, 2 * HOUR - SORTIE_MS + 1)).toBe('late');
    expect(why(state, 2 * HOUR - SORTIE_MS)).toBeNull();
    expect(FACTION_IDS.filter((faction) => sortieOffer({ ...state, faction }, nest, 0))).toEqual(['aurora']);
    expect(why({ ...state, base: { ...state.base, buildings: state.base.buildings.map((b) => (b.type === 'core' ? { ...b, lvl: 1 } : b)) } })).toBe('calm');
    expect(sortieOffer(state, 'gibt-es-nicht', 0).blocker).toBe('calm');
  });

  it('schwächt auch den Angriff auf die Hauptbasis, wenn der zuerst kommt', () => {
    const { state } = colony();
    const home = raidPlan(state).find((r) => r.target.kind === 'base');
    const early = { ...state, raids: { ...state.raids, [home.nest]: HOUR } };
    const site = siteOf(home.nest);
    const offer = sortieOffer(early, site, 0);
    expect(offer).toMatchObject({ blocker: null, raid: { nest: home.nest } });
    const sent = startSortie(early, site, 0);
    expect(sent.sorties[0]).toMatchObject({ nest: home.nest, raid: HOUR, power: offer.power });
    expect(raidStrength(sent, home)).toBe(raidStrength(early, home) - offer.power);
  });

  it('übersteht Speichern und Vorspulen', () => {
    const { state, raid } = colony();
    const sent = startSortie(state, raid.nest, 0);
    expect(parseSave(serialize(sent)).sorties).toEqual(sent.sorties);
    const later = shiftTime(sent, HOUR, 0);
    expect(later.sorties[0].start).toBe(-HOUR);
    expect(raidStrength(later, raid)).toBe(raidStrength(sent, raid));
  });

  it('sagt, wenn Wachen deshalb bei der Abwehr fehlen, und merkt es sich für den Rückblick', () => {
    const { state } = colony();
    const home = raidPlan(state).find((r) => r.target.kind === 'base');
    const attacked = { ...state, raids: { ...state.raids, [home.nest]: 60000 - walkMs(home) } };
    const other = Object.keys(state.raids).find((nest) => nest !== home.nest);
    const sent = { ...attacked, sorties: [{ nest: other, house: 90, place: HOME, start: 0, raid: state.raids[other], power: 1 }] };
    expect(guardsAway(attacked, home)).toBe(0);
    expect(guardsAway(sent, home)).toBe(2 * SORTIE_MS);
    expect(guardsAway({ ...sent, simTime: 2 * SORTIE_MS }, home)).toBe(0);
    expect(tick(attacked, 120000).raidLog.at(-1).away).toBe(false);
    expect(tick(sent, 120000).raidLog.at(-1).away).toBe(true);
  });
});
