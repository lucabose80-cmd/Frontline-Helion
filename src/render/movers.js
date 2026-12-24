import { probeAt, probeEndurance, probeHits, shooterAt } from '../game/probes.js';
import { bossMovers, nestMovers } from './wildlife.js';
import { patrolSpot, patrolsNear } from '../game/patrols.js';
import { homePlot, inSight } from '../game/sight.js';
import { tilePath } from '../game/paths.js';
import { pathLength, pointAlong } from '../game/route.js';
import { activeCuts, isConnected, isLinked, roadLegs, roadLevel, roadTarget, stationRect, tilePoints, worldTile } from '../game/roads.js';
import { ROAD_MAX_LEVEL } from '../game/paving.js';
import { battleMovers, defendingPosts } from './effects/drawBattle.js';
import { idleTurrets } from './effects/aim.js';
import { guardSpots, homeHouses, homeSpots } from './effects/patrol.js';
import { damageMovers, repairMovers } from './effects/drawRaids.js';
import { outsideJobs } from '../game/outposts.js';
import { lodeOf } from '../game/stations.js';
import { drawDock, isFront } from './dockArt.js';
import { builtSoFar, docksOf } from './drawOuter.js';
import { worldToScreen } from './camera.js';
import { beastSprite, figureSprite } from './figures/sprites.js';
import { paintGuard } from './figures/guard.js';
import { drawTrain, trainLength } from './truckArt.js';
import { drawSite } from './siteArt.js';
import { buildingAt } from '../game/build.js';
import { deltaY } from '../game/ring.js';
import { exitDelay, figureShares, GUARDS } from './figures/crowd.js';
import { outpostsOf } from '../game/places.js';
import { guardHouse } from '../game/raiders.js';

// Alles Bewegliche draußen, auf einer eigenen Ebene über der Karte. Jede Art liefert
// [{ x, y, paint(ctx, at, camera, frame) }]; neue Arten kommen als Eintrag in KINDS dazu.

const EXPLOSION = 2000; // ms

/** Drei Kreaturen auf ihrer Runde: Sie laufen um die Mitte herum, halten an und schnüffeln. */
function patrols({ state, world, camera, view, now, allSight, replay }) {
  // Der Rückblick zeigt nur, wer damals dabei war.
  if (replay) return [];
  const margin = Math.max(view.width, view.height) / camera.tile / 2 + 6;
  return patrolsNear(world, camera.x, camera.y, margin).flatMap((patrol) =>
    [0, 1, 2].flatMap((n) => {
      const middle = patrolSpot(state, world, patrol, now);
      const { dx, dy, moving } = roam(n, now);
      const p = { x: middle.x + dx, y: middle.y + dy };
      if (!allSight && !inSight(state, world, p.x, p.y, now)) return [];
      const paint = (ctx, at, { tile }, frame) => {
        const sprite = beastSprite(moving && (frame >> 1) % 2 ? 'walkB' : 'walkA');
        const sniff = !moving && (frame + n * 7) % 20 < 6 ? ((frame >> 1) % 2) * Math.max(1, tile / 16) : 0;
        const width = Math.max(14, tile * 1.2);
        const height = (width * sprite.height) / sprite.width;
        ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2 + sniff, width, height);
      };
      return [{ x: p.x, y: p.y, paint }];
    }),
  );
}

/** Wohin die n-te Kreatur vom Mittelpunkt ihrer Patrouille gerade läuft, in Kacheln. */
export function roam(n, now) {
  const span = 2600 + n * 700;
  const turn = Math.floor(now / span);
  const spot = (k) => {
    const angle = (n / 3) * Math.PI * 2 + ((k * 73 + n * 31) % 10) * 0.25;
    const far = 0.7 + ((k * 37 + n * 17) % 7) * 0.18;
    return [Math.cos(angle) * far, Math.sin(angle) * far];
  };
  const [ax, ay] = spot(turn);
  const [bx, by] = spot(turn + 1);
  const share = Math.min(1, (now % span) / 1500);
  return { dx: ax + (bx - ax) * share, dy: ay + (by - ay) * share, moving: share < 1 };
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
    if (work.kind === 'road' || work.kind === 'pave') {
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
    // Ein Reparaturtrupp ist mit der Ankunft fertig.
    let at = way[way.length - 1];
    if (work.kind === 'road' || work.kind === 'pave') {
      const tile = work.tiles[Math.min(work.tiles.length - 1, builtSoFar(work, now).length)];
      at = { x: (tile % world.w) + 0.5, y: Math.floor(tile / world.w) + 0.5 };
    }
    const below = { road: 0.3, pave: 0.3, post: 1.2, found: 1, station: 2.3, tower: 1, repair: 0.4 }[work.kind];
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

/** Wachen gehen im Außenposten ihre Runde, laufen die Straße ab oder gehen zu Hause um ihr Haus. */
function guards(scene) {
  const { state, world, camera, faction, now } = scene;
  if (camera.tile < 14) return [];
  // Wer gerade kämpft, geht nicht zugleich Streife.
  const fighting = defendingPosts(scene);
  const { guards: count } = figureShares(state);
  const outside = outpostsOf(state)
    .filter((post) => !fighting.has(post.id))
    // Ohne Wachstube sind es nur Bewohner, die kämpfen nicht.
    .flatMap((post) => guardSpots(state, world, post, now).map((at) => ({ ...at, bare: !guardHouse(state, post) })))
    .slice(0, count);
  const home = homeHouses(state)
    .filter((b) => !fighting.has(`base:${b.id}`))
    .flatMap((b) => homeSpots(state, world, b, now));
  return [...outside, ...home].map((at) => ({
    ...at,
    paint: (ctx, p, { tile }, frame) => paintGuard(ctx, faction, (frame >> 1) % 2 ? 'walkA' : 'walkB', at.left, p, tile / 16, at.bare),
  }));
}

const CARGO = { titan: '#cfe0f5', helium: '#ff7ad9' };
const SUPPLY = '#7ddc6f';
const TRUCK_SPEED = 1.5; // Kacheln je Sekunde
const DOCK = 0.8; // so viele Kacheln fährt ein Zug ins Bauwerk
const TRUCK_GAP = 9; // Kacheln je Transporter
const routes = new WeakMap();

/**
 * Alle Teilstrecken, auf denen gefahren wird: { from, to, points, out, cargo, gap, waits }. An jedem
 * Außenposten und jeder Station wird umgeladen, deshalb pendeln die Transporter nur zwischen zwei Orten.
 * out: Nachschub fährt hinaus, cargo: Farben der Fracht nach Hause. gap: Kachel der Unterbrechung oder -1.
 * waits: Die Kette ist schon weiter vorn unterbrochen, hier steht alles.
 */
function supplyLegs(state, world) {
  const cuts = activeCuts(state);
  const key = cuts.map((c) => c.key).join();
  const known = routes.get(state.roads);
  if (known?.key === key && known.stations === state.stations && known.outposts === state.outposts) return known.legs;
  const broken = new Set(cuts.filter((c) => c.kind === 'road').map((c) => worldTile(world, c)));
  const legs = new Map();
  for (const target of [...state.stations, ...state.outposts]) {
    if (target.lvl === 0 || !isLinked(state, target)) continue;
    const connected = isConnected(state, target);
    const way = roadLegs(state, target);
    const gaps = way.map(({ tiles }) => (connected ? -1 : tiles.findIndex((i) => broken.has(i))));
    const first = gaps.findIndex((gap) => gap >= 0);
    // Eine getroffene Station ruht, ihre Straße ist frei.
    if (!connected && first < 0) continue;
    way.forEach(({ from, to, tiles }, n) => {
      const id = `${from}/${to}/${tiles[0]}/${tiles.length}`;
      let leg = legs.get(id);
      if (!leg) {
        const points = tilePoints(world, tiles);
        const [start, end] = [from, to].map((at) => (at === null ? homePlot(state, world) : stationRect(roadTarget(state, at))));
        points.unshift(within(world, start, points[0]));
        points.push(within(world, end, points[points.length - 1]));
        legs.set(id, (leg = { from, to, tiles, points, out: false, cargo: [], gap: gaps[n], waits: first >= 0 && n > first }));
      }
      // Von einem abgeschnittenen Ziel kommt nur auf den Strecken hinter der Lücke noch etwas an.
      if (!connected && n < first) return;
      if (target.buildings) leg.out = true;
      else {
        const color = CARGO[lodeOf(state, target).kind];
        if (!leg.cargo.includes(color)) leg.cargo.push(color);
      }
    });
  }
  const { stations, outposts } = state;
  routes.set(state.roads, { key, stations, outposts, legs: [...legs.values()] });
  return routes.get(state.roads).legs;
}

/** Ein kleines Stück ins Bauwerk hinein: Dort verschwinden die Züge und kommen wieder heraus. */
function within(world, rect, { x, y }) {
  const top = y - deltaY(world, rect.y, y);
  const inside = { x: Math.min(rect.x + rect.w - 0.5, Math.max(rect.x + 0.5, x)), y: Math.min(top + rect.h - 0.5, Math.max(top + 0.5, y)) };
  return { x: x + (inside.x - x) * DOCK, y: y + (inside.y - y) * DOCK };
}

/** Rotes Ausrufezeichen über einem wartenden Transporter. */
function halt(ctx, p, tile) {
  const unit = Math.max(1, Math.round(tile / 10));
  ctx.fillStyle = '#04060b';
  ctx.fillRect(p.x - 2 * unit, p.y - 10 * unit, 4 * unit, 7 * unit);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(p.x - unit, p.y - 9 * unit, 2 * unit, 3 * unit);
  ctx.fillRect(p.x - unit, p.y - 5 * unit, 2 * unit, unit);
}

/** Transporter pendeln auf jeder Teilstrecke, einer je TRUCK_GAP Kacheln: hin mit Nachschub, zurück mit Fracht. */
function trucks({ state, world, camera, now, faction }) {
  if (camera.tile < 6) return [];
  return supplyLegs(state, world).flatMap(({ to, tiles, points, out, cargo, gap, waits }) => {
    const length = Math.max(1, pathLength(points));
    const count = Math.max(1, Math.round(length / TRUCK_GAP));
    // Das schwächste Stück der Strecke bestimmt, was darauf fahren kann.
    const lvl = tiles.reduce((least, i) => Math.min(least, roadLevel(state, i)), ROAD_MAX_LEVEL);
    const queue = trainLength(faction, lvl) + 0.8;
    return Array.from({ length: count }, (_, n) => {
      const phase = ((now / 1000) * TRUCK_SPEED + (n * 2 * length) / count + to * 7) % (2 * length);
      let home = phase > length;
      let d = home ? 2 * length - phase : phase;
      if (waits) {
        // Ohne Nachschub von vorn stehen sie leer am Umschlagplatz.
        home = false;
        d = Math.min(length, DOCK + n * queue + queue - 0.8);
      } else if (gap >= 0) {
        // Vor der Lücke stauen sie sich von beiden Seiten.
        const hole = DOCK + gap;
        home = n % 2 === 1 && gap + 1 < tiles.length;
        d = home ? Math.min(length, hole + 1 + (n >> 1) * queue) : Math.max(0, hole - 1 - (n >> 1) * queue);
      }
      const load = home ? (cargo[n % cargo.length] ?? null) : out && !waits ? SUPPLY : null;
      const head = pointAlong(points, d);
      const way = home ? -1 : 1;
      return {
        ...head,
        paint(ctx, p, { tile }, frame) {
          const place = (back) => {
            const at = d - way * back;
            // Was noch oder schon im Bauwerk ist, sieht man nicht.
            if (at < 0.3 || at > length - 0.3) return null;
            const here = pointAlong(points, at);
            const [a, b] = [pointAlong(points, at - 0.05), pointAlong(points, at + 0.05)];
            const [dx, dy] = [(b.x - a.x) * way, (b.y - a.y) * way];
            const dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy) || 1];
            return { x: p.x + (here.x - head.x) * tile, y: p.y + (here.y - head.y) * tile, dir };
          };
          drawTrain(ctx, faction, { lvl, load, frame }, place, tile);
          if ((waits || gap >= 0) && n < 2) halt(ctx, p, tile);
        },
      };
    });
  });
}

/** Die Tore der Einfahrten noch einmal über den Zügen: So fahren sie sichtbar darunter hindurch. */
function docks({ state, world, camera, faction }) {
  if (camera.tile < 10) return [];
  return docksOf({ state, world, look: faction })
    .filter(({ dir, style }) => style.lit && !isFront(dir))
    .map(({ x, y, dir, style }) => ({ x, y, paint: (ctx, p, { tile }) => drawDock(ctx, style, p, tile, dir, false) }));
}

/** Platz für Kisten: im Außenposten neben dem Tor der Straße, ist dort nichts frei, im Tor selbst. */
function depotSpot(world, post, start) {
  const x = Math.min(post.w - 1, Math.max(0, Math.floor(start.x) - post.x));
  const y = Math.min(post.h - 1, Math.max(0, Math.floor(deltaY(world, post.y, start.y))));
  // Kommt die Straße von der Seite, liegen die Kisten darüber oder darunter, sonst links oder rechts.
  const sideways = Math.floor(start.x) !== post.x + x;
  const free = [1, -1].map((n) => (sideways ? [x, y + n] : [x + n, y])).find(([a, b]) => a >= 0 && b >= 0 && a < post.w && b < post.h && !buildingAt(post, a, b));
  const [a, b] = free ?? [x, y];
  return { x: post.x + a + 0.5, y: post.y + b + 0.5 };
}

/** Kisten am Umschlagplatz: wo die Straße an einem Außenposten weiterführt. */
function depots({ state, world, camera }) {
  if (camera.tile < 14) return [];
  return supplyLegs(state, world)
    .map((leg) => ({ ...leg, post: state.outposts.find((o) => o.id === leg.from) }))
    .filter(({ post }) => post)
    .map(({ post, points, out, cargo, waits }) => ({
      ...depotSpot(world, post, points[1]),
      paint(ctx, p, { tile }) {
        const u = tile / 16;
        const crate = (color, x, y) => {
          ctx.fillStyle = '#04060b';
          ctx.fillRect(p.x + x * u, p.y + y * u, 6 * u, 6 * u);
          ctx.fillStyle = color;
          ctx.fillRect(p.x + (x + 1) * u, p.y + (y + 1) * u, 4 * u, 4 * u);
          ctx.fillStyle = '#04060b';
          ctx.fillRect(p.x + (x + 1) * u, p.y + (y + 2.5) * u, 4 * u, u);
        };
        // Unterbrochen: Die Vorräte sind weg, nur leere graue Kisten stehen da.
        const colors = [...(out ? [SUPPLY] : []), ...cargo];
        [0, 1, 2].map((n) => colors[n % colors.length]).forEach((color, n) => crate(waits ? '#5a6478' : color, [-7, 0, -4][n], [0, 0, -6][n]));
      },
    }));
}

const KINDS = [depots, trucks, docks, repairMovers, idleTurrets, guards, crews, nestMovers, patrols, bossMovers, battleMovers, damageMovers, losses, probes];

/** Zeichnet alles Sichtbare. Gibt zurück, ob etwas im Bild war. */
export function drawMovers(ctx, scene, frame) {
  const { camera, view, world } = scene;
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.imageSmoothingEnabled = false;
  let any = false;
  // Im Rückblick tritt alles zurück, was nicht kämpft.
  if (scene.replay) {
    ctx.fillStyle = '#04060b70';
    ctx.fillRect(0, 0, view.width, view.height);
  }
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
