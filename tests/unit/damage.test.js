import { describe, expect, it } from 'vitest';
import { CUT_MS } from '../../src/game/balance.js';
import { finishBuild } from '../../src/game/time.js';
import { lodesOf } from '../../src/game/lodes.js';
import { bestTowerSpot, raidOutlook, raidPlan, strike, waveOf } from '../../src/game/raiders.js';
import { conditionOf } from '../../src/game/condition.js';
import { healedAt, sendRepair } from '../../src/game/repairs.js';
import { crewSlots } from '../../src/game/crews.js';
import { openTiles, roadWay, segmentTile } from '../../src/game/roads.js';
import { distance, homePlot, revealRect, worldFor } from '../../src/game/sight.js';
import { createState } from '../../src/game/state.js';
import { startRoad, startStation } from '../../src/game/stations.js';
import { ringGeometry, ringMarks } from '../../src/render/drawRing.js';
import { damageAt, isDamaged, repairersAway, repairTeam } from '../../src/render/effects/damage.js';
import { tick } from '../../src/game/time.js';
import { ambushesAt, STRIKE_MS, battlesAt, engaged, isSquad, raiderPoint, raidersAt, replayAt, replayFrom, beforeRaid, gunCondition, replayMs, replayTile, replayElapsed, squadAt } from '../../src/render/effects/raids.js';
import { battleMovers } from '../../src/render/effects/drawBattle.js';
import { unlit } from '../../src/render/roadArt.js';
import { startTower, towerSpots } from '../../src/game/towers.js';
import { replayPhase } from '../../src/components/ReplayBar.jsx';
import { figureShares } from '../../src/render/figures/crowd.js';

/** Titanstation im Heimatsektor mit Straße, in der Mitte schwer beschädigt. */
function damaged(seed = 1) {
  const world = worldFor(seed);
  let state = createState(seed, 0);
  state.base.buildings[0].lvl = 5;
  state.known = revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h });
  Object.assign(state.res, { alloy: 1e5, titan: 100 });
  state.people.staff = 8 * crewSlots(state);
  const home = homePlot(state, world);
  const [lode] = lodesOf(world, seed)
    .filter((l) => l.kind === 'titan')
    .sort((a, b) => distance(world, home, a) - distance(world, home, b));
  state = finishBuild(startStation(state, lode.key, 0), 0);
  state = finishBuild(startRoad(state, state.stations[0].id, [], 0), 0);
  const way = roadWay(state, state.stations[0]);
  for (let n = 0; n < 3; n++) strike(state, { kind: 'road', ...segmentTile(world, way[way.length >> 1]) }, 0, 'test');
  return state;
}

describe('Schäden', () => {
  it('sind zu sehen, solange der Zustand schlecht ist, und werden dabei Stufe um Stufe besser', () => {
    const state = damaged();
    const [{ key }] = state.cuts;
    expect(isDamaged(state)).toBe(true);
    const stages = [0, 24, 49, 74, 75].map((wear) => damageAt({ ...state, wear: { [key]: wear } })[0]?.stage);
    expect(stages).toEqual([3, 3, 2, 1, undefined]);
    // Leicht angeschlagen meldet der Ring-Tab nicht mehr.
    expect(isDamaged({ ...state, cuts: [], wear: { [key]: 60 } })).toBe(false);
  });

  it('lassen zwei Leute hinlaufen, die arbeiten, bis die Straße wieder heil aussieht', () => {
    const state = damaged();
    const [cut] = state.cuts;
    const until = healedAt(state, cut.key);
    expect(until).toBeGreaterThan(CUT_MS);
    expect(repairTeam(state, cut, 1000)).toBeNull();
    expect(repairTeam(state, cut, 20100).pose).toBe('walk');
    expect(repairTeam(state, cut, until - 1).pose).toBe('build');
    expect(repairTeam(state, cut, until + 1).pose).toBe('cheer');
    // Sie fehlen so lange unter den Leuten der Basis, wenn sie von dort kommen.
    expect(repairersAway(state, until - 1)).toBe(repairTeam(state, cut, until - 1).home ? 2 : 0);
    expect(repairersAway({ seed: 1 }, 0)).toBe(0);
    expect(figureShares(state).total).toBeGreaterThan(2);
  });

  it('überlassen die Arbeit einem geschickten Trupp', () => {
    const state = sendRepair(damaged(), damaged().cuts[0].key, 0);
    expect(state.works).toHaveLength(1);
    expect(repairTeam(state, state.cuts[0], CUT_MS / 2)).toBeNull();
  });

  it('verschwinden mit der abgerissenen Straße', () => {
    expect(damageAt({ ...damaged(), roads: {} })).toEqual([]);
  });

  it('werden auf dem Ring zu einem Zeichen mit Zahl, wenn sie nah beieinander liegen', () => {
    const state = damaged();
    const world = worldFor(1);
    for (let n = 0; n < 2; n++) strike(state, { kind: 'station', id: state.stations[0].id }, 10, 'test');
    const tiny = ringGeometry({ width: 100, height: 100 }, world, 0);
    expect(ringMarks(tiny, world, state)).toMatchObject([{ icon: 'flame' }]);
    expect(ringMarks(tiny, world, state)[0].count).toBeGreaterThan(1);
    expect(ringMarks(tiny, world, { ...state, cuts: [], wear: {} })).toEqual([]);
  });
});

/** Ein verlorener Überfall auf einen Stand ohne Abwehr. */
function lostRaid() {
  const before = { ...damaged(), cuts: [] };
  const state = tick({ ...before, raids: Object.fromEntries(raidPlan(before).map((r, i) => [r.nest, i ? 1e12 : 0])) }, 3600000);
  return { state, entry: state.raidLog[0] };
}

/** Ein Eintrag von vor den Einzelwesen: ohne eigene Lebenspunkte je Tier. */
function plainEntry(entry) {
  const old = { ...entry };
  for (const key of ['falls', 'aims', 'wounds']) delete old[key];
  return old;
}

describe('Rückblick', () => {
  it('spielt den ganzen Überfall in Sekunden ab und beginnt erst im bekannten Land', () => {
    let state = damaged();
    const [raid] = raidPlan(state);
    state = tick({ ...state, cuts: [], raids: Object.fromEntries(raidPlan(state).map((r, i) => [r.nest, i ? 1e12 : 0])) }, 3600000);
    const [entry] = state.raidLog;
    // Der lange Anmarsch vorher wird übersprungen.
    expect(replayFrom(state, entry)).toBe(raid.tiles.length - 7);
    expect(replayAt(state, entry, 0).walked).toBe(raid.tiles.length - 7);
    const end = replayAt(state, entry, replayMs(state, entry));
    expect(end.walked).toBe(raid.tiles.length - 1);
    expect(end.over).toBeGreaterThan(0);
    expect(replayMs(state, entry)).toBeLessThan(60000);
    const world = worldFor(1);
    const last = raid.tiles.at(-1);
    const dark = { ...state, known: revealRect({}, world, { x: last % world.w, y: Math.floor(last / world.w), w: 1, h: 1 }) };
    expect(replayAt(dark, entry, 0).walked).toBeGreaterThan(0);
  });

  it('läuft schneller, springt und bleibt am Ende stehen', () => {
    const { state, entry } = lostRaid();
    const replay = { entry, start: 1000, at: 500, speed: 4 };
    expect(replayElapsed(state, replay, 1000)).toBe(500);
    expect(replayElapsed(state, replay, 1100)).toBe(900);
    expect(replayElapsed(state, replay, 1e9)).toBe(replayMs(state, entry));
  });

  it('zeigt am Ende keine Streuner mehr, weder nach Abwehr noch nach Durchbruch', () => {
    const { state, entry } = lostRaid();
    const world = worldFor(1);
    const moversAt = (log, at) =>
      battleMovers({ state, world, faction: 'aurora', camera: { tile: 26 }, view: {}, now: 0, replay: { entry: log, start: 0, at, speed: 1 } });
    for (const holds of [true, false]) {
      const log = { ...plainEntry(entry), holds, fallsAt: holds ? entry.tiles.length - 2 : -1 };
      const end = replayMs(state, log);
      // Übrig bleiben die Türme und am Ziel Marke, Schaden, Balken und Schrift, sonst steht dort niemand mehr.
      const late = moversAt(log, end).length;
      expect(late).toBeLessThan(moversAt(log, end - (holds ? 4000 : 6000)).length);
      expect(late).toBeLessThanOrEqual(6);
    }
  });

  it('lässt die Streuner nacheinander fallen, je nach Schaden', () => {
    const { state, entry } = lostRaid();
    const steps = Array.from({ length: 40 }, (_, n) => replayAt(state, { ...plainEntry(entry), strength: 50, damage: entry.damage.map((_, i) => i * 4) }, n * 300));
    const dead = steps.map((group) => group.fallen.filter(({ age }) => age >= 0).length);
    expect(dead.every((n, i) => !i || n >= dead[i - 1])).toBe(true);
    expect(dead.at(-1)).toBeGreaterThan(1);
    // Wer gefallen ist, wird älter und löst sich auf.
    expect(steps.at(-1).fallen[0].age).toBeGreaterThan(2500);
  });
});

describe('Kampf', () => {
  /** Der Stand nach einem Überfall durch die Reichweite eines Turms, dazu der Eintrag des Rückblicks. */
  function fought() {
    const state = { ...damaged(), cuts: [] };
    const plan = raidPlan(state);
    // Schaden nimmt ein Turm nur, wenn sie an ihn herankommen.
    const worn = (s) => plan.findIndex((raid) => raidOutlook(s, raid).shooters.flat().some((d) => d.wear[1] < d.wear[0]));
    const tower = towerSpots(state).map((spot) => finishBuild(startTower(state, spot, 0), 0)).find((s) => worn(s) >= 0);
    const hit = worn(tower);
    const raids = Object.fromEntries(plan.map((r, i) => [r.nest, i === hit ? 0 : 1e12]));
    const after = tick({ ...tower, raids }, 3600000);
    return { state: after, entry: after.raidLog[0], id: after.roadTowers[0].id };
  }

  it('beschädigt den Turm, im Rückblick erst nach und nach', () => {
    const { state, entry, id } = fought();
    const now = conditionOf(state, `tower:${id}`);
    expect(now).toBeLessThan(100);
    // Seit dem Kampf ist schon ein wenig nachgeflickt.
    expect(entry.wear.guns[0][0]).toBe(100);
    expect(entry.wear.guns[0][1]).toBeLessThanOrEqual(now);
    expect(conditionOf(beforeRaid(state, entry), `tower:${id}`)).toBe(100);
    const at = (ms) => {
      const group = replayAt(state, entry, ms);
      const [fight] = engaged(group);
      return fight && gunCondition(group, fight);
    };
    expect(at(replayMs(state, entry))).toBe(entry.wear.guns[0][1]);
    const steps = Array.from({ length: 100 }, (_, n) => at(n * 300)).filter((c) => c !== undefined);
    expect(steps.every((c, n) => !n || c <= steps[n - 1])).toBe(true);
  });

  it('sagt im Rückblick, was passiert, und stellt vorher alles Getroffene heil hin', () => {
    const state = { ...damaged(), cuts: [], wear: {} };
    const [raid] = raidPlan(state);
    const horde = [0, 1, 2, 3].map((n) => ({ ...state, raidWaves: { [raid.nest]: n } })).find((s) => waveOf(s, raid.nest) === 2);
    const after = tick({ ...horde, raids: Object.fromEntries(raidPlan(horde).map((r) => [r.nest, r === raid || r.nest === raid.nest ? 0 : 1e12])) }, 3600000);
    const [entry] = after.raidLog;
    expect(entry).toMatchObject({ wave: 2, size: 30, holds: false });
    expect(entry.wear.hits.length).toBeGreaterThan(1);
    for (const { key, hit } of entry.wear.hits) {
      expect(conditionOf(after, key)).toBeLessThan(100);
      expect(conditionOf(beforeRaid(after, entry), key)).toBe(hit[0]);
    }
    const total = replayMs(after, entry);
    const said = Array.from({ length: 101 }, (_, n) => replayPhase(after, 'aurora', entry, (total * n) / 100));
    expect(said[0]).toBe('Horde rückt an, 30 Streuner.');
    expect(said.some((text) => text.startsWith('Horde ist durch und greift an: '))).toBe(true);
    expect(said.at(-1)).toMatch(/^Getroffen: (.+, .+|\d × .+)\.$/);
  });

  it('zeigt nach einem Schlag aus dem Versteck im Kraftbalken, was er abgezogen hat', () => {
    const { state, entry } = fought();
    const quiet = entry.damage.map((_, n) => (n < 3 ? 0 : 25));
    const struck = { ...entry, holds: false, strength: 100, damage: quiet, kinds: ['tower'], fights: ['ambush'], fire: quiet.map((_, n) => (n === 3 ? [0] : [])) };
    const total = replayMs(state, struck);
    const times = Array.from({ length: 401 }, (_, n) => (total * n) / 400);
    const shown = times.map((ms) => ambushesAt(replayAt(state, struck, ms)));
    expect(shown[0]).toEqual([]);
    const seen = times.filter((_, n) => shown[n].length);
    expect(seen.at(-1) - seen[0]).toBeGreaterThan(STRIKE_MS * 0.9);
    expect(shown.flat().every(({ amount, before }) => amount === 25 && before === 1)).toBe(true);
    expect(replayPhase(state, 'vanta', struck, seen[0])).toBe('Schlag aus dem Versteck!');
    // Dauerfeuer bekommt keine Zahl.
    expect(times.some((ms) => ambushesAt(replayAt(state, { ...struck, fights: ['beam'] }, ms)).length)).toBe(false);
  });

  it('zeigt nach einem Durchbruch noch kurz, wie die Streuner am Ziel nagen', () => {
    const { state, entry } = fought();
    const lost = { ...state, raidLog: [{ ...entry, holds: false }] };
    expect(battlesAt({ state: lost, now: entry.at + 1000 }).some((g) => g.over === 1000)).toBe(true);
    expect(battlesAt({ state: lost, now: entry.at + 60000 })).toEqual([]);
  });

  it('schickt die Wachen selbst zum Feind und danach nach Hause', () => {
    const { state, entry } = fought();
    const { x, y } = replayAt(state, entry, 0).points[2];
    const post = { x: Math.floor(x) + 4, y: Math.floor(y), w: 2, h: 2 };
    // Eine Wachstube neben dem Weg, die von der ersten Kachel an eingreift und alles abwehrt.
    const guarded = { ...plainEntry(entry), holds: true, fallsAt: 4, guns: [[post]], kinds: ['guard'], fights: ['charge'], fire: entry.fire.map(() => [0]) };
    const at = (ms) => {
      const group = replayAt(state, guarded, ms);
      const [fight] = engaged(group);
      expect(isSquad(fight.gun)).toBe(true);
      const here = squadAt(state, group, fight);
      const foe = raiderPoint(group);
      return { ...here, gap: Math.hypot(here.x - foe.x, here.y - foe.y) };
    };
    const tile = replayTile(guarded);
    expect(at(600).share).toBe(0);
    expect(at(600 + 3 * tile)).toMatchObject({ share: 1, back: false });
    // Nah dran, aber mit Platz für einen sichtbaren Schuss.
    expect(at(600 + 3 * tile).gap).toBeLessThan(2.5);
    const home = at(600 + 4 * tile + 2500);
    // Auch ein kurzer Kampf ist lange genug zu sehen.
    expect(4 * tile).toBeGreaterThan(8000);
    expect(home).toMatchObject({ share: 0, back: true, x: post.x + 1 });
  });
});

describe('Straßen', () => {
  it('erlöschen hinter einer Unterbrechung', () => {
    const state = damaged();
    const way = roadWay(state, state.stations[0]);
    const lit = openTiles(state);
    expect(way.filter((i) => lit.has(i))).toHaveLength(way.length >> 1);
    expect(openTiles({ ...state, cuts: [] }).size).toBe(way.length);
    expect(unlit('#ffffff')).toBe('#70737a');
    expect(unlit('#ffffff33')).toBeNull();
  });
});

describe('Streuner unterwegs', () => {
  it('laufen vom Nest los und stehen zuletzt am Ziel', () => {
    const state = damaged();
    const [raid] = raidPlan(state);
    state.raids = { [raid.nest]: 0 };
    const world = worldFor(1);
    const [start] = raidersAt(state, 0);
    expect(raiderPoint(start)).toEqual({ x: (raid.tiles[0] % world.w) + 0.5, y: Math.floor(raid.tiles[0] / world.w) + 0.5 });
    const [end] = raidersAt(state, 1e7);
    expect(end.walked).toBe(raid.tiles.length - 1);
    expect(end.fading).toBeNull();
    expect(raidersAt(state, -1)).toEqual([]);
  });
});
