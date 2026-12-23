import { BASE_SIGHT, PROBE_SECONDS_PER_TILE, PROBE_SIGHT, ROAD_SIGHT, STATION_SIGHT, OUTPOST_SIGHT, OUTPOST_SIZE, TOWER_SIGHT } from './balance.js';
import { aiSlots } from './ai.js';
import { createWorld, deltaY, ownHomeIndex, plotOrigin, SEGMENT, SOLO_SEGMENTS, wrapY } from './ring.js';
import { pointAlong } from './route.js';
import { BASE_HEIGHT, BASE_WIDTH } from './terrain.js';

// Die einzige Stelle, die über Sicht entscheidet. Drei Stufen: unerforscht, gesehen (bleibt auf dem
// letzten Stand) und in Sicht. Gemerkt wird je Kachel, ob sie einmal gesehen wurde:
// state.known = { [segment]: 7.680 Bits als Base64 }.

const BYTES = (SEGMENT.w * SEGMENT.h) / 8;

const worlds = new Map();
/** Die Welt eines Seeds, für die Regeln immer mit den Startsegmenten. */
export function worldFor(seed) {
  let world = worlds.get(seed);
  if (!world) {
    if (worlds.size >= 8) worlds.delete(worlds.keys().next().value);
    worlds.set(seed, (world = createWorld(seed, SOLO_SEGMENTS)));
  }
  return world;
}

/** Baufeld an einem Heimatplatz als Rechteck in Weltkacheln. */
export function plotRect(world, index) {
  const size = { w: BASE_WIDTH, h: BASE_HEIGHT };
  return { ...plotOrigin(world, world.homes[index], size), ...size };
}

export const homePlot = (state, world) => plotRect(world, ownHomeIndex(state.seed));

/** Die Heimatplätze der KI-Basen. */
export const aiHomes = (seed) => aiSlots(ownHomeIndex(seed), SOLO_SEGMENTS.length * 4);

export const baseSight = () => BASE_SIGHT;
export const probeSight = () => PROBE_SIGHT;

/** Abstand eines Rechtecks (ein Punkt ist eines ohne Breite) zu einem anderen, in y um den Ring. */
export function distance(world, a, b) {
  const [aw, ah, bw, bh] = [a.w ?? 0, a.h ?? 0, b.w ?? 0, b.h ?? 0];
  const dx = Math.max(a.x - b.x - bw, b.x - a.x - aw, 0);
  const dy = Math.max(Math.abs(deltaY(world, a.y + ah / 2, b.y + bh / 2)) - (ah + bh) / 2, 0);
  return Math.sqrt(dx * dx + dy * dy);
}

const toText = (bytes) => btoa(String.fromCharCode(...bytes));

const decoded = new Map();
function bytesOf(text) {
  let bytes = decoded.get(text);
  if (!bytes) {
    bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    remember(text, bytes);
  }
  return bytes;
}
function remember(text, bytes) {
  if (decoded.size >= 64) decoded.delete(decoded.keys().next().value);
  decoded.set(text, bytes);
}

/** Wurde die Kachel unter (x, y) einmal gesehen? */
export function isKnown(state, world, x, y) {
  const col = Math.floor(x);
  if (col < 0 || col >= world.w) return false;
  const row = wrapY(world, Math.floor(y));
  const text = state.known[world.segmentIds[Math.floor(row / SEGMENT.h)]];
  if (!text) return false;
  const i = (row % SEGMENT.h) * SEGMENT.w + col;
  return (bytesOf(text)[i >> 3] & (1 << (i & 7))) !== 0;
}

/** Setzt Kacheln als gesehen. tiles: Aufzählung von [x, y]. Gibt known zurück, neu nur bei Änderung. */
function mark(known, world, tiles) {
  const changed = new Map();
  for (const [x, y] of tiles) {
    if (x < 0 || x >= world.w) continue;
    const row = wrapY(world, y);
    const segment = world.segmentIds[Math.floor(row / SEGMENT.h)];
    const i = (row % SEGMENT.h) * SEGMENT.w + x;
    let bytes = changed.get(segment);
    if (!bytes) {
      bytes = known[segment] ? bytesOf(known[segment]) : new Uint8Array(BYTES);
      if (bytes[i >> 3] & (1 << (i & 7))) continue;
      changed.set(segment, (bytes = bytes.slice()));
    }
    bytes[i >> 3] |= 1 << (i & 7);
  }
  if (!changed.size) return known;
  const next = { ...known };
  for (const [segment, bytes] of changed) {
    const text = toText(bytes);
    remember(text, bytes);
    next[segment] = text;
  }
  return next;
}

/** Alle Kacheln, deren Mitte höchstens r vom Rechteck area entfernt ist. */
function* tilesWithin(world, area, r) {
  const [w, h] = [area.w ?? 0, area.h ?? 0];
  for (let y = Math.floor(area.y - r); y <= area.y + h + r; y++) {
    for (let x = Math.floor(area.x - r); x <= area.x + w + r; x++) {
      if (distance(world, area, { x: x + 0.5, y: y + 0.5 }) <= r) yield [x, y];
    }
  }
}

/** Alles im Umkreis einer Quelle gilt als gesehen. */
export function reveal(known, world, { r, ...area }) {
  return mark(known, world, tilesWithin(world, area, r));
}

/** Ganze Rechtecke als gesehen (Übernahme alter Stände, Test-Modus). */
export function revealRect(known, world, rect) {
  return mark(known, world, tilesWithin(world, rect, 0));
}

const roadRects = new WeakMap();
/** Straßenkacheln zu waagerechten Stücken zusammengefasst, damit es wenige Sichtquellen bleiben. */
function roadSight(world, roads) {
  let rects = roadRects.get(roads);
  if (!rects) {
    rects = [];
    for (const [segment, tiles] of Object.entries(roads)) {
      const top = world.segmentIds.indexOf(Number(segment)) * SEGMENT.h;
      for (const tile of tiles) {
        const x = tile % SEGMENT.w;
        const y = top + Math.floor(tile / SEGMENT.w);
        const last = rects[rects.length - 1];
        if (last && last.y === y && last.x + last.w === x) last.w++;
        else rects.push({ x, y, w: 1, h: 1, r: ROAD_SIGHT });
      }
    }
    roadRects.set(roads, rects);
  }
  return rects;
}

/** Was gerade Sicht gibt: [{ x, y, w, h, r }]. Spätere Stände tragen sich hier ein. */
export function sightSources(state, world, now) {
  const probes = state.probes.map((probe) => {
    const at = pointAlong(probe.points, (now - probe.start) / (PROBE_SECONDS_PER_TILE * 1000));
    return { x: at.x, y: at.y, w: 0, h: 0, r: probeSight(state) };
  });
  const stations = (state.stations ?? [])
    // Die eigene Baustelle sieht man immer, mehr erst, wenn die Station steht.
    .map(({ x, y, lvl }) => ({ x, y, w: 3, h: 3, r: lvl > 0 ? STATION_SIGHT : 1 }));
  const outposts = (state.outposts ?? []).map(({ x, y, w, h }) => ({ x, y, w, h, r: OUTPOST_SIGHT }));
  const towers = (state.roadTowers ?? []).map(({ seg, tile }) => ({
    x: tile % world.w,
    y: world.segmentIds.indexOf(seg) * SEGMENT.h + Math.floor(tile / world.w),
    w: 1,
    h: 1,
    r: TOWER_SIGHT,
  }));
  // Die Baustelle eines Außenpostens.
  const sites = (state.works ?? [])
    .filter((w) => w.kind === 'found')
    .map(({ x, y }) => ({ x, y, w: OUTPOST_SIZE, h: OUTPOST_SIZE, r: 1 }));
  return [{ ...homePlot(state, world), r: baseSight(state) }, ...outposts, ...sites, ...stations, ...towers, ...roadSight(world, state.roads ?? {}), ...probes];
}

export function inSight(state, world, x, y, now) {
  return sightSources(state, world, now).some((source) => distance(world, source, { x, y }) <= source.r);
}

/** Berührt ein Sichtkreis das Rechteck (z. B. ein Baufeld)? */
export function rectInSight(state, world, rect, now) {
  return sightSources(state, world, now).some((source) => distance(world, source, rect) <= source.r);
}

/** Wann die KI-Basis an diesem Heimatplatz zuletzt zu sehen war, oder null. */
export function lastSeen(state, homeIndex) {
  return state.seen[homeIndex] ?? null;
}

/** Merkt in draft.seen, welche KI-Basen die Quelle zur Zeit time sieht. */
export function markSeen(draft, world, { r, ...area }, time) {
  for (const index of aiHomes(draft.seed)) {
    if ((draft.seen[index] ?? -Infinity) >= time) continue;
    if (distance(world, area, plotRect(world, index)) <= r) draft.seen = { ...draft.seen, [index]: time };
  }
}
