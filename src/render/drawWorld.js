import { aiBaseAt } from '../game/ai.js';
import { BUILDINGS } from '../game/buildings.js';
import { nestFill } from '../game/nests.js';
import { isKnown, lastSeen, rectInSight } from '../game/sight.js';
import { SEGMENT, wrapY } from '../game/ring.js';
import { worldToScreen } from './camera.js';
import { FOG_PIXELS, driftImage, fogImage } from './fog.js';
import { drawDim } from './dim.js';
import { broodOf } from './figures/beast.js';
import { nestKind } from './nestArt.js';
import { drawSite } from './siteArt.js';
import { BOSS_WIDTH, bossGhosts, drawTrails } from './wildlife.js';
import { drawGates, drawHints, drawRoads, drawSites, wallGaps } from './drawOuter.js';
import { isPlainBuildings } from './fine.js';
import { drawWall, WALL } from './foundation.js';
import { drawEmblem } from './emblem.js';
import { FACTIONS } from './figures/sprites.js';
import { drawFloor, drawFoundings } from './drawOutposts.js';
import { FAR_PIXELS, groundChunk, hasChunk, GROUND_PIXELS, isPlainGround, placeFloor, RIM, segmentImage, setBuilt } from './ground.js';
import { dimOf, stageAt } from '../game/condition.js';
import { supplyOf } from '../game/outposts.js';
import { isConnected, isLinked, rectTiles, roadTiles, stationRect } from '../game/roads.js';
import { towerSpot } from '../game/towers.js';
import { targetName } from '../game/stations.js';
import { drawBolt } from './decay.js';
import { drawHits, drawRanges, drawTowerGhost, drawTowers } from './effects/drawRaids.js';
import { drawAbove, drawBelow, terrainLook } from './clearing.js';
import { drawNight } from './light.js';
import { drawBuilding, drawFarBuilding, drawFoundations, drawGhost, drawMergeFrame, drawTerrain, selectionRect } from './drawBase.js';

const CHUNK = 16; // Kacheln je Block
/** Unter dieser Kachelgröße reichen die Segmentbilder. */
const FAR_TILE = 9;
const SPACE = '#04060b';
const ACCENT = '#4fe3ff';
/** Fremde Basen tragen die Farbe ihrer Fraktion: Kael, Vanta, Aurora, Ferron. */
export const AI_COLORS = ['kael', 'vanta', 'aurora', 'ferron'].map((id) => FACTIONS[id].accent);
/** Ziele, die auf der Karte gezeigt werden und antippbar sind. */
export const SITE_KINDS = ['ruins', 'nest', 'wreck', 'position', 'boss'];
export const SYMBOL_RADIUS = 11;

function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** So lange (ms) darf ein Bild neue Blöcke malen. Der Rest kommt in den nächsten Bildern, solange steht dort das grobe Bild. */
const PAINT_MS = 10;

let lastBuilt = [];

/** Meldet dem Boden, wo draußen gebaut ist, sobald sich daran etwas ändert. */
function clearBuilt(state, world) {
  const parts = [world, state.roads, state.stations, state.roadTowers];
  if (parts.every((part, i) => part === lastBuilt[i])) return;
  lastBuilt = parts;
  setBuilt(world, [
    ...roadTiles(world, state.roads),
    ...state.stations.flatMap((s) => rectTiles(world, stationRect(s))),
    ...state.roadTowers.flatMap((t) => rectTiles(world, { ...towerSpot(state, t), w: 1, h: 1 })),
  ]);
}

/** Gelände als Blöcke oder Segmentbilder, in y endlos wiederholt. Gibt zurück, ob noch Blöcke fehlen. */
function drawGround(ctx, world, camera, view, snap) {
  const { tile } = camera;
  const far = tile < FAR_TILE;
  const begin = performance.now();
  let missing = false;
  const blockH = far ? SEGMENT.h : CHUNK;
  const left = view.width / 2 - camera.x * tile;
  const topWorld = camera.y - view.height / 2 / tile;
  const bottomWorld = camera.y + view.height / 2 / tile;
  const screenY = (y) => snap(view.height / 2 + (y - camera.y) * tile);
  const screenX = (x) => snap(left + x * tile);

  for (let y = Math.floor(topWorld); y < bottomWorld; ) {
    const wrapped = wrapY(world, y);
    const block = Math.floor(wrapped / blockH);
    const start = y - (wrapped - block * blockH);
    const rows = Math.min(blockH, world.h - block * blockH);
    const y0 = screenY(start);
    const height = screenY(start + rows) - y0;
    if (far) {
      ctx.drawImage(segmentImage(world, block), screenX(0), y0, screenX(world.w) - screenX(0), height);
    } else {
      for (let cx = 0; cx * CHUNK < world.w; cx++) {
        const x0 = screenX(cx * CHUNK);
        const x1 = screenX(Math.min(world.w, (cx + 1) * CHUNK));
        if (x1 < 0 || x0 > view.width) continue;
        if (hasChunk(world, cx, block) || performance.now() - begin < PAINT_MS) ctx.drawImage(groundChunk(world, cx, block), x0, y0, x1 - x0, height);
        else {
          missing = true;
          const segment = Math.floor((block * CHUNK) / SEGMENT.h);
          const from = block * CHUNK - segment * SEGMENT.h;
          // An der Segmentgrenze reicht das Bild nicht für den ganzen Block, der Rest folgt gleich.
          const part = Math.min(rows, SEGMENT.h - from);
          const across = Math.min(CHUNK, world.w - cx * CHUNK);
          ctx.drawImage(segmentImage(world, segment), cx * CHUNK * FAR_PIXELS, from * FAR_PIXELS, across * FAR_PIXELS, part * FAR_PIXELS, x0, y0, x1 - x0, (height * part) / rows);
        }
      }
    }
    y = start + rows;
  }

  // Rand des Rings
  ctx.fillStyle = ACCENT;
  ctx.fillRect(screenX(0) - 3, 0, 3, view.height);
  ctx.fillRect(screenX(world.w), 0, 3, view.height);
  return missing;
}

function drawStars(ctx, view) {
  ctx.fillStyle = SPACE;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#8fa3bd';
  for (let i = 0; i < 90; i++) ctx.fillRect((i * 733) % view.width, (i * 397) % view.height, 1, 1);
}

/** Linke obere Ecke eines Baufelds am Bildschirm, oder null, wenn es außerhalb liegt. */
function plotOnScreen(camera, view, world, origin, size) {
  const { tile } = camera;
  const centre = worldToScreen(camera, view, world, origin.x + size.w / 2, origin.y + size.h / 2);
  const width = size.w * tile;
  const height = size.h * tile;
  const x = centre.x - width / 2;
  const y = centre.y - height / 2;
  if (x > view.width || y > view.height || x + width < 0 || y + height < 0) return null;
  return { x, y, width, height };
}

function drawName(ctx, text, rect, color, emblem) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = SPACE;
  ctx.strokeText(text, rect.x + rect.width / 2, rect.y - 2);
  ctx.fillStyle = color;
  ctx.fillText(text, rect.x + rect.width / 2, rect.y - 2);
  if (emblem) drawEmblem(ctx, emblem.look, rect.x + rect.width / 2, rect.y - 32, 22, emblem.own);
}

function frame(ctx, rect, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
}

/** Kachel am Bestand, an der angebaut werden kann: Ecken in der Farbe des Schwarms. */
function drawReach(ctx, { x, y }, s) {
  const [left, top, bit] = [x * s, y * s, Math.max(1, Math.round(s / 8))];
  ctx.fillStyle = '#ff8a3c1f';
  ctx.fillRect(left, top, s, s);
  ctx.fillStyle = '#ffb454';
  for (const dx of [bit, s - 3 * bit]) {
    for (const dy of [bit, s - 3 * bit]) {
      ctx.fillRect(left + dx, top + dy + (dy === bit ? 0 : bit), 2 * bit, bit);
      ctx.fillRect(left + dx + (dx === bit ? 0 : bit), top + dy, bit, 2 * bit);
    }
  }
}

/** Gibt zurück, was nach dem Licht noch obenauf kommt: das Namensschild. */
function drawPlot(ctx, camera, view, world, base, origin, { color, look, name, selected = null, stalled, ghost, now, extras, floor = false, emblem, gaps, terrain }) {
  const rect = plotOnScreen(camera, view, world, origin, base);
  if (!rect) return null;
  const { tile } = camera;
  ctx.save();
  ctx.translate(rect.x, rect.y);
  if (isPlainGround()) {
    for (let y = 0; y < base.h; y++) {
      for (let x = 0; x < base.w; x++) {
        drawTerrain(ctx, base.tiles[y * base.w + x].t, x * tile, y * tile, tile, origin.x + x + origin.y + y);
      }
    }
    if (floor) drawFloor(ctx, base, tile);
  } else {
    const { image, over } = placeFloor(world, base, origin, look, floor);
    const inner = [RIM * GROUND_PIXELS, RIM * GROUND_PIXELS, base.w * GROUND_PIXELS, base.h * GROUND_PIXELS];
    // Kleiner als gezeichnet wird geglättet, sonst fielen die Fugen ungleich weg.
    ctx.imageSmoothingEnabled = rect.width * (ctx.getTransform().a || 1) < inner[2];
    ctx.drawImage(image, ...inner, 0, 0, rect.width, rect.height);
    if (tile >= FAR_TILE) {
      // Die Grenze liegt auf dem Boden: Kristalle und Felsen stehen davor, Gebäude auch.
      const walled = tile >= 12 && !isPlainBuildings();
      if (walled) drawWall(ctx, look, base, tile, gaps);
      else frame(ctx, { ...rect, x: 0, y: 0 }, color);
      const reach = walled ? (WALL.high / GROUND_PIXELS) * tile : 1;
      ctx.beginPath();
      ctx.rect(-reach, -reach, rect.width + 2 * reach, rect.height + 2 * reach);
      ctx.save();
      ctx.clip();
      ctx.drawImage(over, -RIM * tile, -RIM * tile, rect.width + 2 * RIM * tile, rect.height + 2 * RIM * tile);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = false;
  }
  if (tile >= 12) drawFoundations(ctx, base.buildings, tile, look);
  if (terrain && tile >= 12) drawBelow(ctx, base, tile, terrain);
  // Von hinten nach vorn (nach der unteren Kante): Hohe Türme verdecken, was hinter ihnen steht.
  const bottom = (b) => b.y + BUILDINGS[b.type].h;
  for (const building of [...base.buildings].sort((a, b) => bottom(a) - bottom(b))) {
    if (tile >= 12) drawBuilding(ctx, building, tile, now, color, stalled?.has(building.id), extras);
    else drawFarBuilding(ctx, building, tile, color, extras?.worn);
  }
  // Der Leitstand zeigt, wie der ganze Außenposten versorgt ist.
  const command = floor && tile >= 12 && base.buildings.find((b) => b.type === 'command');
  if (command) drawBolt(ctx, (command.x + 1.7) * tile, (command.y + 0.3) * tile, extras.worn(command).dim);
  if (terrain && tile >= 12) drawAbove(ctx, base, tile, terrain);
  if (ghost) drawGhost(ctx, ghost, tile, color);
  if (tile >= 12) for (const merge of extras?.merges ?? []) drawMergeFrame(ctx, merge, tile);
  for (const cell of extras?.reach ?? []) drawReach(ctx, cell, tile);
  if (selected) {
    const { x, y, w, h } = selectionRect(base, selected);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x * tile, y * tile, w * tile, h * tile);
  }
  ctx.restore();
  if (tile < 12) {
    ctx.fillStyle = `${color}22`;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  if (tile < FAR_TILE || isPlainGround()) frame(ctx, rect, color);
  // Weit weg sagt das Wappen, wem die Basis gehört.
  // Über der Mauer, damit er lesbar bleibt.
  return () => drawName(ctx, name, tile < 12 ? rect : { ...rect, y: rect.y - (WALL.high / GROUND_PIXELS) * tile }, color, tile < 12 && emblem);
}

/** Die Erde rings um ein Baufeld, mit allem, was über seine Grenze ragt. */
function drawSurroundings(ctx, camera, view, world, place, origin, look, post) {
  const size = { w: place.w + 2 * RIM, h: place.h + 2 * RIM };
  const rect = plotOnScreen(camera, view, world, { x: origin.x - RIM, y: origin.y - RIM }, size);
  if (rect) ctx.drawImage(placeFloor(world, place, origin, look, post).image, rect.x, rect.y, rect.width, rect.height);
}

/** Schaden und Unterversorgung der Gebäude eines Orts. dimmed(building): wie dunkel. */
const wornLook = (state, kind, dimmed) => (b) => ({ stage: stageAt(state, `${kind}:${b.id}`), dim: b.lvl ? dimmed(b) : 0, seed: b.id });

/** Linienzug in Weltkacheln (y fortlaufend) am Bildschirm. */
function drawLine(ctx, camera, view, world, points, color) {
  if (points.length < 2) return;
  const { tile } = camera;
  let { x, y } = worldToScreen(camera, view, world, points[0].x, points[0].y);
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i < points.length; i++) {
    x += (points[i].x - points[i - 1].x) * tile;
    y += (points[i].y - points[i - 1].y) * tile;
    ctx.lineTo(x, y);
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#04060baa';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = SPACE;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Ein Weltbild des Nebels, in y endlos, mit weichen Kanten. */
function drawFogImage(ctx, world, image, camera, view) {
  const { tile } = camera;
  const left = view.width / 2 - camera.x * tile;
  const top = camera.y - view.height / 2 / tile;
  const bottom = camera.y + view.height / 2 / tile;
  for (let start = Math.floor(top / world.h) * world.h; start < bottom; start += world.h) {
    // Nur den sichtbaren Ausschnitt, ein Kachelbruchteil mehr gegen Nähte.
    const from = Math.max(0, Math.floor((top - start) * FOG_PIXELS) - 1);
    const to = Math.min(image.height, Math.ceil((bottom - start) * FOG_PIXELS) + 1);
    if (to <= from) continue;
    const y = view.height / 2 + (start + from / FOG_PIXELS - camera.y) * tile;
    ctx.drawImage(image, 0, from, image.width, to - from, left, y, world.w * tile, ((to - from) / FOG_PIXELS) * tile);
  }
}

/** Treiben der Schlieren in Kacheln je Sekunde. */
const DRIFT = { x: 0.5, y: 0.25 };

/** Schlieren, die in ganzen Pixelschritten treiben, nur dort, wo ctx schon Nebel enthält. time in ms. */
export function drawDrift(ctx, camera, view, time) {
  const { tile } = camera;
  const image = driftImage();
  const scale = tile / FOG_PIXELS;
  const size = image.width * scale;
  const offset = (speed, at) => ((Math.floor((time / 1000) * speed * FOG_PIXELS) / FOG_PIXELS - at) * tile) % size;
  // Ein Muster statt einzelner Kacheln, sonst sieht man Nähte.
  const pattern = ctx.createPattern(image, 'repeat');
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, offset(DRIFT.x, camera.x), offset(DRIFT.y, camera.y)]));
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.globalCompositeOperation = 'source-over';
}

let haze = null;

/** Nebel über Unerforschtem. */
function drawFog(ctx, world, camera, view, known, time) {
  haze ??= newCanvas(1, 1);
  const width = Math.ceil(view.width);
  const height = Math.ceil(view.height);
  if (haze.width !== width || haze.height !== height) Object.assign(haze, { width, height });
  const layer = haze.getContext('2d');
  layer.clearRect(0, 0, view.width, view.height);
  layer.imageSmoothingEnabled = false;
  drawFogImage(layer, world, fogImage(world, known), camera, view);
  drawDrift(layer, camera, view, time);
  ctx.drawImage(haze, 0, 0, width, height);
}

/** Bekannte Schussfelder als rote, gestrichelte Kreise oder Rahmen. */
function drawDanger(ctx, camera, view, world, fields) {
  ctx.strokeStyle = '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  for (const { x, y, w, h, r } of fields) {
    const at = worldToScreen(camera, view, world, x + w / 2, y + h / 2);
    const [width, height, radius] = [w * camera.tile, h * camera.tile, r * camera.tile];
    ctx.beginPath();
    ctx.roundRect(at.x - width / 2 - radius, at.y - height / 2 - radius, width + 2 * radius, height + 2 * radius, radius);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** Wege der Sonden: was noch vor ihnen liegt, gestrichelt. */
function drawCourses(ctx, camera, view, world, courses) {
  ctx.setLineDash([6, 5]);
  for (const points of courses) drawLine(ctx, camera, view, world, points, `${ACCENT}99`);
  ctx.setLineDash([]);
}

export const HANDLE = 9;

/** Der geplante Weg mit seinen Punkten. Straßen zeigen statt Linie und Nummern ihre Kacheln. */
function drawPlan(ctx, camera, view, world, points, line) {
  if (line) drawLine(ctx, camera, view, world, points, ACCENT);
  points.slice(1).forEach((p, i) => {
    const at = worldToScreen(camera, view, world, p.x, p.y);
    ctx.fillStyle = SPACE;
    ctx.fillRect(at.x - HANDLE - 2, at.y - HANDLE - 2, 2 * HANDLE + 4, 2 * HANDLE + 4);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(at.x - HANDLE, at.y - HANDLE, 2 * HANDLE, 2 * HANDLE);
    ctx.fillStyle = SPACE;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Bei Straßen zählt die Reihenfolge nicht, ein Quadrat reicht.
    if (line) ctx.fillText(String(i + 1), at.x, at.y + 1);
    else ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
  });
}

export function drawSymbol(ctx, x, y, { letter, color }, radius = SYMBOL_RADIUS) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = SPACE;
  ctx.stroke();
  ctx.fillStyle = SPACE;
  ctx.font = `bold ${Math.round(radius * 1.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x, y + 0.5);
}

/**
 * Zeichnet den sichtbaren Ausschnitt. ctx rechnet in CSS-Pixeln (ratio steckt im Transform).
 * homes: [{ origin, own, color, ai }] für alle belegten Heimatplätze. Gibt true zurück, wenn der Boden noch
 * nicht überall fein gemalt ist: Dann gleich noch einmal zeichnen.
 */
export function drawWorld(ctx, { world, camera, view, ratio, base, homes, selected, stalled, ghost, now, extras, accent = ACCENT, look = 'aurora', state, time = 0, lines = [], courses = [], plan, danger = [], allSight, road, founding, ranges = [], hits = [], towerGhost }) {
  const snap = (v) => Math.round(v * ratio) / ratio;
  ctx.imageSmoothingEnabled = false;
  drawStars(ctx, view);
  clearBuilt(state, world);
  const missing = drawGround(ctx, world, camera, view, snap);
  const outer = { state, world, camera, view, now, time, look };
  const shown = homes.flatMap((home) => {
    const seen = home.own ? null : lastSeen(state, home.index);
    if (!home.own && seen === null) return [];
    // Außer Sicht bleibt die Basis so stehen, wie man sie zuletzt sah.
    const live = home.own || allSight || rectInSight(state, world, { ...home.origin, w: base.w, h: base.h }, now);
    const at = live ? now : seen;
    return { ...home, at, plot: home.own ? base : aiBaseAt(home.ai, at).base };
  });
  if (camera.tile >= FAR_TILE && !isPlainGround()) {
    for (const { own, plot, origin, faction } of shown) drawSurroundings(ctx, camera, view, world, plot, origin, own ? look : faction, false);
    for (const outpost of state.outposts) drawSurroundings(ctx, camera, view, world, outpost, outpost, look, true);
  }
  drawTrails(ctx, outer);
  drawRoads(ctx, { ...outer, preview: road });
  drawSites(ctx, outer);
  // Namen liegen über der Dämmerung, deshalb erst am Ende.
  const names = [];
  for (const home of shown) {
    if (home.own) continue;
    const name = drawPlot(ctx, camera, view, world, home.plot, home.origin, {
      color: home.color,
      look: home.faction,
      name: `KI-Basis · ${FACTIONS[home.faction].name}`,
      now: home.at,
      emblem: { look: home.faction },
    });
    if (name) names.push(name);
  }
  const visible = (x, y) => {
    const at = worldToScreen(camera, view, world, x, y);
    return at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40 ? null : at;
  };
  for (const site of world.sites) {
    // Baupunkte aus 0.6.0 werden nicht mehr gezeigt.
    if (!SITE_KINDS.includes(site.kind) || !isKnown(state, world, site.x + 1, site.y + 1)) continue;
    const at = visible(site.x + 1, site.y + 1);
    if (!at) continue;
    // Nester ragen eine halbe Kachel über ihren Platz, alles andere ist zwei Kacheln breit. Weit weg ein Mindestmaß.
    if (site.kind === 'nest') drawSite(ctx, nestKind(broodOf(site.key), nestFill(state, site.key, now)), at.x, at.y, camera.tile * 3);
    else drawSite(ctx, site.kind === 'boss' ? 'lair' : site.kind, at.x, at.y, camera.tile * 2);
  }
  if (!allSight) drawDim(ctx, { state, world, camera, view, now });
  drawFog(ctx, world, camera, view, state.known, time);
  drawHints(ctx, outer);
  for (const ghost of bossGhosts(state, world, now, allSight)) {
    const at = visible(ghost.x, ghost.y);
    if (!at) continue;
    ctx.globalAlpha = 0.45;
    drawSite(ctx, ghost.resting ? 'boss-sleep' : 'boss', at.x, at.y, camera.tile * BOSS_WIDTH);
    ctx.globalAlpha = 1;
    const minutes = Math.max(1, Math.round((now - ghost.at) / 60000));
    label(ctx, `gesehen vor ${minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}`, at.x, at.y + Math.max(18, camera.tile * 1.9), '#ff9a9a');
  }
  const own = homes.find((h) => h.own);
  names.push(drawPlot(ctx, camera, view, world, base, own.origin, {
    color: accent,
    look,
    name: 'Deine Basis',
    emblem: { look, own: true },
    selected: selected && !selected.place ? selected : null,
    terrain: terrainLook(state, 0, selected && !selected.place ? selected : null, now),
    stalled,
    gaps: wallGaps(outer, { ...own.origin, w: base.w, h: base.h }),
    ghost: ghost && !ghost.place ? ghost : null,
    now,
    extras: { ...extras, aimed: true, worn: wornLook(state, 'base', (b) => (extras?.starved?.has(b.id) ? 2 : 0)) },
  }));
  drawGates(ctx, outer, base, { ...own.origin, w: base.w, h: base.h });
  for (const outpost of state.outposts) {
    names.push(drawPlot(ctx, camera, view, world, outpost, outpost, {
      color: accent,
      look,
      name: isConnected(state, outpost)
        ? `${targetName(state, outpost.id)}${supplyOf(state, outpost) < 99.5 ? ` · ${Math.round(supplyOf(state, outpost))} % versorgt` : ''}`
        : `${targetName(state, outpost.id)}: ${isLinked(state, outpost) ? 'Straße unterbrochen' : 'abgeschnitten'}`,
      selected: selected?.place === outpost.id ? selected : null,
      terrain: terrainLook(state, outpost.id, selected?.place === outpost.id ? selected : null, now),
      ghost: ghost?.place === outpost.id ? ghost : null,
      now,
      extras: { aimed: true, worn: wornLook(state, 'post', () => dimOf(supplyOf(state, outpost))) },
      floor: true,
      gaps: wallGaps(outer, outpost),
    }));
    drawGates(ctx, outer, outpost, outpost);
  }
  // Nach den Mauern: Die hohen Straßentürme stehen davor und verschwinden nicht hinter ihnen.
  drawTowers(ctx, outer);
  // Beim Bauen und Planen bleibt es hell, damit man Kacheln und Gelände erkennt.
  if (!ghost && !founding && !towerGhost && !plan && !road) {
    const nests = world.sites.filter((s) => s.kind === 'nest').map((s) => ({ x: s.x + 1, y: s.y + 1, brood: broodOf(s.key) }));
    drawNight(ctx, { state, world, camera, view, base, homes, shown, look, nests });
  }
  for (const name of names) name?.();
  drawFoundings(ctx, { state, world, camera, view, now, ghost: founding });
  for (const { points, color } of lines) drawLine(ctx, camera, view, world, points, color);
  drawRanges(ctx, outer, ranges);
  drawHits(ctx, outer, hits);
  if (towerGhost) drawTowerGhost(ctx, outer, towerGhost);
  drawCourses(ctx, camera, view, world, courses);
  drawDanger(ctx, camera, view, world, danger);
  if (plan) drawPlan(ctx, camera, view, world, plan, !road);
  return missing;
}
