import { createRng } from './rng.js';

// Die Ringwelt: ein Streifen aus Segmenten, der sich in y-Richtung zum Ring schließt.
// Jedes Segment entsteht nur aus Seed und eigener Nummer, nie aus seinen Nachbarn.
// Dadurch kann der Ring wachsen, ohne dass sich Bestehendes ändert.

export const SEGMENT = { w: 64, h: 120 };
export const SECTOR = { w: 32, h: 40 };
/** Offline hat der Ring immer diese fünf Segmente. */
export const SOLO_SEGMENTS = [0, 1, 2, 3, 4];
const HOMES_PER_SEGMENT = 4;
/** Größtes Baufeld: Hier liegen nie Ziele und nur die eigene Zufahrt. */
export const MAX_PLOT = { x: 6, y: 6, w: 20, h: 28 };

export const TERRAIN_TYPES = ['ground', 'rock', 'crystal', 'water', 'ruin', 'road'];
const GROUND = 0;
const ROAD = TERRAIN_TYPES.indexOf('road');

/** Zwei von sechs Sektoren sind neutral: Zeile 1 rechts und Zeile 2 links. */
export function isNeutralSector(col, row) {
  return (row % 3 === 1 && col === 1) || (row % 3 === 2 && col === 0);
}

// Flecken je Segment: Geländeart, Anzahl, Kacheln pro Fleck.
const PATCHES = [
  { t: 'water', count: 12, size: 40 },
  { t: 'rock', count: 22, size: 14 },
  { t: 'crystal', count: 18, size: 6 },
  { t: 'ruin', count: 14, size: 1 },
];
const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
// Die drei Spuren: möglicher x-Bereich je Kreuzung, feste Plätze an der Segmentgrenze.
const LANES = [1, 30, 59];
const LANE_SPREAD = 4;
const SEAM_X = [3, 31, 60];
const BOUNDARY = 2;
const SITE_GAP = 8;

const HOME_SITES = ['ruins', 'nest', 'wreck'];
const NEUTRAL_SITES = ['position', 'position', 'spot', 'spot', 'spot', 'spot', 'nest', 'wreck'];

function hash(seed, id) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(id + 1, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

function placeTerrain(rng, terrain) {
  const { w, h } = SEGMENT;
  const keep = new Uint8Array(w * h);
  // Startbaufelder und die Segmentgrenze bleiben frei.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      for (let y = 12; y < 28; y++) {
        for (let x = 10; x < 22; x++) keep[(row * SECTOR.h + y) * w + col * SECTOR.w + x] = 1;
      }
    }
  }
  for (let y = 0; y < BOUNDARY; y++) {
    keep.fill(1, y * w, (y + 1) * w);
    keep.fill(1, (h - 1 - y) * w, (h - y) * w);
  }
  const free = (x, y) => x >= 0 && x < w && y >= 0 && y < h && !keep[y * w + x] && terrain[y * w + x] === GROUND;

  for (const { t, count, size } of PATCHES) {
    const value = TERRAIN_TYPES.indexOf(t);
    for (let patch = 0; patch < count; patch++) {
      let x;
      let y;
      do {
        x = rng.int(w);
        y = rng.int(h);
      } while (!free(x, y));
      terrain[y * w + x] = value;
      const cells = [[x, y]];
      for (let tries = 0; cells.length < size && tries < size * 8; tries++) {
        const [cx, cy] = cells[rng.int(cells.length)];
        const [dx, dy] = STEPS[rng.int(STEPS.length)];
        if (!free(cx + dx, cy + dy)) continue;
        terrain[(cy + dy) * w + cx + dx] = value;
        cells.push([cx + dx, cy + dy]);
      }
    }
  }
}

/** Malt eine Straße mit einem Knick in der Mitte und gibt ihre Länge zurück. */
function paintRoad(terrain, a, b, horizontalFirst) {
  let { x, y } = a;
  const dx = b.x - x;
  const dy = b.y - y;
  const paint = () => {
    if (y < SEGMENT.h) terrain[y * SEGMENT.w + x] = ROAD;
  };
  const go = (sx, sy, steps) => {
    for (let i = 0; i < steps; i++) {
      x += sx;
      y += sy;
      paint();
    }
  };
  paint();
  const bend = Math.trunc((horizontalFirst ? dx : dy) / 2);
  if (horizontalFirst) {
    go(Math.sign(dx), 0, Math.abs(bend));
    go(0, Math.sign(dy), Math.abs(dy));
    go(Math.sign(dx), 0, Math.abs(dx - bend));
  } else {
    go(0, Math.sign(dy), Math.abs(bend));
    go(Math.sign(dx), 0, Math.abs(dx));
    go(0, Math.sign(dy), Math.abs(dy - bend));
  }
  return Math.abs(dx) + Math.abs(dy);
}

/**
 * Straßennetz eines Segments: je Sektorzeile eine Reihe Kreuzungen (oben) und eine Reihe
 * Zufahrten (Mitte), dann die sechs Sektormitten. Eine Kante mit "next" führt ins nächste Segment.
 */
function placeRoads(rng, terrain) {
  const nodes = [];
  const edges = [];
  for (let row = 0; row < 3; row++) {
    for (const kind of ['cross', 'gate']) {
      for (let lane = 0; lane < 3; lane++) {
        const seam = row === 0 && kind === 'cross';
        nodes.push({
          kind,
          x: seam ? SEAM_X[lane] : LANES[lane] + rng.int(LANE_SPREAD),
          y: seam ? 0 : kind === 'gate' ? row * SECTOR.h + 20 : row * SECTOR.h - 3 + rng.int(7),
        });
      }
    }
  }
  const link = (a, b, horizontalFirst) =>
    edges.push({ a, b, across: horizontalFirst, length: paintRoad(terrain, nodes[a], nodes[b], horizontalFirst) });
  for (let row = 0; row < 3; row++) {
    const first = row * 6;
    for (let lane = 0; lane < 3; lane++) {
      link(first + lane, first + 3 + lane, false);
      if (row < 2) link(first + 3 + lane, first + 6 + lane, false);
      else {
        const end = { x: SEAM_X[lane], y: SEGMENT.h };
        edges.push({ a: first + 3 + lane, next: lane, across: false, length: paintRoad(terrain, nodes[first + 3 + lane], end, false) });
      }
    }
    link(first, first + 1, true);
    link(first + 1, first + 2, true);
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const i = nodes.length;
      const kind = isNeutralSector(col, row) ? 'hub' : 'home';
      nodes.push({ kind, x: col * SECTOR.w + 16, y: row * SECTOR.h + 20, col, row });
      link(i, row * 6 + 3 + col, true);
      link(i, row * 6 + 4 + col, true);
    }
  }
  return { nodes, edges };
}

/** Ziele sind 2 × 2 Kacheln groß und liegen neben den Straßen, der Boss in der Sektormitte. */
function placeSites(rng, terrain) {
  const { w, h } = SEGMENT;
  const sites = [];
  const nearRoad = (x, y) => {
    for (let dy = -1; dy < 3; dy++) {
      for (let dx = -1; dx < 3; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx >= 0 && tx < w && ty >= 0 && ty < h && terrain[ty * w + tx] === ROAD) return true;
      }
    }
    return false;
  };
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const neutral = isNeutralSector(col, row);
      const left = col * SECTOR.w;
      const top = row * SECTOR.h;
      const plot = { x: left + MAX_PLOT.x, y: top + MAX_PLOT.y };
      const here = neutral ? [{ kind: 'boss', x: left + 15, y: top + 19 }] : [];
      const free = (x, y) =>
        (neutral ||
          !(x + 2 > plot.x && x < plot.x + MAX_PLOT.w && y + 2 > plot.y && y < plot.y + MAX_PLOT.h)) &&
        here.every((o) => Math.abs(o.x - x) + Math.abs(o.y - y) >= SITE_GAP) &&
        !nearRoad(x, y);
      for (const kind of neutral ? NEUTRAL_SITES : HOME_SITES) {
        let x;
        let y;
        do {
          x = left + 1 + rng.int(SECTOR.w - 3);
          y = top + 1 + rng.int(SECTOR.h - 3);
        } while (!free(x, y));
        here.push({ kind, x, y });
      }
      for (const site of here) {
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) terrain[(site.y + dy) * w + site.x + dx] = GROUND;
        }
        sites.push({ ...site, col, row });
      }
    }
  }
  return sites;
}

/** Ein Segment in eigenen Koordinaten. terrain enthält Indizes in TERRAIN_TYPES. */
export function createSegment(seed, id) {
  const rng = createRng(hash(seed, id));
  const terrain = new Uint8Array(SEGMENT.w * SEGMENT.h);
  placeTerrain(rng, terrain);
  const { nodes, edges } = placeRoads(rng, terrain);
  const sites = placeSites(rng, terrain);
  return { id, terrain, nodes, edges, sites };
}

/** Setzt die Segmente in der gegebenen Reihenfolge zum Ring zusammen. */
export function createWorld(seed, segmentIds) {
  const h = segmentIds.length * SEGMENT.h;
  const terrain = new Uint8Array(SEGMENT.w * h);
  const nodes = [];
  const edges = [];
  const sites = [];
  const homes = [];
  const segments = segmentIds.map((id) => createSegment(seed, id));
  segments.forEach((segment, i) => {
    const top = i * SEGMENT.h;
    const next = segmentIds[(i + 1) % segmentIds.length];
    terrain.set(segment.terrain, top * SEGMENT.w);
    segment.nodes.forEach((node, n) => {
      const key = `${segment.id}:${n}`;
      nodes.push({ key, kind: node.kind, x: node.x, y: node.y + top });
      if (node.kind === 'home') {
        homes.push({ node: key, x: node.col * SECTOR.w, y: top + node.row * SECTOR.h });
      }
    });
    for (const edge of segment.edges) {
      const b = edge.next === undefined ? `${segment.id}:${edge.b}` : `${next}:${edge.next}`;
      edges.push({ a: `${segment.id}:${edge.a}`, b, length: edge.length, across: edge.across });
    }
    segment.sites.forEach((site, n) => {
      sites.push({ key: `${segment.id}:s${n}`, kind: site.kind, x: site.x, y: site.y + top });
    });
  });
  return { w: SEGMENT.w, h, segmentIds: [...segmentIds], terrain, nodes, edges, sites, homes };
}

/** Der eigene Heimatplatz, solange offline gespielt wird. */
export function homeIndex(seed, homeCount) {
  return (seed >>> 0) % homeCount;
}

/** Heimatplatz der eigenen Basis. Zählt nur die Startsegmente, damit ein neues Segment sie nicht verschiebt. */
export function ownHomeIndex(seed) {
  return homeIndex(seed, SOLO_SEGMENTS.length * HOMES_PER_SEGMENT);
}

export function wrapY(world, y) {
  return ((y % world.h) + world.h) % world.h;
}

/** Kürzester Abstand von a nach b über den Ring, mit Vorzeichen. */
export function deltaY(world, a, b) {
  const d = wrapY(world, b - a);
  return d > world.h / 2 ? d - world.h : d;
}

/** Weltposition der linken oberen Ecke des Baufelds, mittig im Heimatsektor. */
export function plotOrigin(world, home, base) {
  return {
    x: home.x + Math.floor((SECTOR.w - base.w) / 2),
    y: wrapY(world, home.y + Math.floor((SECTOR.h - base.h) / 2)),
  };
}

/** Kachel im Baufeld zu einer Weltkachel, sonst null. */
export function worldToBase(origin, base, world, x, y) {
  const bx = x - origin.x;
  const by = wrapY(world, y - origin.y);
  return bx >= 0 && bx < base.w && by < base.h ? { x: bx, y: by } : null;
}
