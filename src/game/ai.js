import { fits } from './build.js';
import { BUILDABLE, BUILDINGS } from './buildings.js';
import { createRng } from './rng.js';
import { BASE_HEIGHT, BASE_WIDTH, generateTiles } from './terrain.js';

// KI-Basen: nur zum Ansehen. Alles folgt aus Seed, Heimatplatz und Uhrzeit, nichts wird gespeichert.

/** Welche Heimatplätze (Abstand zum eigenen) eine KI-Basis bekommen. Der Rest bleibt frei. */
const AI_OFFSETS = [2, 6, 10, 14, 17];
/** Eine KI-Basis baut immer genau einen Auftrag dieser Länge. */
export const AI_JOB_MS = 15 * 60 * 1000;

export function aiSlots(ownIndex, homeCount) {
  return AI_OFFSETS.map((offset) => (ownIndex + offset) % homeCount);
}

/** Angegriffen werden KI-Basen nicht, deshalb haben sie keine Türme. */
const CHOICES = BUILDABLE.filter((type) => BUILDINGS[type].group !== 'defense');

/** Feste Anlage einer KI-Basis: Gelände, Gebäudeplätze, höchste Stufe und Taktversatz. */
export function aiLayout(seed, index) {
  const own = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  const rng = createRng(own);
  const base = {
    w: BASE_WIDTH,
    h: BASE_HEIGHT,
    tiles: generateTiles(own),
    buildings: [{ id: 1, type: 'core', x: 5, y: 7 }],
  };
  const count = 7 + rng.int(5);
  for (let tries = 0; base.buildings.length <= count && tries < 600; tries++) {
    const type = CHOICES[rng.int(CHOICES.length)];
    // Dicht um den Kern, damit es nach einer Siedlung aussieht.
    const x = 1 + rng.int(10);
    const y = 3 + rng.int(10);
    if (fits(base, type, x, y)) base.buildings.push({ id: base.buildings.length + 1, type, x, y });
  }
  return { base, cap: 3 + rng.int(4), phase: rng.int(AI_JOB_MS) };
}

/**
 * Stand einer KI-Basis zur Zeit now: die Gebäude mit Stufe, eines davon im Ausbau.
 * job: { id, endsAt }. Die Gebäude werden reihum ausgebaut.
 */
export function aiBaseAt({ base, cap, phase }, now) {
  const slot = Math.floor((now + phase) / AI_JOB_MS);
  const endsAt = (slot + 1) * AI_JOB_MS - phase;
  const [core, ...others] = base.buildings;
  const busy = others[slot % others.length];
  const buildings = [
    { ...core, lvl: cap + 1, buildEnd: null },
    ...others.map((building, i) => {
      const done = Math.floor((slot - 1 - i) / others.length) + 1;
      const job = building === busy ? { buildEnd: endsAt, buildMs: AI_JOB_MS } : { buildEnd: null };
      return { ...building, lvl: 1 + (done % cap), ...job };
    }),
  ];
  return { base: { ...base, buildings }, job: { id: busy.id, endsAt } };
}
