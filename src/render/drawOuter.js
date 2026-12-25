import { dimOf, stageAt } from '../game/condition.js';
import { lodesOf } from '../game/lodes.js';
import { buildingAt } from '../game/build.js';
import { TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { isConnected, isLinked, neighbours, openTiles, rectTiles, roadLevel, roadTiles, stationRect, worldTile } from '../game/roads.js';
import { homePlot, isKnown } from '../game/sight.js';
import { lodeOf, STATION_KINDS, workFor } from '../game/stations.js';
import { badge } from './badge.js';
import { worldToScreen } from './camera.js';
import { drawDock, isFront } from './dockArt.js';
import { drawRoadTile, drawYard } from './roadArt.js';
import { drawGatePosts } from './foundation.js';
import { drawSite } from './siteArt.js';
import { stationArt } from './towerArt.js';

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

/**
 * Wo Straßen in ein Bauwerk münden: [{ tile, inside (Kachel im Bauwerk), dir (hinein) }]. Läuft eine Straße
 * nur daran entlang, gibt es trotzdem nur einen Anschluss: an ihrem Ende, sonst in der Mitte.
 */
export function roadGates(world, rect, has) {
  const cells = new Set(rectTiles(world, rect));
  const touching = new Map();
  for (const inside of cells) {
    for (const tile of neighbours(world, inside)) {
      if (!cells.has(tile) && has(tile)) touching.set(tile, { tile, inside, dir: directions(world, tile, (j) => j === inside)[0] });
    }
  }
  const gates = [];
  for (const [first] of touching) {
    if (!touching.has(first)) continue;
    // Zusammenhängende Kacheln am Rand gehören zu einer Straße.
    const run = [first];
    for (let n = 0; n < run.length; n++) for (const j of neighbours(world, run[n])) if (touching.has(j) && !run.includes(j)) run.push(j);
    run.sort((a, b) => a - b);
    const ends = run.filter((i) => neighbours(world, i).filter(has).length <= 1);
    for (const i of ends.length ? ends : [run[run.length >> 1]]) gates.push(touching.get(i));
    for (const i of run) touching.delete(i);
  }
  return gates;
}

/** Schadensstufe je Weltkachel, nur die beschädigten Straßen. */
export function roadStages(state, world) {
  const out = new Map();
  for (const key of Object.keys(state.wear)) {
    const [kind, seg, tile] = key.split(':');
    if (kind === 'road' && world.segmentIds.includes(Number(seg))) out.set(worldTile(world, { seg: Number(seg), tile: Number(tile) }), stageAt(state, key));
  }
  return out;
}

/** Zeichnet einzelne Straßenkacheln: (Weltkachel, lit, stage, lvl). Gibt die Stelle am Bildschirm zurück. */
export function roadPainter(ctx, { state, world, camera, view, look }, road, planned = new Set(), open = road) {
  const has = (j) => road.has(j) || planned.has(j);
  // Die Straße läuft sichtbar in Basis, Stationen und Außenposten hinein.
  const mouths = new Map();
  const docked = new Set();
  for (const station of state.stations) for (const { tile } of roadGates(world, stationRect(station), has)) docked.add(tile);
  for (const rect of [homePlot(state, world), ...[...state.stations, ...state.outposts].map(stationRect)]) {
    for (const { tile, dir } of roadGates(world, rect, has)) mouths.set(tile, [...(mouths.get(tile) ?? []), dir]);
  }
  return (i, lit, stage = 0, lvl = roadLevel(state, i)) => {
    const at = onScreen(camera, view, world, i);
    if (!at) return null;
    const water = TERRAIN_TYPES[world.terrain[i]] === 'water';
    const [x, y] = [i % world.w, Math.floor(i / world.w)];
    drawRoadTile(ctx, { look, lit, stage, lvl, plain: docked.has(i), glow: stage === 3 ? directions(world, i, (j) => open.has(j)) : [] }, at, camera.tile, [...directions(world, i, has), ...(mouths.get(i) ?? [])], water, x + y);
    return at;
  };
}

/** Plätze unter den angebundenen Stationen. */
function drawYards(ctx, { state, world, camera, view, look }, road, open) {
  for (const station of state.stations) {
    const at = worldToScreen(camera, view, world, station.x + 1.5, station.y + 1.5);
    const reach = camera.tile * 2;
    if (at.x < -reach || at.y < -reach || at.x > view.width + reach || at.y > view.height + reach) continue;
    const gates = roadGates(world, stationRect(station), (i) => road.has(i));
    if (!gates.length) continue;
    const spots = gates.map(({ inside, dir }) => ({
      dir,
      at: dir[0] ? wrapY(world, Math.floor(inside / world.w) - station.y) : (inside % world.w) - station.x,
    }));
    const lvl = Math.max(...gates.map(({ tile }) => roadLevel(state, tile)));
    drawYard(ctx, { look, lit: gates.some(({ tile }) => open.has(tile)), lvl }, at, camera.tile, spots);
  }
}

/** Einfahrten der fertigen Stationen: [{ station, dir, x, y (Weltkacheln, Rand der Station), style }]. */
export function docksOf({ state, world, look }) {
  const road = new Set(roadTiles(world, state.roads));
  if (!road.size) return [];
  const open = openTiles(state);
  return state.stations.filter((s) => s.lvl > 0).flatMap((station) => {
    // Der Stollen von Vanta hat vorn in der Mitte schon ein eigenes Tor mit Schienen.
    const own = (inside, dir) => look === 'vanta' && lodeOf(state, station).kind === 'titan' && isFront(dir) && inside % world.w === station.x + 1;
    return roadGates(world, stationRect(station), (i) => road.has(i))
      .filter(({ inside, dir }) => !own(inside, dir))
      .map(({ tile, inside, dir }) => ({
        station,
        dir,
        x: (inside % world.w) + 0.5 - dir[0] / 2,
        y: Math.floor(inside / world.w) + 0.5 - dir[1] / 2,
        style: { look, lit: open.has(tile), lvl: roadLevel(state, tile), worn: stationLook(state, station) },
      }));
  });
}

/** Vorn liegende Einfahrten stehen vor der Station, alle anderen dahinter. */
function drawDocks(ctx, scene, docks, front) {
  const { world, camera, view } = scene;
  if (camera.tile < 10) return;
  for (const { dir, x, y, style } of docks) {
    if (isFront(dir) !== front) continue;
    const at = worldToScreen(camera, view, world, x, y);
    const reach = camera.tile * 2;
    if (at.x < -reach || at.y < -reach || at.x > view.width + reach || at.y > view.height + reach) continue;
    drawDock(ctx, style, at, camera.tile, dir);
  }
}

/** Wo Straßen in ein Baufeld münden, als Lücken in seiner Mauer: [{ side, at (Kachel) }]. */
export function wallGaps({ state, world }, rect) {
  const road = new Set(roadTiles(world, state.roads));
  if (!road.size) return [];
  return roadGates(world, rect, (i) => road.has(i)).map(({ inside, dir: [dx, dy] }) => ({
    side: dx ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'top' : 'bottom',
    at: dx ? wrapY(world, Math.floor(inside / world.w) - rect.y) : (inside % world.w) - rect.x,
  }));
}

/** Tore in ein Baufeld (Basis oder Außenposten), nach dem Baufeld gezeichnet. */
export function drawGates(ctx, scene, place, rect) {
  const { state, world, camera, view, look } = scene;
  const road = new Set(roadTiles(world, state.roads));
  if (!road.size) return;
  const open = openTiles(state);
  for (const { tile, inside, dir } of roadGates(world, rect, (i) => road.has(i))) {
    const at = onScreen(camera, view, world, inside);
    if (!at) continue;
    const style = { look, lit: open.has(tile), lvl: roadLevel(state, tile) };
    const [x, y] = [(inside % world.w) - rect.x, wrapY(world, Math.floor(inside / world.w) - rect.y)];
    // Der Rahmen des Baufelds bleibt im Tor offen: Sein äußerer Strich verschwindet unter der Straße.
    const [ex, ey] = [at.x - (dir[0] * camera.tile) / 2, at.y - (dir[1] * camera.tile) / 2];
    ctx.save();
    ctx.beginPath();
    const [cw, ch] = dir[0] ? [2, camera.tile] : [camera.tile, 2];
    ctx.rect(ex - cw / 2 - dir[0], ey - ch / 2 - dir[1], cw, ch);
    ctx.clip();
    drawRoadTile(ctx, style, { x: at.x - dir[0] * camera.tile, y: at.y - dir[1] * camera.tile }, camera.tile, [dir], false, 1);
    ctx.restore();
    // Das letzte Stück liegt schon drinnen, außer dort steht etwas.
    if (!buildingAt(place, x, y)) drawRoadTile(ctx, style, at, camera.tile, [[-dir[0], -dir[1]]], false, 1);
    if (camera.tile >= 10) drawGatePosts(ctx, look, { x: ex, y: ey }, camera.tile, dir[0]);
  }
}

export function drawRoads(ctx, scene) {
  const { state, world, camera, now, preview } = scene;
  const built = roadTiles(world, state.roads);
  for (const work of state.works) if (work.kind === 'road') built.push(...builtSoFar(work, now));
  if (!built.length && !preview) return;
  const road = new Set(built);
  const planned = new Set(preview ?? []);
  const open = openTiles(state);
  const stages = roadStages(state, world);
  const draw = roadPainter(ctx, scene, road, planned, open);
  // Beim Ausbau wechselt eine Kachel nach der anderen ihr Aussehen.
  const paved = new Map(state.works.filter((w) => w.kind === 'pave').flatMap((w) => builtSoFar(w, now).map((i) => [i, w.lvl])));
  drawYards(ctx, scene, road, open);
  for (const i of road) draw(i, open.has(i), stages.get(i), paved.get(i));
  for (const i of planned) {
    if (road.has(i)) continue;
    // Geplant: gelb hinterlegt, damit man den Vorschlag auf jedem Boden sieht.
    const at = draw(i, true);
    if (!at) continue;
    ctx.fillStyle = 'rgba(255, 228, 92, 0.35)';
    const size = Math.max(3, camera.tile * 0.8);
    ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  }
}

/** Schaden und Unterversorgung einer Station: dunkel ohne Verbindung oder ohne Energie. */
export function stationLook(state, station) {
  const dark = !isConnected(state, station) || state.res.energy <= 0;
  return { stage: stageAt(state, `station:${station.id}`), dim: dark ? dimOf(0) : 0, seed: station.id };
}

/** Kleines Glitzern, time in ms. */
function sparkle(ctx, x, y, time, color) {
  const size = 1 + (Math.floor(time / 250) % 3);
  ctx.fillStyle = color;
  ctx.fillRect(x - size, y - 1, size * 2 + 1, 2);
  ctx.fillRect(x - 1, y - size, 2, size * 2 + 1);
}

const COLORS = { titan: '#cfe0f5', helium: '#ff9ae0' };

export function drawSites(ctx, scene) {
  const { state, world, camera, view, now, time, look } = scene;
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
  const docks = docksOf(scene);
  drawDocks(ctx, scene, docks, false);
  for (const station of state.stations) {
    const at = visible(station);
    if (!at) continue;
    const lode = lodeOf(state, station);
    const work = workFor(state, 'station', station.id);
    const type = stationArt(look, STATION_KINDS[lode.kind].type, station.lvl);
    if (station.lvl === 0) {
      // Die Fundstelle bleibt sichtbar, darüber wächst die Station.
      drawSite(ctx, lode.kind, at.x, at.y, width, 16);
      ctx.globalAlpha = 0.45;
      drawSite(ctx, type, at.x, at.y, width, 16);
      ctx.globalAlpha = 1;
    } else drawSite(ctx, type, at.x, at.y, width, 16, stationLook(state, station));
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
  drawDocks(ctx, scene, docks, true);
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
