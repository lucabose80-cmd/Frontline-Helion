import { PROBE_COST, PROBE_MAX_SECONDS, PROBE_SECONDS } from './balance.js';
import { createSegment, ownHomeIndex, SECTOR, SEGMENT, SOLO_SEGMENTS, wrapY } from './ring.js';

// Die dunkle Karte: Ein Sektor heißt "segment:0..5" (Zeile × 2 + Spalte im Segment).
// Sonden decken einen Nachbarsektor nach dem anderen auf.

/** Die vier Heimatsektoren eines Segments, in der Reihenfolge der Heimatplätze. */
const HOME_SECTORS = [0, 1, 2, 5];
const sectorIndex = (x, y) => Math.floor(y / SECTOR.h) * 2 + Math.floor(x / SECTOR.w);

export function homeSector(seed) {
  const own = ownHomeIndex(seed);
  return `${SOLO_SEGMENTS[Math.floor(own / 4)]}:${HOME_SECTORS[own % 4]}`;
}

/** Der Sektor eines Orts aus 0.6.0 ("segment:nummer" Knoten oder "segment:snummer" Baupunkt). */
export function spotSector(seed, key) {
  const [segment, id] = key.split(':');
  const { nodes, sites } = createSegment(seed, Number(segment));
  const { x, y } = id.startsWith('s') ? sites[Number(id.slice(1))] : nodes[Number(id)];
  return `${segment}:${sectorIndex(x, y)}`;
}

export function sectorOf(world, x, y) {
  const row = wrapY(world, y);
  return `${world.segmentIds[Math.floor(row / SEGMENT.h)]}:${sectorIndex(x, row % SEGMENT.h)}`;
}

/** Lage eines Sektors in Weltkacheln. */
export function sectorRect(world, id) {
  const [segment, index] = id.split(':').map(Number);
  return {
    x: (index % 2) * SECTOR.w,
    y: world.segmentIds.indexOf(segment) * SEGMENT.h + Math.floor(index / 2) * SECTOR.h,
    w: SECTOR.w,
    h: SECTOR.h,
  };
}

export function allSectors(world) {
  return world.segmentIds.flatMap((segment) => [0, 1, 2, 3, 4, 5].map((index) => `${segment}:${index}`));
}

/** Angrenzende Sektoren: nur über eine Kante, nicht schräg; in y um den Ring. */
export function neighbourSectors(world, id) {
  const { x, y } = sectorRect(world, id);
  return [
    sectorOf(world, SECTOR.w - x, y),
    sectorOf(world, x, y - SECTOR.h),
    sectorOf(world, x, y + SECTOR.h),
  ];
}

export function isExplored(state, id) {
  return state.explored.includes(id);
}

export function probeCost(state) {
  return PROBE_COST * state.explored.length;
}

export function probeSeconds(state) {
  return Math.min(PROBE_MAX_SECONDS, PROBE_SECONDS * state.explored.length);
}

/** Warum keine Sonde starten kann: 'known', 'far', 'busy', 'cost' oder null. */
export function probeBlocker(state, world, sector) {
  if (isExplored(state, sector)) return 'known';
  if (!neighbourSectors(world, sector).some((id) => isExplored(state, id))) return 'far';
  if (state.probe) return 'busy';
  if (state.res.energy < probeCost(state)) return 'cost';
  return null;
}

export function startProbe(state, world, sector, now) {
  if (probeBlocker(state, world, sector)) return state;
  return {
    ...state,
    res: { ...state.res, energy: state.res.energy - probeCost(state) },
    probe: { sector, start: now, end: now + probeSeconds(state) * 1000 },
  };
}

/** Sonde zurückrufen: volle Rückgabe. */
export function cancelProbe(state) {
  if (!state.probe) return state;
  return { ...state, res: { ...state.res, energy: state.res.energy + probeCost(state) }, probe: null };
}

/** Kommt die Sonde bis time an, ist ihr Sektor erkundet. Verändert nur draft selbst. */
export function finishProbe(draft, time) {
  if (!draft.probe || draft.probe.end > time) return;
  if (!draft.explored.includes(draft.probe.sector)) draft.explored = [...draft.explored, draft.probe.sector];
  draft.probe = null;
}
