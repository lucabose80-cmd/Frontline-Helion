import { DRONE_COST, DRONES_PER_JOB, HATCH_BASE, HATCH_PER_FREE, HATCH_PER_FREE_BIG, HIVE_ROOM, HOUR_MS, STEP_MS, SWARM_BASE_ROOM, SWARM_SMALL } from './balance.js';
import { BUILDINGS, roleOf } from './buildings.js';
import { dronesBound } from './crews.js';
import { economyOf } from './factions.js';

// Der Schwarm der Probekolonie: state.people = { staff (Drohnen), hatch (0 bis 1), breed, ... }.
// Jeder Betrieb braucht eine Drohne je Stufe, jede Station auch, jede Baustelle bindet zwei.

const HOURS = STEP_MS / HOUR_MS;
const EPSILON = 1e-9;

export const isSwarm = (state) => economyOf(state).staff === 'drones';

/** Plätze für Drohnen. */
export const swarmRoom = (base) => base.buildings.reduce((sum, b) => sum + (b.type === 'hive' ? HIVE_ROOM[b.lvl] : 0), SWARM_BASE_ROOM);

/** Reihenfolge der Verteilung: Reaktor, Bohrer, Schmelze, danach die Stationen, je nach id. */
const ROLES = ['reactor', 'drill', 'smelter'];

/** Alles, was Drohnen braucht: [{ key, type, id, need }] in der Reihenfolge der Verteilung. */
export function operations(state) {
  const own = state.base.buildings
    .filter((b) => b.lvl > 0 && ROLES.includes(roleOf(b.type)))
    // Ein Kombi-Gebäude zählt mit seinen Teilen.
    .map((b) => ({ key: b.id, type: b.type, id: b.id, rank: ROLES.indexOf(roleOf(b.type)), need: b.lvl * (BUILDINGS[b.type].of?.[roleOf(b.type)] ?? 1) }))
    .sort((a, b) => a.rank - b.rank || a.id - b.id);
  const stations = (state.stations ?? []).filter((s) => s.lvl > 0).map((s) => ({ key: `station:${s.id}`, type: 'station', id: s.id, need: s.lvl }));
  return own.concat(stations.sort((a, b) => a.id - b.id));
}

/** Verteilt die Drohnen, die nicht bauen: { shares: Map key -> 0 bis 1, working, need }. */
export function assignment(state) {
  let left = Math.max(0, state.people.staff - dronesBound(state));
  let working = 0;
  let need = 0;
  const shares = new Map();
  for (const job of operations(state)) {
    const used = Math.min(job.need, left);
    left -= used;
    working += used;
    need += job.need;
    shares.set(job.key, used / job.need);
  }
  return { shares, working, need };
}

/** Anteil, mit dem ein Betrieb (building.id) oder eine Station ('station:id') läuft. */
export const workShare = (state, key) => (isSwarm(state) ? (assignment(state).shares.get(key) ?? 1) : 1);

export const freeDrones = (state) => Math.max(0, state.people.staff - dronesBound(state) - assignment(state).working);

/**
 * So viele Neubauten lassen sich jetzt noch gleichzeitig anfangen: { all, idle }.
 * idle: nur mit freien Drohnen, also ohne dass ein Betrieb langsamer läuft. Ausbauten brauchen dazu einen Trupp.
 */
export const siteRoom = (state) => ({
  all: Math.max(0, Math.floor((state.people.staff - dronesBound(state)) / DRONES_PER_JOB)),
  idle: Math.floor(freeDrones(state) / DRONES_PER_JOB),
});

/** Welche Betriebe langsamer laufen, wenn count Drohnen mehr gebunden sind: [{ type, id }]. */
export function slowedBy(state, count = DRONES_PER_JOB) {
  if (!isSwarm(state)) return [];
  const before = assignment(state).shares;
  const after = assignment({ ...state, people: { ...state.people, staff: Math.max(0, state.people.staff - count) } }).shares;
  return operations(state).filter((job) => after.get(job.key) < before.get(job.key));
}

/** Neue Drohnen je Stunde beim jetzigen Stand. */
export function hatchRate(state) {
  const free = freeDrones(state);
  if (state.people.staff < SWARM_SMALL) return Math.max(HATCH_BASE, HATCH_PER_FREE * free);
  return HATCH_BASE + HATCH_PER_FREE_BIG * free;
}

/** Warum keine Drohne nachkommt: 'off', 'room', 'alloy' (erst beim Schlüpfen) oder null. */
export function hatchBlocker(state) {
  if (!state.people.breed) return 'off';
  if (state.people.staff >= swarmRoom(state.base)) return 'room';
  return state.people.hatch >= 1 - EPSILON && state.res.alloy < DRONE_COST ? 'alloy' : null;
}

/** Sekunden bis zur nächsten Drohne, null wenn gerade keine kommt. */
export function hatchSeconds(state) {
  if (hatchBlocker(state)) return null;
  return ((1 - state.people.hatch) / hatchRate(state)) * 3600;
}

/** Ein Schritt von 10 s: Die Brut wächst, die fertige Drohne wird ganz bezahlt. Verändert draft. */
export function growSwarm(draft, ledger) {
  const people = { ...draft.people, hungry: false };
  draft.people = people;
  if (!people.breed || people.staff >= swarmRoom(draft.base)) return;
  people.hatch = Math.min(1, people.hatch + hatchRate(draft) * HOURS);
  if (people.hatch < 1 - EPSILON || draft.res.alloy < DRONE_COST) return;
  draft.res.alloy -= DRONE_COST;
  ledger?.push({ id: 'alloy', type: 'hive', amount: -DRONE_COST });
  people.staff += 1;
  people.hatch = 0;
}

export const toggleBreeding = (state) => ({ ...state, people: { ...state.people, breed: !state.people.breed } });
