import { BUILDINGS } from '../game/buildings.js';
import { SEGMENT, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { drawTerrain } from './drawBase.js';
import { ROCKS, spriteOf } from './groundArt.js';

// Der Boden: Erde, Ufer, Wasser und Felsen der Welt, dazu die Bodenplatten unter Basen und Außenposten.
// Alles wird einmal in Blöcke gemalt und dann nur noch kopiert. Jeder Punkt hängt nur von seiner Stelle in
// der Welt ab, deshalb passen die Blöcke nahtlos aneinander, auch über das Ende des Rings.

/** Grafik-Pixel je Kachel, wie bei den Gebäuden. */
export const GROUND_PIXELS = 16;
/** Weit herausgezoomt und auf dem Ring. */
export const FAR_PIXELS = 4;
const CHUNK = 16; // Kacheln je Block
const MAX_CHUNKS = 80;
/** So viele Kacheln ragen Felsen und Kristalle höchstens über ihre eigene hinaus. */
const OVERHANG = 2;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

function hash(x, y, salt = 0) {
  let h = Math.imul(x + 374761, 0x85ebca6b) ^ Math.imul(y + 668265, 0xc2b2ae35) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Weiches Rauschen von 0 bis 1 als Feld aus size × size Werten, das sich nahtlos wiederholt. */
function noiseField(size, cells, salt) {
  const out = new Float32Array(size * size);
  let share = 0.55;
  cells.forEach((cell, n) => {
    const count = size / cell;
    for (let y = 0; y < size; y++) {
      const iy = Math.floor(y / cell);
      const fy = smooth(y / cell - iy);
      for (let x = 0; x < size; x++) {
        const ix = Math.floor(x / cell);
        const fx = smooth(x / cell - ix);
        const at = (dx, dy) => hash((ix + dx) % count, (iy + dy) % count, salt + n);
        const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
        const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
        out[y * size + x] += (top + (bottom - top) * fy) * share;
      }
    }
    share = n ? 0.15 : 0.3;
  });
  return out;
}

// Die Kantenlängen teilen ein Segment (1920 Grafik-Pixel) glatt, und sie wiederholen sich verschieden schnell.
let fields = null;
const noises = () =>
  (fields ??= { soil: noiseField(240, [24, 12, 6], 10), dust: noiseField(320, [80, 40, 20], 20), crack: noiseField(192, [24, 12, 6], 30) });

const rgb = (hex) => (255 << 24) | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16);
const tones = (...list) => list.map(rgb);

const SOIL = tones('#141a2b', '#192133', '#1f2940', '#27324a', '#303b52');
const DUST = tones('#1b1b2e', '#232238', '#2c2941', '#37324c', '#433c57');
const SHORE = tones('#302d42', '#454055', '#5f5867');
const FOAM = rgb('#8fc4cc');
const RIPPLE = rgb('#6fbcd0');
const SEA = tones('#4aa6bd', '#2f8db4', '#1f74a6', '#175788', '#11406c');
const CRACK = rgb('#0c111d');
const [CRACK_SOIL, CRACK_DUST] = tones('#3d4963', '#5a4d63');

/** Der Ton aus list zum Wert v (0 bis 1), an den Grenzen gerastert. */
const tone = (list, v, raster) => list[Math.max(0, Math.min(list.length - 1, Math.floor(v * list.length + raster * 0.55)))];

/**
 * Bodenplatten je Fraktion: tones von dunkel nach hell, seam und edge (Fuge und Lichtkante), mark (Punkt auf
 * jeder Kachelecke, daran sieht man das Raster). cut(x, y): 1 Fuge, 2 Lichtkante, sonst 0. x und y sind
 * Grafik-Pixel ab der Ecke des Baufelds.
 */
export const PLATES = {
  // Große helle Platten, zwei Kacheln breit.
  aurora: {
    tones: tones('#1f2a3f', '#243048', '#2a3751'), seam: rgb('#121927'), edge: rgb('#34435f'), mark: rgb('#4d6288'), size: 32,
    cut: (x, y) => (x % 32 === 0 || y % 32 === 0 ? 1 : x % 32 === 1 || y % 32 === 1 ? 2 : 0),
  },
  // Gelochte Laufbleche, dicht an dicht.
  ferron: {
    tones: tones('#262229', '#2d282e', '#352f34'), seam: rgb('#151217'), edge: rgb('#433a3c'), mark: rgb('#7a3530'), size: 16,
    cut: (x, y) => (x % 16 === 0 || y % 16 === 0 || (x % 4 === 2 && (y + (((x >> 2) & 1) << 1)) % 4 === 2) ? 1 : y % 16 === 1 ? 2 : 0),
  },
  // Versetzte dunkle Steinplatten.
  vanta: {
    tones: tones('#171520', '#1c1a27', '#22202f'), seam: rgb('#0c0b12'), edge: rgb('#322d43'), mark: rgb('#6a4fb0'), size: 16,
    cut: (x, y) => {
      const across = x + (((y >> 3) & 1) << 3);
      return y % 8 === 0 || across % 16 === 0 ? 1 : y % 8 === 1 ? 2 : 0;
    },
  },
  // Gegossener Beton mit tiefen Fugen.
  kael: {
    tones: tones('#262b26', '#2d332c', '#353c33'), seam: rgb('#141813'), edge: rgb('#454d3f'), mark: rgb('#8a5a24'), size: 32,
    cut: (x, y) => {
      const [a, b] = [x % 32, y % 32];
      return a < 2 || b < 2 ? 1 : a === 2 || b === 2 ? 2 : 0;
    },
  },
};

/** Außenposten sind eine Spur heller, damit sie sich vom Gelände abheben. */
const lighter = (color) => {
  const up = (shift) => Math.min(255, Math.round(((color >>> shift) & 255) * 1.22 + 4)) << shift;
  return (255 << 24) | up(16) | up(8) | up(0);
};
const POST_PLATES = Object.fromEntries(
  Object.entries(PLATES).map(([look, plate]) => [
    look,
    { ...plate, tones: plate.tones.map(lighter), edge: lighter(plate.edge), mark: lighter(plate.mark) },
  ]),
);

/**
 * Malt w × h Kacheln ab (left, top) als Farbwerte. typeAt(x, y): Gelände einer Kachel, px: Pixel je Kachel,
 * plate: Bodenplatten statt Erde, rim: ringsum so viele Kacheln ohne Platten. Ufer und Ränder laufen weich
 * über die Kachelgrenzen.
 */
export function groundPixels({ typeAt, left, top, w, h, px = GROUND_PIXELS, plate = null, rim = 0 }) {
  const { soil, dust, crack } = noises();
  const out = new Uint32Array(w * px * h * px);
  const step = GROUND_PIXELS / px;
  // Eine Kachel Rand ringsum. 1: Wasser, 2: anderes Gelände, auf dem man nicht bauen kann.
  const around = new Uint8Array((w + 2) * (h + 2));
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      const type = typeAt(left + x, top + y);
      around[(y + 1) * (w + 2) + x + 1] = type === 'water' ? 1 : type === 'ground' ? 0 : 2;
    }
  }
  const kind = (x, y) => around[(y + 1) * (w + 2) + x + 1];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const plated = plate && tx >= rim && ty >= rim && tx < w - rim && ty < h - rim;
      let wet = false;
      let wild = false;
      for (let dy = -1; dy < 2; dy++) {
        for (let dx = -1; dx < 2; dx++) {
          const k = kind(tx + dx, ty + dy);
          if (k === 1) wet = true;
          if (k) wild = true;
        }
      }
      for (let j = 0; j < px; j++) {
        // Stelle in der Welt in Grafik-Pixeln, immer ab 0, damit sich nichts verschiebt.
        const gy = (top + ty) * GROUND_PIXELS + Math.floor((j + 0.5) * step);
        for (let i = 0; i < px; i++) {
          const gx = (left + tx) * GROUND_PIXELS + Math.floor((i + 0.5) * step);
          const dither = BAYER[(Math.floor(gy / step) & 3) * 4 + (Math.floor(gx / step) & 3)];
          const raster = px === GROUND_PIXELS ? dither : 0;
          const v = soil[(gy % 240) * 240 + (gx % 240)];
          let water = 0;
          let nature = 0;
          if (wild) {
            // Anteil von Wasser und Wildnis zwischen den vier nächsten Kachelmitten, vom Rauschen verbogen.
            const [fx, fy] = [(i + 0.5) / px - 0.5, (j + 0.5) / px - 0.5];
            const [ax, ay] = [fx < 0 ? tx - 1 : tx, fy < 0 ? ty - 1 : ty];
            const [ux, uy] = [fx < 0 ? fx + 1 : fx, fy < 0 ? fy + 1 : fy];
            const [a, b, c, d] = [kind(ax, ay), kind(ax + 1, ay), kind(ax, ay + 1), kind(ax + 1, ay + 1)];
            const blend = (n, m, o, p) => ((n ? 1 - ux : 0) + (m ? ux : 0)) * (1 - uy) + ((o ? 1 - ux : 0) + (p ? ux : 0)) * uy;
            const bend = (soil[((gy + 97) % 240) * 240 + ((gx + 53) % 240)] - 0.5) * 0.5;
            if (wet) water = blend(a === 1, b === 1, c === 1, d === 1) + bend;
            nature = blend(a, b, c, d) + bend;
            if (plated) {
              // Neben Bodenplatten bleiben Ufer und Erde auf ihrer eigenen Kachel, sonst sieht ein Bauplatz nass aus.
              water -= 0.28 + bend / 2;
              nature -= 0.12 + bend / 2;
            }
          }
          let color;
          if (water > 0.4) {
            color = water < 0.45 ? FOAM : tone(SEA, Math.min(0.99, (water - 0.4) * 1.7), raster);
            if (water > 0.52 && gy % 5 === 0 && soil[((gy * 3) % 240) * 240 + ((gx + gy * 7) % 240)] > 0.6) color = RIPPLE;
          } else if (water > 0.24) color = tone(SHORE, (water - 0.24) * 6, raster);
          else if (plated && nature < 0.4) {
            const [x, y] = [(tx - rim) * GROUND_PIXELS + Math.floor((i + 0.5) * step), (ty - rim) * GROUND_PIXELS + Math.floor((j + 0.5) * step)];
            const cut = nature > 0.33 ? 1 : plate.cut(x, y);
            const cell = hash(Math.floor(x / plate.size), Math.floor(y / plate.size), 9);
            color = cut === 1 ? plate.seam : cut === 2 ? plate.edge : tone(plate.tones, 0.3 + cell * 0.35 + (v - 0.5) * 0.9, raster);
            const [cx, cy] = [(x + 3) % GROUND_PIXELS, (y + 3) % GROUND_PIXELS];
            if (cx < 6 && cy < 6 && (cx === 0 || cx === 5) && (cy === 0 || cy === 5)) color = plate.mark;
          } else {
            const dusty = dust[((gy >> 1) % 320) * 320 + ((gx >> 1) % 320)] + dither * 0.05 > 0.52;
            color = tone(dusty ? DUST : SOIL, (v - 0.22) * 1.55, raster);
            const split = Math.abs(crack[(gy % 192) * 192 + (gx % 192)] - 0.5);
            // Risse nur in trockenen Gegenden, sonst wird der Boden unruhig.
            if (px === GROUND_PIXELS && dust[((gy >> 1) % 320) * 320 + (((gx >> 1) + 160) % 320)] > 0.55) {
              if (split < 0.005) color = CRACK;
              else if (split < 0.011 && raster > -0.1) color = dusty ? CRACK_DUST : CRACK_SOIL;
            }
          }
          out[(ty * px + j) * w * px + tx * px + i] = color;
        }
      }
    }
  }
  return out;
}

/** Was auf einer Kachel steht. typeAt.tight(x, y), wenn es das gibt: Steht direkt daneben ein Bauwerk? Ergebnis: [{ art, x, y (Weltkacheln, linke obere Ecke des Bilds) }]. */
export function thingsOn(typeAt, x, y) {
  const type = typeAt(x, y);
  const pick = (n, salt) => Math.floor(hash(x, y, salt) * n);
  // Ein paar Pixel neben der Mitte, sonst stehen sie in Reih und Glied.
  const near = (dx, dy) => ({ x: x + dx + (pick(7, 12) - 3) / 16, y: y + dy + (pick(5, 13) - 2) / 16 });
  // Direkt neben einem Bauwerk nur die kleine Fassung, die nicht darunter ragt.
  const small = { rock: 'stein', crystal: 'splitter', ruin: 'truemmer' }[type];
  if (small && typeAt.tight?.(x, y)) return [{ art: `${small}${pick(ROCKS[small], 5)}`, x, y }];
  if (type === 'rock') {
    // Vier Felsen im Quadrat werden ein Berg. Nur an geraden Stellen, damit jeder Block dasselbe zeichnet.
    const [ax, ay] = [x - (x & 1), y - (y & 1)];
    if ([0, 1].every((dy) => [0, 1].every((dx) => typeAt(ax + dx, ay + dy) === 'rock' && !typeAt.tight?.(ax + dx, ay + dy)))) {
      return x === ax + 1 && y === ay + 1 ? [{ art: `berg${Math.floor(hash(ax, ay, 5) * ROCKS.berg)}`, x: ax - 0.125, y: ay - 0.375 }] : [];
    }
    return [{ art: `fels${pick(ROCKS.fels, 5)}`, ...near(-0.25, -0.375) }];
  }
  if (type === 'crystal') return [{ art: `kristall${pick(ROCKS.kristall, 6)}`, ...near(-0.25, -0.5) }];
  if (type === 'ruin') return [{ art: `ruine${pick(ROCKS.ruine, 7)}`, ...near(-0.25, -0.5) }];
  if (type !== 'ground') return [];
  // Freier Boden: hier und da Kiesel, Sträucher und Leuchtpflanzen, nie am Wasser.
  const roll = hash(x, y, 8);
  if (roll > 0.64 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => typeAt(x + dx, y + dy) === 'water')) return [];
  const art = roll < 0.5 ? `kiesel${pick(ROCKS.kiesel, 9)}` : roll < 0.57 ? `strauch${pick(ROCKS.strauch, 16)}` : 'leucht';
  return [{ art, x: x + pick(9, 10) / 16, y: y + pick(9, 11) / 16 }];
}

/** Weit weg: [helle Oberkante, Fläche, Fläche, dunkler Fuß]. */
const FAR_COLORS = {
  rock: ['#77819a', '#4d566c', '#3f475c', '#232a3b'],
  crystal: ['#e2baff', '#a86be0', '#8a4fd0', '#4d2f7a'],
  ruin: ['#a8966f', '#8a7a5c', '#6d5f49', '#3b3328'],
};

/** Felsen, Kristalle und alles andere, was in das Stück ragt. shown(x, y): nur, was auf diesen Kacheln steht. */
function drawThings(ctx, { typeAt, left, top, w, h, turn = (y) => y }, shown = () => true) {
  const px = GROUND_PIXELS;
  for (let y = top - 1; y < top + h + OVERHANG; y++) {
    // Hinter dem Ende des Rings steht dasselbe wie an seinem Anfang.
    const row = turn(y);
    for (let x = left - OVERHANG; x < left + w + OVERHANG; x++) {
      if (!shown(x, y)) continue;
      for (const thing of thingsOn(typeAt, x, row)) {
        ctx.drawImage(spriteOf(thing.art), Math.round((thing.x - left) * px), Math.round((thing.y + y - row - top) * px));
      }
    }
  }
}

/** Ein Bild mit Boden und allem, was darauf steht. Auf Bodenplatten (plate) liegen keine Kiesel und Pflanzen. */
function paint(area) {
  const { typeAt, left, top, w, h, px = GROUND_PIXELS, plate = null, rim = 0 } = area;
  const canvas = Object.assign(document.createElement('canvas'), { width: w * px, height: h * px });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w * px, h * px);
  new Uint32Array(image.data.buffer).set(groundPixels({ typeAt, left, top, w, h, px, plate, rim }));
  ctx.putImageData(image, 0, 0);
  if (px < GROUND_PIXELS) {
    // Zu klein für Bilder: Nachbarn gleicher Art wachsen zusammen, oben hell, unten dunkel, der Umriss ausgefranst.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const type = typeAt(left + x, top + y);
        const colors = FAR_COLORS[type];
        if (!colors) continue;
        const [up, down] = [typeAt(left + x, top + y - 1) === type, typeAt(left + x, top + y + 1) === type];
        for (let i = 0; i < px; i++) {
          const jag = hash((left + x) * px + i, top + y, 14);
          for (let j = 0; j < px; j++) {
            if ((!up && !j && jag < 0.45) || (!down && j === px - 1 && jag > 0.75)) continue;
            const lit = !up && j === (jag < 0.45 ? 1 : 0);
            ctx.fillStyle = colors[lit ? 0 : !down && j >= px - 2 ? 3 : hash((left + x) * px + i, (top + y) * px + j, 15) > 0.45 ? 1 : 2];
            ctx.fillRect(x * px + i, y * px + j, 1, 1);
          }
        }
      }
    }
    return canvas;
  }
  // Auf den Platten und dort, wo ringsum die Mauer steht, liegen keine Kiesel und Pflanzen.
  const paved = (x, y) => plate && x >= left + rim - 1 && y >= top + rim - 1 && x <= left + w - rim && y <= top + h - rim;
  drawThings(ctx, area, (x, y) => !paved(x, y) || typeAt(x, y) !== 'ground');
  return canvas;
}

/** Früheres Schachbrett zum Vergleich, nur im Test-Modus. */
let plain = false;
export const setPlainGround = (on) => {
  plain = on;
};
export const isPlainGround = () => plain;

function paintPlain(typeAt, left, top, w, h, px) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w * px, height: h * px });
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) drawTerrain(ctx, typeAt(left + x, top + y), x * px, y * px, px, left + x + top + y);
  return canvas;
}

/** Ist hier gebaut, sind Fels, Kristall und Ruine weggeräumt. Wasser bleibt, dort stehen Brücken und Pumpen. */
const cleared = (type) => (type === 'water' ? type : 'ground');

const AROUND = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy])).filter(([dx, dy]) => dx || dy);

/** Gelände der Welt, in y endlos. Neben dem Ring ist nichts, wo gebaut ist, steht nichts mehr herum. */
export const worldType = (world) => {
  const { built } = cacheOf(world);
  const has = (x, y) => x >= 0 && x < world.w && built.has(wrapY(world, y) * world.w + x);
  const typeAt = (x, y) => {
    if (x < 0 || x >= world.w) return 'ground';
    const type = TERRAIN_TYPES[world.terrain[wrapY(world, y) * world.w + x]];
    return has(x, y) ? cleared(type) : type;
  };
  typeAt.tight = (x, y) => AROUND.some(([dx, dy]) => has(x + dx, y + dy));
  return typeAt;
};

const caches = new WeakMap();
const cacheOf = (world) => {
  if (!caches.has(world)) caches.set(world, { chunks: new Map(), segments: new Map(), built: new Set(), version: 0 });
  return caches.get(world);
};

/** Weltkacheln, auf denen draußen gebaut ist. Betroffene Blöcke werden neu gemalt. */
export function setBuilt(world, tiles) {
  const cache = cacheOf(world);
  // Auch Bauten neben Fels und Kristall zählen: Dort wird der Nachbar kleiner.
  const wild = (x, y) => x >= 0 && x < world.w && !['ground', 'water'].includes(TERRAIN_TYPES[world.terrain[wrapY(world, y) * world.w + x]]);
  const next = new Set(tiles.filter((i) => [[0, 0], ...AROUND].some(([dx, dy]) => wild((i % world.w) + dx, Math.floor(i / world.w) + dy))));
  const changed = [...next].filter((i) => !cache.built.has(i)).concat([...cache.built].filter((i) => !next.has(i)));
  if (!changed.length) return;
  cache.built = next;
  cache.version++;
  for (const i of changed) {
    const [x, y] = [i % world.w, Math.floor(i / world.w)];
    // Felsen ragen in den Nachbarblock, und aus einem Berg werden wieder einzelne.
    for (const dy of [-OVERHANG, 0, OVERHANG]) {
      for (const dx of [-OVERHANG, 0, OVERHANG]) cache.chunks.delete(`${Math.floor((x + dx) / CHUNK)},${Math.floor(wrapY(world, y + dy) / CHUNK)}`);
    }
  }
}

/** Segment i als Bild mit 4 px je Kachel. Karte (weit) und Ring-Tab teilen sich diese. */
export function segmentImage(world, i) {
  const { segments } = cacheOf(world);
  const key = `${plain ? 'p' : ''}${i}`;
  if (!segments.has(key)) {
    const area = { typeAt: worldType(world), left: 0, top: i * SEGMENT.h, w: SEGMENT.w, h: SEGMENT.h, px: FAR_PIXELS };
    segments.set(key, plain ? paintPlain(area.typeAt, area.left, area.top, area.w, area.h, FAR_PIXELS) : paint(area));
  }
  return segments.get(key);
}

const keyOf = (cx, cy) => `${plain ? 'p' : ''}${cx},${cy}`;

/** Ist der Block schon gemalt? */
export const hasChunk = (world, cx, cy) => cacheOf(world).chunks.has(keyOf(cx, cy));

/** Block (cx, cy) der Welt, 16 × 16 Kacheln, unten kürzer, wo der Ring schließt. */
export function groundChunk(world, cx, cy) {
  const { chunks } = cacheOf(world);
  const key = keyOf(cx, cy);
  let canvas = chunks.get(key);
  if (canvas) chunks.delete(key);
  else {
    const [left, top] = [cx * CHUNK, cy * CHUNK];
    const [w, h] = [Math.min(CHUNK, world.w - left), Math.min(CHUNK, world.h - top)];
    canvas = plain ? paintPlain(worldType(world), left, top, w, h, GROUND_PIXELS) : paint({ typeAt: worldType(world), left, top, w, h, turn: (y) => wrapY(world, y) });
  }
  // Zuletzt benutzte stehen hinten, die ältesten fliegen raus.
  chunks.set(key, canvas);
  if (chunks.size > MAX_CHUNKS) chunks.delete(chunks.keys().next().value);
  return canvas;
}

/** Nur der Boden einer Weltkachel i, Mitte bei at. */
export function drawGroundTile(ctx, world, i, at, tile) {
  const [x, y] = [i % world.w, Math.floor(i / world.w)];
  const image = groundChunk(world, Math.floor(x / CHUNK), Math.floor(y / CHUNK));
  const px = GROUND_PIXELS;
  ctx.drawImage(image, (x % CHUNK) * px, (y % CHUNK) * px, px, px, at.x - tile / 2, at.y - tile / 2, tile, tile);
}

const floors = new WeakMap();

/** So viele Kacheln Erde ringsum gehören zum Bild eines Baufelds. */
export const RIM = 2;

/**
 * Boden eines Baufelds samt RIM Kacheln Erde ringsum: { image, over }. image trägt innen die Platten der
 * Fraktion, over nur, was über die Grenze ragt. Innen gilt das Gelände des Orts, außen das der Welt, so werden
 * Felsen, Kristalle und Seen an der Grenze nicht abgeschnitten. Unter Gebäuden steht nichts. origin: Ecke in der Welt, post: Außenposten.
 */
export function placeFloor(world, place, origin, look, post) {
  if (!floors.has(place.tiles)) floors.set(place.tiles, new Map());
  const images = floors.get(place.tiles);
  const taken = new Set();
  for (const b of place.buildings) {
    const { w, h } = BUILDINGS[b.type];
    for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) taken.add(y * place.w + x);
  }
  const wild = (i) => place.tiles[i].t !== cleared(place.tiles[i].t);
  const built = new Set([...taken].filter(wild));
  // Felsen und Kristalle direkt neben einem Gebäude.
  const beside = (x, y) => AROUND.some(([dx, dy]) => x + dx >= 0 && x + dx < place.w && taken.has((y + dy) * place.w + x + dx));
  const tight = new Set(place.tiles.flatMap((_, i) => (!taken.has(i) && wild(i) && beside(i % place.w, Math.floor(i / place.w)) ? [i] : [])));
  // Je Aussehen nur das neueste Bild: Es ändert sich, wenn auf Fels oder Kristall gebaut wird oder davor eine Straße.
  const key = `${look}/${post}`;
  const stamp = `${origin.x},${origin.y}/${cacheOf(world).version}/${[...built].sort((a, b) => a - b)}/${[...tight]}`;
  if (images.get(key)?.stamp !== stamp) {
    const outside = worldType(world);
    const inside = (x, y) => x >= origin.x && x < origin.x + place.w && wrapY(world, y - origin.y) < place.h;
    const typeAt = (x, y) => {
      if (!inside(x, y)) return outside(x, y);
      const i = wrapY(world, y - origin.y) * place.w + x - origin.x;
      return built.has(i) ? cleared(place.tiles[i].t) : place.tiles[i].t;
    };
    typeAt.tight = (x, y) => (inside(x, y) ? tight.has(wrapY(world, y - origin.y) * place.w + x - origin.x) : outside.tight(x, y));
    const [w, h] = [place.w + 2 * RIM, place.h + 2 * RIM];
    // Eine Runde weiter, damit oben am Ring nichts negativ wird.
    const area = { typeAt, left: origin.x - RIM, top: origin.y - RIM + world.h, w, h, rim: RIM, turn: (y) => wrapY(world, y) };
    const over = Object.assign(document.createElement('canvas'), { width: w * GROUND_PIXELS, height: h * GROUND_PIXELS });
    const near = (x, y) => [-2, -1, 0, 1, 2].some((dy) => [-2, -1, 0, 1, 2].some((dx) => inside(x + dx, y + dy) !== inside(x, y)));
    drawThings(over.getContext('2d'), area, (x, y) => near(x, y) && typeAt(x, y) !== 'ground');
    images.set(key, { stamp, image: paint({ ...area, plate: (post ? POST_PLATES : PLATES)[look] }), over });
  }
  return images.get(key);
}
