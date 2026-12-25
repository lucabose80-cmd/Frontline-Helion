// Dämmerung und Licht (D3). Die Karte wird abgedunkelt, wo Licht fällt, bleibt sie hell: Die Lichter liegen
// in einem kleinen Bild (ein Punkt je zwei Grafik-Pixel), das einmal je Zeichnen mit der Karte verrechnet
// wird. Fenster und Lampen der Bauten strahlen danach noch einmal obenauf. Nur Anzeige.
//
// Jede Fraktion leuchtet anders, in Farbe und Form: Aurora runde kühle Scheiben, Ferron Waben in Glut,
// Vanta zerfranste violette Flecken, Kael eckige Flutlichter. Ohne Versorgung bleibt ein Bau dunkel,
// beschädigt leuchtet er schwächer.

import { BUILDINGS, roleOf } from '../game/buildings.js';
import { canAim } from './aimedArt.js';
import { dimOf, stageAt } from '../game/condition.js';
import { activeCoil, buildingStatuses, isBoosting } from '../game/economy.js';
import { supplyOf } from '../game/outposts.js';
import { isConnected, openTiles, roadTiles } from '../game/roads.js';
import { isKnown } from '../game/sight.js';
import { towerSpot } from '../game/towers.js';
import { worldToScreen } from './camera.js';
import { decay } from './decay.js';
import { buildingSprite } from './buildingArt.js';
import { fine, glows, isPlainBuildings } from './fine.js';
import { POST_LAMP, postCorners } from './foundation.js';
import { FACTIONS } from './figures/sprites.js';
import { thingsOn, worldType } from './ground.js';
import { buildingStage } from './stages.js';

const KEY = 'frontline-helion-licht';

let off = (() => {
  try {
    return localStorage.getItem(KEY) === 'aus';
  } catch {
    return false;
  }
})();

export const isLightOff = () => off;
export function setLightOff(value) {
  off = value;
  try {
    localStorage.setItem(KEY, value ? 'aus' : 'an');
  } catch {
    // Ohne Speicher gilt der Schalter nur bis zum Neuladen.
  }
}

/** Farbe und Form des Lichts je Fraktion. strength: wie hell. */
export const LIGHTS = {
  aurora: { color: [120, 215, 255], power: [79, 227, 255], shape: 'round', strength: 1 },
  ferron: { color: [255, 140, 95], power: [255, 80, 50], shape: 'hex', strength: 1 },
  vanta: { color: [170, 115, 255], power: [185, 130, 255], shape: 'ragged', strength: 0.85 },
  kael: { color: [255, 190, 100], power: [255, 170, 60], shape: 'square', strength: 1 },
};
const WARM = [255, 205, 140];
const CRYSTAL = [180, 110, 255];
const PLANT = [90, 230, 170];
const NEST = [[140, 210, 60], [230, 80, 80]];

/** Ab dieser Kachelgröße ist die Dämmerung voll, darunter milder, damit man weit weg noch alles liest. */
const NEAR = 12;
const DUSK = 'rgb(108,114,162)';
const DUSK_FAR = 'rgb(198,203,228)';

/** Stärke „Abend“: Lichtkreise kräftiger, dazu strahlt ihre Farbe zu diesem Anteil über die Karte. */
const GAIN = 1.4;
const BLOOM = 0.2;

const newCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const SHAPES = {
  round: (x, y) => Math.hypot(x, y * 1.15),
  hex: (x, y) => Math.max(Math.abs(y) * 1.2, Math.abs(x) * 0.9 + Math.abs(y) * 0.55),
  square: (x, y) => Math.max(Math.abs(x), Math.abs(y) * 1.15) * 0.7 + Math.hypot(x, y * 1.15) * 0.3,
  ragged: (x, y) => {
    const a = Math.atan2(y, x);
    return Math.hypot(x, y * 1.15) * (1 + 0.16 * Math.sin(a * 7) + 0.1 * Math.sin(a * 13 + 2));
  },
};
/** Harte Stufen: [bis zu diesem Abstand, Deckung]. */
const STEPS = [[0.34, 1], [0.55, 0.68], [0.76, 0.4], [1, 0.18]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const SIZE = 48;

const sprites = new Map();
/** Lichtfleck in Stufen mit gerastertem Übergang, je Form und Farbe einmal gemalt. */
export function lightSprite(shape, [r, g, b]) {
  const key = `${shape}/${r},${g},${b}`;
  let canvas = sprites.get(key);
  if (canvas) return canvas;
  canvas = newCanvas(SIZE, SIZE);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = SHAPES[shape]((x + 0.5) / (SIZE / 2) - 1, (y + 0.5) / (SIZE / 2) - 1) + BAYER[(y & 3) * 4 + (x & 3)] * 0.09;
      const step = STEPS.find(([to]) => d < to);
      if (step) image.data.set([r, g, b, step[1] * 255], (y * SIZE + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  sprites.set(key, canvas);
  return canvas;
}

const emitters = new WeakMap();
/** Nur, was am Bild leuchtet (Fenster, Lampen, Kristalle), mit schwachem Hof darum. */
function emissive(image) {
  let out = emitters.get(image);
  if (out) return out;
  const { width: w, height: h } = image;
  const read = image.getContext('2d').getImageData(0, 0, w, h).data;
  out = newCanvas(w, h);
  const ctx = out.getContext('2d');
  const result = ctx.createImageData(w, h);
  const put = (x, y, rgb, alpha) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const at = (y * w + x) * 4;
    if (result.data[at + 3] < alpha) result.data.set([...rgb, alpha], at);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = (y * w + x) * 4;
      if (read[at + 3] < 200 || !glows(read[at], read[at + 1], read[at + 2])) continue;
      const rgb = [read[at], read[at + 1], read[at + 2]];
      put(x, y, rgb, 255);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, rgb, 80);
    }
  }
  ctx.putImageData(result, 0, 0);
  emitters.set(image, out);
  return out;
}

const statusCache = new WeakMap();
/** Gebäude der eigenen Basis, denen Energie, Wasser, Nahrung oder Kristall fehlt: Dort ist es dunkel. */
export function unpowered(state) {
  let out = statusCache.get(state);
  if (!out) {
    out = new Set(
      [...buildingStatuses(state)]
        .filter(([, status]) => ['energy', 'water', 'food', 'crystal'].includes(status))
        .map(([id]) => id),
    );
    statusCache.set(state, out);
  }
  return out;
}

/** Gebäude der eigenen Basis, denen gerade Strom fehlt. */
export const powerless = (state) => new Set([...buildingStatuses(state)].filter(([, status]) => status === 'energy').map(([id]) => id));
/** Notlicht der Laternen, solange der Strom nicht reicht. */
const EMERGENCY = [255, 60, 50];

/** Wie stark ein Bau leuchtet, 0 bis 1: unfertig und unversorgt gar nicht, beschädigt schwächer. */
export function powerOf(state, building, kind, dim) {
  if (building.lvl < 1 || building.merging) return 0;
  const stage = stageAt(state, `${kind}:${building.id}`);
  return (stage >= 3 ? 0.25 : stage === 2 ? 0.55 : stage === 1 ? 0.8 : 1) * (dim >= 2 ? 0 : dim === 1 ? 0.55 : 1);
}

/** Alle Orte mit Gebäuden: eigene Basis, Außenposten, sichtbare KI-Basen. */
function placesOf(state, shown, base, look, homes) {
  const own = homes.find((h) => h.own);
  const starved = unpowered(state);
  const places = [{ plot: base, origin: own.origin, look, level: (b) => powerOf(state, b, 'base', starved.has(b.id) ? 2 : 0), own: true }];
  for (const outpost of state.outposts) {
    const dim = isConnected(state, outpost) ? dimOf(supplyOf(state, outpost)) : 2;
    places.push({ plot: outpost, origin: outpost, look, level: (b) => powerOf(state, b, 'post', dim), alive: dim < 2 });
  }
  for (const home of shown) {
    if (!home.own) places.push({ plot: home.plot, origin: home.origin, look: home.faction, level: (b) => (b.lvl > 0 ? 1 : 0) });
  }
  return places;
}

/** Die Lichter der Eckpfosten der Mauer, in Kacheln ab der Ecke des Baufelds: Dort stehen die Laternen. */
const lampSpots = (plot, look) => {
  const { x, y, w, h } = POST_LAMP[look];
  return postCorners(plot).map(([px, py]) => [(px + x + w / 2) / 16, (py + y + h / 2) / 16]);
};

let terrainCache = new WeakMap();
/** Kristalle und Leuchtpflanzen in einem Block von 16 × 16 Kacheln, je Stand der Straßen einmal gesucht. */
function glowers(state, world, cx, cy) {
  let blocks = terrainCache.get(state.roads);
  if (!blocks) terrainCache.set(state.roads, (blocks = new Map()));
  const key = `${cx},${cy}`;
  let out = blocks.get(key);
  if (out) return out;
  const typeAt = worldType(world);
  out = [];
  for (let y = cy * 16; y < (cy + 1) * 16; y++) {
    for (let x = cx * 16; x < Math.min(world.w, (cx + 1) * 16); x++) {
      for (const thing of thingsOn(typeAt, x, y)) {
        if (thing.art === 'leucht') out.push({ x: thing.x + 0.4, y: thing.y + 0.4, r: 0.9, k: 0.5, color: PLANT, plant: true });
        else if (thing.art.startsWith('kristall') || thing.art.startsWith('splitter')) out.push({ x: x + 0.5, y: y + 0.4, r: 1.5, k: 0.55, color: CRYSTAL });
      }
    }
  }
  blocks.set(key, out);
  return out;
}

let layer = null;
let bloom = null;

/**
 * Legt die Dämmerung mit allen Lichtern über die fertige Karte. shown: Basen, die zu sehen sind, homes: alle.
 * Beim Bauen und Planen (bright) bleibt es hell.
 */
export function drawNight(ctx, { state, world, camera, view, base, homes, shown, look, nests }) {
  if (off) return;
  const { tile } = camera;
  const px = Math.max(2, tile / 8);
  const [sx, sy] = [view.width / 2 - camera.x * tile, view.height / 2 - camera.y * tile];
  const offset = (s) => (((s % px) + px) % px) - px;
  const [ox, oy] = [offset(sx), offset(sy)];
  const [w, h] = [Math.ceil(view.width / px) + 2, Math.ceil(view.height / px) + 2];
  layer ??= newCanvas(1, 1);
  if (layer.width !== w || layer.height !== h) Object.assign(layer, { width: w, height: h });
  const g = layer.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = tile < NEAR ? DUSK_FAR : DUSK;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  g.imageSmoothingEnabled = false;
  // Dieselben Lichter noch einmal ohne Dämmerung: ihr Schein. Weit weg bleibt es beim milden Licht.
  const near = tile >= NEAR;
  bloom ??= newCanvas(1, 1);
  if (bloom.width !== w || bloom.height !== h) Object.assign(bloom, { width: w, height: h });
  const glow = bloom.getContext('2d');
  glow.clearRect(0, 0, w, h);
  glow.globalCompositeOperation = 'lighter';
  glow.imageSmoothingEnabled = false;

  const onScreen = (x, y, r) => {
    const at = worldToScreen(camera, view, world, x, y);
    const far = r * tile;
    return at.x < -far || at.y < -far || at.x > view.width + far || at.y > view.height + far ? null : at;
  };
  const light = (x, y, r, color, k, shape = 'round') => {
    const at = onScreen(x, y, r);
    if (!at || k <= 0) return;
    const size = (2 * r * tile) / px;
    const place = [lightSprite(shape, color), (at.x - ox) / px - size / 2, (at.y - oy) / px - size / 2, size, size];
    g.globalAlpha = Math.min(1, near ? k * GAIN : k);
    g.drawImage(...place);
    if (!near) return;
    glow.globalAlpha = g.globalAlpha;
    glow.drawImage(...place);
  };

  const boosting = isBoosting(state) && Boolean(activeCoil(state.base));
  const places = placesOf(state, shown, base, look, homes);
  const lamps = [];
  const short = powerless(state).size > 0;
  for (const { plot, origin, look: faction, level, own, alive = true } of places) {
    const { color, power, shape, strength } = LIGHTS[faction];
    const surge = own && boosting;
    for (const b of plot.buildings) {
      const k = level(b) * strength;
      if (!k) continue;
      const { w: bw, h: bh } = BUILDINGS[b.type];
      const [x, y] = [origin.x + b.x + bw / 2, origin.y + b.y + bh * 0.65];
      const strong = surge && ['drill', 'smelter', 'recycler', 'hydro', 'core', 'coil', 'plasmaplant'].includes(roleOf(b.type));
      light(x, y, Math.max(bw, bh) * 0.75 + 0.7, strong ? power : color, k * (strong ? 0.85 : 0.5), shape);
      // Warmes Fensterlicht vor der Tür.
      light(x, origin.y + b.y + bh, bw * 0.55 + 0.3, WARM, k * 0.4, 'round');
    }
    // Ohne Mauer (weit weg, "Einfache Bauten") gibt es keine Pfosten und damit keine Laternen.
    if (tile < NEAR || !alive || isPlainBuildings()) continue;
    for (const [cx, cy] of lampSpots(plot, faction)) {
      const [x, y] = [origin.x + cx, origin.y + cy];
      // Reicht der Strom nicht, glimmt an der eigenen Basis nur das Notlicht.
      const alarm = own && short;
      const lamp = alarm ? EMERGENCY : surge ? power : color;
      light(x, y + 0.2, alarm ? 1.4 : 2.2, lamp, (alarm ? 0.6 : 0.75) * strength, shape);
      // Am Pfosten selbst leuchtet sein eigenes Licht, nur bei Notlicht oder Zündung in anderer Farbe.
      lamps.push({ x, y, faction, color: alarm || surge ? lamp : POST_LAMP[faction].color });
    }
  }

  const player = LIGHTS[look];
  if (tile >= 6) {
    const open = openTiles(state);
    for (const i of roadTiles(world, state.roads)) {
      const [x, y] = [(i % world.w) + 0.5, Math.floor(i / world.w) + 0.5];
      if (!open.has(i) || (i % world.w) % 3 !== Math.floor(i / world.w) % 3 || !isKnown(state, world, x, y)) continue;
      light(x, y, 1.8, player.color, 0.5 * player.strength, player.shape);
    }
  }
  for (const station of state.stations) {
    if (station.lvl < 1 || !isConnected(state, station) || state.res.energy <= 0) continue;
    light(station.x + 1.5, station.y + 1.8, 2.8, player.color, 0.6, player.shape);
  }
  for (const tower of state.roadTowers) {
    const at = towerSpot(state, tower);
    light(at.x + 0.5, at.y + 0.5, 1.6, player.color, 0.55, player.shape);
  }
  for (const nest of nests) {
    if (isKnown(state, world, nest.x, nest.y)) light(nest.x, nest.y, 2.6, NEST[nest.brood % 2], 0.45, 'ragged');
  }

  if (tile >= 9) {
    const [halfW, halfH] = [view.width / tile / 2 + 2, view.height / tile / 2 + 2];
    for (let cy = Math.floor((camera.y - halfH) / 16); cy * 16 < camera.y + halfH; cy++) {
      for (let cx = Math.max(0, Math.floor((camera.x - halfW) / 16)); cx * 16 < Math.min(world.w, camera.x + halfW); cx++) {
        const rows = world.h / 16;
        const block = ((cy % rows) + rows) % rows;
        for (const l of glowers(state, world, cx, Math.floor(block))) {
          if (l.plant && tile < 16) continue;
          if (inPlot(places, l) || !isKnown(state, world, l.x, l.y)) continue;
          light(l.x, l.y, l.r, l.color, l.k, 'round');
        }
      }
    }
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(layer, ox, oy, w * px, h * px);
  if (near) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = BLOOM;
    ctx.drawImage(bloom, ox, oy, w * px, h * px);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
  drawWindows(ctx, { state, world, camera, view, places });
  drawLamps(ctx, camera, view, world, lamps);
  ctx.restore();
}

const inPlot = (places, { x, y }) => places.some(({ plot, origin }) => x >= origin.x - 1 && x < origin.x + plot.w + 1 && y >= origin.y - 1 && y < origin.y + plot.h + 1);

/** Fenster und Lampen der Bauten noch einmal hell obenauf. */
function drawWindows(ctx, { state, world, camera, view, places }) {
  const { tile } = camera;
  if (tile < NEAR || isPlainBuildings()) return;
  ctx.imageSmoothingEnabled = false;
  for (const { plot, origin, look, level, own } of places) {
    const { accent } = FACTIONS[look];
    for (const b of plot.buildings) {
      const k = level(b);
      // Drehbare Geschütze zeichnet die Ebene darüber, ihr Kopf darf nicht fest ins Bild.
      if (!k || b.buildEnd !== null || canAim(b.type)) continue;
      const { w, h } = BUILDINGS[b.type];
      const at = worldToScreen(camera, view, world, origin.x + b.x, origin.y + b.y);
      if (at.x > view.width || at.y > view.height || at.x + w * tile < 0 || at.y + h * tile < 0) continue;
      const stage = stageAt(state, `${own ? 'base' : 'post'}:${b.id}`);
      const image = fine(decay(buildingSprite(b.type, accent, buildingStage(b.type, b.lvl)), { stage: stage, seed: b.id }));
      ctx.globalAlpha = k;
      ctx.drawImage(emissive(image), at.x, at.y, w * tile, h * tile);
    }
  }
  ctx.globalAlpha = 1;
}

/** Die Lichter der Eckpfosten hell über die Dämmerung legen, mit einem Schein darum. Kein eigenes Bild. */
function drawLamps(ctx, camera, view, world, lamps) {
  const { tile } = camera;
  const u = tile / 16;
  for (const { x, y, faction, color } of lamps) {
    const at = worldToScreen(camera, view, world, x, y);
    if (at.x < -tile || at.y < -tile || at.x > view.width + tile || at.y > view.height + tile) continue;
    const { w, h } = POST_LAMP[faction];
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(lightSprite('round', color), at.x - 7 * u, at.y - 7 * u, 14 * u, 14 * u);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgb(${color})`;
    ctx.fillRect(at.x - (w / 2) * u, at.y - (h / 2) * u, w * u, h * u);
  }
}
