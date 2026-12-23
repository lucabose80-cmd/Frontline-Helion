import { probeAt, probeEndurance, probeHits, shooterAt } from '../game/probes.js';
import { patrolAt, patrolsNear } from '../game/patrols.js';
import { homePlot, inSight } from '../game/sight.js';
import { tilePath } from '../game/paths.js';
import { pathLength, pointAlong } from '../game/route.js';
import { isConnected, roadRoute } from '../game/roads.js';
import { outsideJobs } from '../game/outposts.js';
import { lodeOf } from '../game/stations.js';
import { builtSoFar } from './drawOuter.js';
import { worldToScreen } from './camera.js';
import { beastSprite, figureSprite } from './figures/sprites.js';
import { drawSite } from './siteArt.js';
import { exitDelay, figureShares, GUARDS } from './figures/crowd.js';
import { outpostsOf } from '../game/places.js';

// Alles Bewegliche draußen, auf einer eigenen Ebene über der Karte. Jede Art liefert
// [{ x, y, paint(ctx, at, camera, frame) }]; neue Arten kommen als Eintrag in KINDS dazu.

const EXPLOSION = 2000; // ms

/** Drei Kreaturen hintereinander auf ihrer Runde. */
function patrols({ state, world, camera, view, now, allSight }) {
  const margin = Math.max(view.width, view.height) / camera.tile / 2 + 6;
  return patrolsNear(world, camera.x, camera.y, margin).flatMap((patrol) =>
    [0, 1, 2].flatMap((n) => {
      const p = patrolAt(patrol, now - n * 45000);
      if (!allSight && !inSight(state, world, p.x, p.y, now)) return [];
      const paint = (ctx, at, { tile }, frame) => {
        const sprite = beastSprite((frame >> 2) % 2 ? 'walkA' : 'walkB');
        const width = Math.max(14, tile * 1.2);
        const height = (width * sprite.height) / sprite.width;
        ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2, width, height);
      };
      return [{ x: p.x, y: p.y, paint }];
    }),
  );
}

function losses({ state, now }) {
  return state.probeLosses.map(({ x, y, at }) => ({
    x,
    y,
    paint(ctx, p, { tile }, frame) {
      drawSite(ctx, 'debris', p.x, p.y, tile * 1.5, 16);
      const age = now - at;
      if (age >= EXPLOSION) return;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + i;
        const radius = 6 + (frame % 6) * 4;
        ctx.fillStyle = i % 2 ? '#ffe45c' : '#ff7a1a';
        ctx.fillRect(p.x + Math.cos(angle) * radius - 2, p.y + Math.sin(angle) * radius - 2, 4, 4);
      }
    },
  }));
}

/** Schüsse auf eine Sonde und die Sonde selbst. */
function probes({ state, world, now }) {
  return state.probes.map((probe) => {
    const here = probeAt(probe, now);
    const shooter = shooterAt(state, world, here, now);
    const hits = probeHits(state, world, probe, now);
    const endurance = probeEndurance(state);
    return {
      x: here.x,
      y: here.y,
      paint(ctx, at, camera, frame) {
        if (shooter && frame % 6 < 3) {
          const from = worldToScreen(camera, this.view, world, shooter.x, shooter.y);
          for (const [width, color] of [[5, '#ff5a5a88'], [2, '#ffe9a0']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(at.x, at.y);
            ctx.stroke();
          }
          ctx.fillStyle = '#ffe45c';
          for (let i = 0; i < 4; i++) ctx.fillRect(at.x + ((i * 11 + frame * 5) % 18) - 9, at.y + ((i * 7 + frame * 3) % 18) - 9, 3, 3);
        }
        drawSite(ctx, 'probe', at.x, at.y - ((frame >> 2) % 2), camera.tile * 1.5, 24);
        if (!hits) return;
        for (let i = 0; i < endurance; i++) {
          ctx.fillStyle = '#04060b';
          ctx.fillRect(at.x - endurance * 3 + i * 6, at.y + 13, 6, 6);
          ctx.fillStyle = i < endurance - hits ? '#7ddc6f' : '#8e2433';
          ctx.fillRect(at.x - endurance * 3 + i * 6 + 1, at.y + 14, 4, 4);
        }
      },
    };
  });
}

const paths = new Map();
/** Weg eines Auftrags vom Baufeld zu seiner Stelle, je Auftrag einmal gerechnet. */
export function wayTo(state, world, work) {
  const id = `${state.seed}/${work.key ?? work.id}/${work.start}`;
  let way = paths.get(id);
  if (!way) {
    let { x, y } = work;
    if (work.kind === 'road') {
      [x, y] = [work.tiles[0] % world.w, Math.floor(work.tiles[0] / world.w)];
    } else if (work.kind === 'station') {
      const station = state.stations.find((s) => s.id === work.station);
      [x, y] = [station.x + 1, station.y + 1];
    } else if (work.kind === 'found') [x, y] = [x + 4, y + 4];
    if (paths.size >= 64) paths.delete(paths.keys().next().value);
    paths.set(id, (way = tilePath(world, homePlot(state, world), x, y).points));
  }
  return way;
}

/** Plätze der Figuren eines Trupps in Grafik-Pixeln, bis zu fünf. */
const SPOTS = [[0, 4], [-8, 0], [8, 0], [-14, 6], [14, 6]];

/** Die Leute eines Trupps dicht beieinander; weit weg ein heller Punkt. */
function crewPainter(faction, pose, count) {
  return (ctx, at, { tile }, frame) => {
    if (tile < 14) {
      ctx.fillStyle = '#04060b';
      ctx.fillRect(at.x - 4, at.y - 4, 8, 8);
      ctx.fillStyle = '#ffe45c';
      ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
      return;
    }
    const scale = tile / 16;
    for (let n = 0; n < Math.min(count, SPOTS.length); n++) {
      const step = (frame + n) >> 1;
      const name = pose === 'walk' ? (step % 2 ? 'walkA' : 'walkB') : (step >> 1) % 2 ? 'buildA' : 'buildB';
      const sprite = figureSprite(faction, name, n % 2 === 0 && n > 0);
      const [dx, dy] = SPOTS[n].map((v) => v * scale);
      ctx.drawImage(sprite, at.x + dx - (sprite.width * scale) / 2, at.y + dy - sprite.height * scale, sprite.width * scale, sprite.height * scale);
      if (name === 'buildB') {
        ctx.fillStyle = '#ffe45c';
        ctx.fillRect(at.x + dx + 5 * scale, at.y + dy - 3 * scale - ((frame + n) % 3), 2, 2);
      }
    }
  };
}

/** Zuletzt gesehene Aufträge, damit der Trupp nach getaner Arbeit sichtbar heimläuft. Nur Anzeige. */
const away = new Map();

/** Bautrupps draußen: hinrennen, arbeiten, zurückrennen. */
function crews({ state, world, now, faction }) {
  const out = [];
  const live = new Set();
  const shares = figureShares(state).crews;
  for (const work of outsideJobs(state)) {
    if (work.crew === null) continue;
    const key = `${state.seed}/${work.key}`;
    live.add(key);
    const way = wayTo(state, world, work);
    const count = shares.get(work.crew);
    // Nach der Gründung bleiben die Wachen dort.
    const home = Math.max(0, count - (work.kind === 'found' ? GUARDS : 0));
    away.set(key, { seed: state.seed, way, march: work.march, buildEnd: work.buildEnd, count: home });
    // Erst wenn die Leute aus dem Baufeld sind, erscheinen sie draußen.
    const gone = exitDelay(work);
    if (now - work.start < gone) continue;
    const share = (now - work.start - gone) / (work.march * 1000 - gone);
    if (share < 1) {
      out.push({ ...pointAlong(way, pathLength(way) * Math.max(0, share)), paint: crewPainter(faction, 'walk', count) });
      continue;
    }
    let at = way[way.length - 1];
    if (work.kind === 'road') {
      const tile = work.tiles[Math.min(work.tiles.length - 1, builtSoFar(work, now).length)];
      at = { x: (tile % world.w) + 0.5, y: Math.floor(tile / world.w) + 0.5 };
    }
    const below = { road: 0.3, post: 1.2, found: 1, station: 2.3 }[work.kind];
    out.push({ x: at.x, y: at.y + below, paint: crewPainter(faction, 'build', count) });
  }
  for (const [key, gone] of away) {
    if (live.has(key)) continue;
    const share = (now - gone.buildEnd) / (gone.march * 1000);
    // Abgebrochene (noch nicht fällige) verschwinden sofort.
    if (gone.seed !== state.seed || share < 0 || share >= 1) away.delete(key);
    else out.push({ ...pointAlong(gone.way, pathLength(gone.way) * (1 - share)), paint: crewPainter(faction, 'walk', gone.count) });
  }
  return out;
}

/** Wachen stehen vor dem Leitstand ihres Außenpostens. */
function guards({ state, camera, faction }) {
  if (camera.tile < 14) return [];
  const { guards: count } = figureShares(state);
  return outpostsOf(state)
    .flatMap((post) => [2.4, 5.6].map((dx) => ({ x: post.x + dx, y: post.y + 5.6 })))
    .slice(0, count)
    .map((at, n) => ({
      ...at,
      paint(ctx, p, { tile }) {
        const sprite = figureSprite(faction, 'stand', n % 2 === 1);
        const scale = tile / 16;
        ctx.drawImage(sprite, p.x - (sprite.width * scale) / 2, p.y - sprite.height * scale, sprite.width * scale, sprite.height * scale);
      },
    }));
}

const CARGO = { titan: '#cfe0f5', helium: '#ff7ad9' };
const TRUCK_SPEED = 1.5; // Kacheln je Sekunde
const routes = new WeakMap();

/** Transporter pendeln auf der Straße, einer je 15 Kacheln, beladen auf dem Heimweg. */
function trucks({ state, world, camera, now }) {
  if (camera.tile < 6) return [];
  return [...state.stations, ...state.outposts].flatMap((station) => {
    // Außenposten haben keine Stufe, ihnen wird Nachschub gebracht.
    if (station.lvl === 0 || !isConnected(state, station)) return [];
    let route = routes.get(state.roads)?.get(station.id);
    if (!route) {
      if (!routes.has(state.roads)) routes.set(state.roads, new Map());
      routes.get(state.roads).set(station.id, (route = roadRoute(state, station)));
    }
    if (!route.length) return [];
    const length = Math.max(1, pathLength(route));
    const count = Math.max(1, Math.floor(length / 15));
    const post = Boolean(station.buildings);
    const color = post ? '#7ddc6f' : CARGO[lodeOf(state, station).kind];
    return Array.from({ length: count }, (_, n) => {
      const phase = ((now / 1000) * TRUCK_SPEED + (n * 2 * length) / count + station.id * 7) % (2 * length);
      const home = phase > length;
      const at = pointAlong(route, home ? 2 * length - phase : phase);
      return {
        ...at,
        paint(ctx, p, { tile }) {
          const unit = Math.max(1, Math.round(tile / 10));
          ctx.fillStyle = '#04060b';
          ctx.fillRect(p.x - 3 * unit, p.y - 3 * unit, 6 * unit, 6 * unit);
          ctx.fillStyle = '#ffb454';
          ctx.fillRect(p.x - 2 * unit, p.y - 2 * unit, 4 * unit, 4 * unit);
          ctx.fillStyle = home !== post ? color : '#2f3b54';
          ctx.fillRect(p.x - unit, p.y - unit, 2 * unit, 2 * unit);
        },
      };
    });
  });
}

const KINDS = [trucks, guards, crews, patrols, losses, probes];

/** Zeichnet alles Sichtbare. Gibt zurück, ob etwas im Bild war. */
export function drawMovers(ctx, scene, frame) {
  const { camera, view, world } = scene;
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.imageSmoothingEnabled = false;
  let any = false;
  for (const kind of KINDS) {
    for (const item of kind(scene)) {
      const at = worldToScreen(camera, view, world, item.x, item.y);
      if (at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40) continue;
      item.view = view;
      item.paint(ctx, at, camera, frame);
      any = true;
    }
  }
  return any;
}
