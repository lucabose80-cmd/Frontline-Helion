import { flood } from './paths.js';
import { createSegment, isNeutralSector, MAX_PLOT, SECTOR, SEGMENT, TERRAIN_TYPES } from './ring.js';
import { createRng } from './rng.js';

// Fundstellen: Titan an den Bergen, Helium-3 im offenen Land, je 3 × 3 Kacheln. Eigener Zufall je
// Segment, Gelände und Ziele bleiben, wo sie sind.

export const LODE_SIZE = 3;
/** Ab so vielen zusammenhängenden Kacheln Fels oder Kristall ist es ein Berg. */
const MOUNTAIN = 12;
/** Abstand zu Zielen und zu anderen Fundstellen. */
const SITE_GAP = 2;
const LODE_GAP = 4;
const SALT = 0x74e7;

const isRock = (value) => TERRAIN_TYPES[value] === 'rock' || TERRAIN_TYPES[value] === 'crystal';

/** Kacheln (y × Breite + x) aller Berge im Segment. */
export function mountainTiles(terrain) {
  const { w, h } = SEGMENT;
  const done = new Uint8Array(w * h);
  const out = [];
  for (let i = 0; i < w * h; i++) {
    if (done[i] || !isRock(terrain[i])) continue;
    const group = [i];
    done[i] = 1;
    for (let n = 0; n < group.length; n++) {
      const x = group[n] % w;
      const y = (group[n] - x) / w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const j = ny * w + nx;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h || done[j] || !isRock(terrain[j])) continue;
        done[j] = 1;
        group.push(j);
      }
    }
    if (group.length >= MOUNTAIN) out.push(...group);
  }
  return out;
}

/** Die Fundstellen eines Segments in Segmentkoordinaten: { kind, rich, x, y }. */
export function segmentLodes(seed, segmentId) {
  const { w } = SEGMENT;
  const { terrain, sites } = createSegment(seed, segmentId);
  const rng = createRng((Math.imul(seed ^ SALT, 0x85ebca6b) ^ Math.imul(segmentId + 1, 0xc2b2ae35)) >>> 0);
  const { cost: toMountain } = flood({ w, h: SEGMENT.h, terrain }, mountainTiles(terrain), null, {
    costs: TERRAIN_TYPES.map(() => 1),
  });
  const lodes = [];

  /** Freier Boden, mit Abstand zu Zielen und Fundstellen. Gibt die Entfernung zum Berg zurück. */
  function spot(x, y) {
    if (sites.some((s) => x < s.x + 2 + SITE_GAP && x + 3 > s.x - SITE_GAP && y < s.y + 2 + SITE_GAP && y + 3 > s.y - SITE_GAP)) return null;
    if (lodes.some((l) => x < l.x + 3 + LODE_GAP && x + 3 > l.x - LODE_GAP && y < l.y + 3 + LODE_GAP && y + 3 > l.y - LODE_GAP)) return null;
    let near = Infinity;
    for (let dy = 0; dy < LODE_SIZE; dy++) {
      for (let dx = 0; dx < LODE_SIZE; dx++) {
        const i = (y + dy) * w + x + dx;
        if (TERRAIN_TYPES[terrain[i]] !== 'ground') return null;
        near = Math.min(near, toMountain[i]);
      }
    }
    return near;
  }

  function place(col, row, kind, rich, neutral) {
    const [left, top] = [col * SECTOR.w, row * SECTOR.h];
    const plot = { x: left + MAX_PLOT.x, y: top + MAX_PLOT.y };
    let found = [];
    for (let y = top + 1; y < top + SECTOR.h - 4; y++) {
      for (let x = left + 1; x < left + SECTOR.w - 4; x++) {
        if (!neutral && x + 3 > plot.x - 1 && x < plot.x + MAX_PLOT.w + 1 && y + 3 > plot.y - 1 && y < plot.y + MAX_PLOT.h + 1) continue;
        const near = spot(x, y);
        if (near !== null) found.push({ x, y, near });
      }
    }
    if (!found.length) return;
    if (kind === 'helium') {
      const open = found.filter((c) => c.near > 4);
      if (open.length) found = open;
    } else {
      // Am nächsten Berg: unter den nächsten Stellen wird gewürfelt.
      found.sort((a, b) => a.near - b.near || a.y - b.y || a.x - b.x);
      const limit = Math.max(neutral ? 2 : 4, found[0].near);
      found = found.filter((c) => c.near <= limit);
    }
    const { x, y } = found[rng.int(found.length)];
    lodes.push({ kind, rich, x, y });
  }

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      if (isNeutralSector(col, row)) {
        place(col, row, 'titan', true, true);
        place(col, row, 'helium', false, true);
        place(col, row, 'helium', false, true);
      } else place(col, row, 'titan', false, false);
    }
  }
  return lodes;
}

const cache = new WeakMap();

/** Alle Fundstellen der Welt: { key, kind, rich, x, y } in Weltkacheln. Je Welt und Seed gemerkt. */
export function lodesOf(world, seed) {
  let bySeed = cache.get(world);
  if (!bySeed) cache.set(world, (bySeed = new Map()));
  let list = bySeed.get(seed);
  if (!list) {
    list = world.segmentIds.flatMap((id, n) =>
      segmentLodes(seed, id).map((lode, i) => ({ ...lode, key: `${id}:l${i}`, y: lode.y + n * SEGMENT.h })),
    );
    bySeed.set(seed, list);
  }
  return list;
}

export const lodeByKey = (world, seed, key) => lodesOf(world, seed).find((l) => l.key === key);
