import { lodesOf } from '../game/lodes.js';
import { TERRAIN_TYPES } from '../game/ring.js';
import { isConnected, isLinked, neighbours, rectTiles, roadTiles, stationRect } from '../game/roads.js';
import { homePlot, isKnown } from '../game/sight.js';
import { lodeOf, STATION_KINDS, workFor } from '../game/stations.js';
import { worldToScreen } from './camera.js';
import { drawSite } from './siteArt.js';

// Was draußen gebaut oder gefunden ist: Straßen, Fundstellen, Stationen.

const LINE = '#0a0e17';
/** So weit vor dem gesehenen Land schimmert eine Fundstelle schon durch. */
const HINT = 12;

/** Kacheln einer laufenden Straße, die zur Zeit now schon liegen. */
export function builtSoFar(work, now) {
  // Wie schnell es geht, hängt vom Trupp ab.
  const begin = work.start + work.march * 1000;
  const done = Math.floor(((now - begin) / (work.buildEnd - begin)) * work.tiles.length);
  return work.tiles.slice(0, Math.max(0, Math.min(work.tiles.length, done)));
}

function onScreen(camera, view, world, i, margin = 1) {
  const at = worldToScreen(camera, view, world, (i % world.w) + 0.5, Math.floor(i / world.w) + 0.5);
  const reach = camera.tile * (margin + 1);
  return at.x < -reach || at.y < -reach || at.x > view.width + reach || at.y > view.height + reach ? null : at;
}

/** Eine Straßenkachel, je nach Nachbarn verbunden. links: Richtungen, in die sie weiterführt. */
function drawRoadTile(ctx, at, tile, links, water, alpha) {
  ctx.globalAlpha = alpha;
  const size = Math.max(2, Math.round(tile * 0.56));
  const half = size / 2;
  const reach = tile / 2;
  const arm = (dx, dy, grow, color) => {
    ctx.fillStyle = color;
    const w = half + grow;
    if (dx) ctx.fillRect(dx > 0 ? at.x : at.x - reach, at.y - w, reach, 2 * w);
    else ctx.fillRect(at.x - w, dy > 0 ? at.y : at.y - reach, 2 * w, reach);
  };
  const edge = tile >= 10 ? Math.max(1, Math.round(tile / 12)) : 0;
  const colors = water ? ['#c9954f', '#7a5a34'] : ['#b7c2d4', '#4a5266'];
  for (const [grow, color] of [[edge, colors[0]], [0, colors[1]]]) {
    if (!grow && color === colors[0]) continue;
    ctx.fillStyle = color;
    ctx.fillRect(at.x - half - grow, at.y - half - grow, size + 2 * grow, size + 2 * grow);
    for (const [dx, dy] of links) arm(dx, dy, grow, color);
  }
  if (tile >= 14) {
    const dot = Math.max(1, Math.round(tile / 14));
    ctx.fillStyle = water ? '#e8c48a' : '#ffe45c';
    ctx.fillRect(at.x - dot / 2, at.y - dot / 2, dot, dot);
    for (const [dx, dy] of links) ctx.fillRect(at.x + dx * reach * 0.6 - dot / 2, at.y + dy * reach * 0.6 - dot / 2, dot, dot);
  }
  ctx.globalAlpha = 1;
}

function directions(world, i, has) {
  const x = i % world.w;
  return neighbours(world, i)
    .filter(has)
    .map((j) => {
      const dx = (j % world.w) - x;
      if (dx) return [dx, 0];
      const dy = Math.floor(j / world.w) - Math.floor(i / world.w);
      return [0, Math.abs(dy) > 1 ? -Math.sign(dy) : dy];
    });
}

export function drawRoads(ctx, { state, world, camera, view, now, preview }) {
  const built = roadTiles(world, state.roads);
  for (const work of state.works) if (work.kind === 'road') built.push(...builtSoFar(work, now));
  if (!built.length && !preview) return;
  const road = new Set(built);
  const planned = new Set(preview ?? []);
  // Die Straße läuft sichtbar in Basis und Stationen hinein.
  const ends = new Set(rectTiles(world, homePlot(state, world)));
  for (const station of [...state.stations, ...state.outposts]) rectTiles(world, stationRect(station)).forEach((i) => ends.add(i));
  const joins = (j) => road.has(j) || planned.has(j) || ends.has(j);
  const draw = (i, alpha) => {
    const at = onScreen(camera, view, world, i);
    if (!at) return;
    const water = TERRAIN_TYPES[world.terrain[i]] === 'water';
    drawRoadTile(ctx, at, camera.tile, directions(world, i, joins), water, alpha);
  };
  for (const i of road) draw(i, 1);
  for (const i of planned) {
    if (road.has(i)) continue;
    draw(i, 0.85);
    // Geplant: gelb hinterlegt, damit man den Vorschlag auf jedem Boden sieht.
    const at = onScreen(camera, view, world, i);
    if (!at) continue;
    ctx.fillStyle = 'rgba(255, 228, 92, 0.35)';
    const size = Math.max(3, camera.tile * 0.8);
    ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  }
}

function badge(ctx, x, y, text, color) {
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = Math.max(14, ctx.measureText(text).width + 6);
  ctx.fillStyle = LINE;
  ctx.fillRect(x - width / 2 - 1, y - 8, width + 2, 16);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y - 7, width, 14);
  ctx.fillStyle = LINE;
  ctx.fillText(text, x, y + 0.5);
}

/** Kleines Glitzern, time in ms. */
function sparkle(ctx, x, y, time, color) {
  const size = 1 + (Math.floor(time / 250) % 3);
  ctx.fillStyle = color;
  ctx.fillRect(x - size, y - 1, size * 2 + 1, 2);
  ctx.fillRect(x - 1, y - size, 2, size * 2 + 1);
}

const COLORS = { titan: '#cfe0f5', helium: '#ff9ae0' };

export function drawSites(ctx, { state, world, camera, view, now, time }) {
  const { tile } = camera;
  const width = tile * 3;
  const visible = (lode) => {
    const at = worldToScreen(camera, view, world, lode.x + 1.5, lode.y + 1.5);
    return at.x < -width || at.y < -width || at.x > view.width + width || at.y > view.height + width ? null : at;
  };
  const taken = new Set(state.stations.map((s) => s.lode));
  for (const lode of lodesOf(world, state.seed)) {
    if (taken.has(lode.key) || !(lode.key in state.found)) continue;
    const at = visible(lode);
    if (!at) continue;
    drawSite(ctx, lode.kind, at.x, at.y, width, 16);
    sparkle(ctx, at.x + Math.max(6, tile), at.y - Math.max(6, tile), time, COLORS[lode.kind]);
    if (lode.rich && tile >= 6) badge(ctx, at.x, at.y + Math.max(12, width / 2), 'reich', '#ffd34d');
  }
  for (const station of state.stations) {
    const at = visible(station);
    if (!at) continue;
    const lode = lodeOf(state, station);
    const work = workFor(state, 'station', station.id);
    const { type } = STATION_KINDS[lode.kind];
    if (station.lvl === 0) {
      // Die Fundstelle bleibt sichtbar, darüber wächst die Station.
      drawSite(ctx, lode.kind, at.x, at.y, width, 16);
      ctx.globalAlpha = 0.45;
      drawSite(ctx, type, at.x, at.y, width, 16);
      ctx.globalAlpha = 1;
    } else drawSite(ctx, type, at.x, at.y, width, 16);
    const half = Math.max(8, width / 2);
    if (work) {
      const length = work.buildEnd - work.start;
      const share = Math.min(1, Math.max(0, (now - work.start) / length));
      ctx.fillStyle = LINE;
      ctx.fillRect(at.x - half, at.y + half, 2 * half, 6);
      ctx.fillStyle = '#ffe45c';
      ctx.fillRect(at.x - half + 1, at.y + half + 1, (2 * half - 2) * share, 4);
    }
    // Ohne Straße liefert sie nichts: deutlich sichtbar.
    if (station.lvl > 0 && !isConnected(state, station)) badge(ctx, at.x + half * 0.7, at.y - half * 0.7, '!', isLinked(state, station) ? '#ffb454' : '#ff5a5a');
    else if (station.lvl > 1 && tile >= 12) badge(ctx, at.x + half * 0.7, at.y - half * 0.7, String(station.lvl), '#4fe3ff');
  }
}

const hints = new WeakMap();

/** Liegt die Fundstelle höchstens HINT Kacheln vor dem gesehenen Land? */
function near(state, world, lode) {
  let known = hints.get(state.known);
  if (!known) hints.set(state.known, (known = new Map()));
  let found = known.get(lode.key);
  if (found === undefined) {
    found = false;
    for (let dy = -HINT; dy <= HINT && !found; dy += 3) {
      for (let dx = -HINT; dx <= HINT && !found; dx += 3) {
        if (dx * dx + dy * dy <= HINT * HINT && isKnown(state, world, lode.x + 1 + dx, lode.y + 1 + dy)) found = true;
      }
    }
    known.set(lode.key, found);
  }
  return found;
}

/** Im Dunkeln knapp vor dem Gesehenen schimmert etwas, ohne die Art. Gibt der Sonde ein Ziel. */
export function drawHints(ctx, { state, world, camera, view, time }) {
  for (const lode of lodesOf(world, state.seed)) {
    if (lode.key in state.found) continue;
    const at = worldToScreen(camera, view, world, lode.x + 1.5, lode.y + 1.5);
    if (at.x < -20 || at.y < -20 || at.x > view.width + 20 || at.y > view.height + 20 || !near(state, world, lode)) continue;
    ctx.globalAlpha = 0.75;
    sparkle(ctx, at.x, at.y, time + lode.x * 130, '#bfe8ff');
    ctx.globalAlpha = 1;
  }
}
