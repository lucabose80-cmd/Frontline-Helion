import { bossAt, bossesOf } from '../game/boss.js';
import { probeType, rulesOf } from '../game/factions.js';
import { shooterAt, shotRange } from '../game/probes.js';
import { distance } from '../game/sight.js';

// Test-Modus: Bosse wecken und eine Sonde zu ihnen setzen.

/** Alle Bosse, der nächste zuerst. */
const byDistance = (state, world, from, now) => {
  const far = (boss) => distance(world, from, bossAt(state, world, boss, now));
  return [...bossesOf(world)].sort((a, b) => far(a) - far(b));
};

/** Schläft dieser Boss, springt die Uhr aller Bosse bis zu seinem Aufbruch vor. */
function wake(state, world, boss, now) {
  const { resting, left } = bossAt(state, world, boss, now);
  return resting ? { ...state, bossShift: (state.bossShift ?? 0) + left } : state;
}

export const wakeBoss = (state, world, from, now) => wake(state, world, byDistance(state, world, from, now)[0], now);

const AHEAD_MS = 12000; // eine Kachel Weg voraus
const SIDES = [[0.8, -0.6], [-0.8, -0.6], [0.8, 0.6], [-0.8, 0.6]];

/** Weckt einen Boss und stellt eine Sonde der eigenen Fraktion in seine Reichweite, wo sonst niemand auf sie schießt. */
export function probeAtBoss(state, world, from, now) {
  const { probe: kind } = rulesOf(state);
  // Weit genug weg, dass man das Gift fliegen sieht.
  const gap = Math.min(4, shotRange(kind, 'boss') - 0.5);
  const places = byDistance(state, world, from, now).flatMap((boss) => {
    const next = wake(state, world, boss, now);
    const { x, y } = bossAt(next, world, boss, now + AHEAD_MS);
    return SIDES.map(([dx, dy]) => ({ next, at: { x: x + dx * gap, y: y + dy * gap } })).filter(({ at }) => at.x > 1 && at.x < world.w - 1);
  });
  const quiet = ({ next, at }) => [4, 9, 14, 19].every((s) => shooterAt(next, world, at, now + s * 1000, kind)?.by === 'boss');
  const { next, at } = places.find(quiet) ?? places[0];
  const probe = {
    id: 1 + Math.max(0, ...next.probes.map((p) => p.id)),
    kind,
    points: [at, { ...at }],
    start: now,
    hits: Array(probeType(next).drones).fill(0),
    side: { x: 0, y: 0 },
    done: 0,
    tiles: 0,
    returning: false,
    leapt: null,
  };
  return { ...next, immortal: false, probes: [...next.probes, probe] };
}
