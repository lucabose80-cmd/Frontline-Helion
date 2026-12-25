import { dronesAt, isAlive, stepMs, typeOf } from '../game/flight.js';
import { probeAt, probeHits, shooterAt } from '../game/probes.js';
import { PROBE_LOOKS } from './probeArt.js';
import { toWater } from './lanes.js';
import { wetness } from '../game/dry.js';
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
import { buildingMovers, ignitionMovers } from './effects/buildingEffects.js';
import { constructionMovers } from './scaffold.js';
import { builtSoFar, docksOf } from './drawOuter.js';
import { badge } from './badge.js';
import { worldToScreen } from './camera.js';
import { broodOf, drawBeast } from './figures/beast.js';
import { FACTIONS, figureSprite } from './figures/sprites.js';
import { paintGuard } from './figures/guard.js';
import { drawTrain, trainLength } from './truckArt.js';
import { drawSite } from './siteArt.js';
import { buildingAt } from '../game/build.js';
import { sectorOf } from '../game/explore.js';
import { deltaY } from '../game/ring.js';
import { exitDelay, figureShares, GUARDS } from './figures/crowd.js';
import { HOME, outpostsOf } from '../game/places.js';
import { siteOf } from '../game/nests.js';
import { guardHouse } from '../game/raiders.js';
import { SORTIE_MS } from '../game/balance.js';

// Alles Bewegliche draußen, auf einer eigenen Ebene über der Karte. Jede Art liefert
// [{ x, y, paint(ctx, at, camera, frame) }]; neue Arten kommen als Eintrag in KINDS dazu.

const EXPLOSION = 2000; // ms

/** Drei Kreaturen auf ihrer Runde: Sie laufen um die Mitte herum, halten an und schnüffeln. */
function patrols({ state, world, camera, view, now, allSight, replay }) {
  // Der Rückblick zeigt nur, wer damals dabei war.
  if (replay) return [];
  const margin = Math.max(view.width, view.height) / camera.tile / 2 + 6;
  return patrolsNear(world, camera.x, camera.y, margin).flatMap((patrol) => {
    const nest = world.sites.find((s) => s.kind === 'nest' && sectorOf(world, s.x, s.y) === patrol.sector);
    const brood = nest ? broodOf(nest.key) : 0;
    const middle = patrolSpot(state, world, patrol, now);
    // Am Ufer bleiben sie dichter beisammen.
    const wide = toWater(state, world, middle.x, middle.y, ROAM) / ROAM;
    return [0, 1, 2].flatMap((n) => {
      const { dx, dy, moving, left } = roam(n, now);
      const p = { x: middle.x + dx * wide, y: middle.y + dy * wide };
      if (!allSight && !inSight(state, world, p.x, p.y, now)) return [];
      const paint = (ctx, at, { tile }, frame) => {
        const sniff = !moving && (frame + n * 7) % 20 < 6 ? ((frame >> 1) % 2) * Math.max(1, tile / 16) : 0;
        drawBeast(ctx, { x: at.x, y: at.y + sniff }, tile, frame, { brood, n, left, pose: moving ? 'walk' : 'look' });
      };
      return [{ x: p.x, y: p.y, paint }];
    });
  });
}

const ROAM = 1.8; // so weit streunen sie höchstens, in Kacheln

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
  return { dx: ax + (bx - ax) * share, dy: ay + (by - ay) * share, moving: share < 1, left: bx < ax };
}

function losses({ state, now }) {
  return state.probeLosses.map(({ x, y, at, kind }) => ({
    x,
    y,
    paint(ctx, p, { tile }, frame) {
      drawSite(ctx, PROBE_LOOKS[kind].wreck, p.x, p.y, tile * 1.5, 16);
      const age = now - at;
      if (age >= EXPLOSION) return;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + i;
        const radius = 6 + (frame % 6) * 4;
        ctx.fillStyle = i % 2 ? PROBE_LOOKS[kind].color : '#ffe45c';
        ctx.fillRect(p.x + Math.cos(angle) * radius - 2, p.y + Math.sin(angle) * radius - 2, 4, 4);
      }
    },
  }));
}

const LEAP_TRAIL = 900; // ms
const LANDING = 700; // ms, so lange staubt es nach dem Aufschlag

/** Schuss einer Stellung oder Basis auf eine Sonde, mit Funken am Ziel. */
function paintShot(ctx, from, at, frame) {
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

const SPIT = 12; // Bilder von einem Speien bis zum nächsten
const SPIT_FLIGHT = 7;
const GIFT = ['#a6e34a', '#dcff8a', '#5b9a1f'];

/** Kreaturen und Bosse speien Gift: ein Batzen im Bogen mit Tropfen dahinter, dann spritzt es. size: Kacheln. */
function paintSpit(ctx, from, at, tile, frame, size) {
  const beat = frame % SPIT;
  const big = Math.max(5, tile * size);
  const blob = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - r), Math.round(y - r / 2), Math.round(r * 2), Math.round(r));
    ctx.fillRect(Math.round(x - r / 2), Math.round(y - r), Math.round(r), Math.round(r * 2));
  };
  if (beat < SPIT_FLIGHT) {
    const arc = Math.max(12, Math.hypot(at.x - from.x, at.y - from.y) * 0.3);
    for (const back of [2, 1, 0]) {
      const share = (beat + 1 - back * 0.8) / SPIT_FLIGHT;
      if (share <= 0) continue;
      const [x, y] = [from.x + (at.x - from.x) * share, from.y + (at.y - from.y) * share - Math.sin(share * Math.PI) * arc];
      const r = (big / 2) * (1 - back * 0.28);
      if (!back) blob(x, y, r + 2, '#04060b');
      blob(x, y, r, back ? GIFT[2] : GIFT[0]);
      if (!back) blob(x - r * 0.3, y - r * 0.3, r * 0.35, GIFT[1]);
    }
    return;
  }
  const far = (beat - SPIT_FLIGHT + 1) * big * 0.35;
  for (let i = 0; i < 9; i++) {
    const [x, y] = [at.x + Math.cos(i * 2.4) * far, at.y + Math.sin(i * 2.4) * far * 0.7 + (beat - SPIT_FLIGHT) * 2];
    blob(x, y, Math.max(2, big * 0.16), GIFT[i % 3]);
  }
}

/** Was um die Sonde herum zu sehen ist: Lichtkreis, Schimmer, Schatten am Boden oder Staub. */
function paintAura(ctx, kind, at, tile, { frame, still, fall, landed }) {
  if (kind === 'light') {
    ctx.fillStyle = frame % 8 < 4 ? '#e8fbff30' : '#e8fbff24';
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + tile * 0.6, Math.max(14, tile * 1.3), Math.max(8, tile * 0.7), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'shadow' && !still) {
    ctx.fillStyle = '#b18cff28';
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + 2, Math.max(13, tile), Math.max(7, tile * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fall > 0) {
    ctx.fillStyle = '#04060b66';
    const r = Math.max(4, tile * 0.8 * (1 - fall / 2));
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + 4, r, r / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (landed < LANDING) {
    ctx.fillStyle = '#b9a58a';
    const far = 8 + (landed / LANDING) * Math.max(12, tile * 1.2);
    for (let i = 0; i < 10; i++) ctx.fillRect(at.x + Math.cos(i * 0.63) * far - 2, at.y + 6 + (Math.sin(i * 0.63) * far) / 2 - 2, 4, 4);
  }
}

/** Kästchen unter der Sonde: was sie noch aushält. Erst ab dem ersten Treffer. */
function paintHealth(ctx, at, hits, endurance) {
  const size = endurance > 6 ? 4 : 6;
  for (let i = 0; i < endurance; i++) {
    const x = at.x + (i - endurance / 2) * size;
    ctx.fillStyle = '#04060b';
    ctx.fillRect(x, at.y + 13, size, 6);
    ctx.fillStyle = i < endurance - hits ? '#7ddc6f' : '#8e2433';
    ctx.fillRect(x + 1, at.y + 14, size - 2, 4);
  }
}

/** Die Sonden mit allen Drohnen, die noch fliegen, und den Schüssen auf sie. */
function probes({ state, world, now }) {
  return state.probes.flatMap((probe) => {
    const { kind, start, leapt } = probe;
    const look = PROBE_LOOKS[kind];
    const { endurance, fall } = typeOf(probe);
    const k = (now - start) / stepMs(probe);
    const hits = probeHits(state, world, probe, now);
    const still = k >= pathLength(probe.points);
    // Anteil des Falls, der noch vor ihr liegt.
    const falling = fall ? Math.max(0, start - now) / fall : 0;
    return dronesAt(probe, k)
      .map((here, i) => ({ here, i }))
      .filter(({ i }) => isAlive({ kind, hits }, i))
      .map(({ here, i }) => {
        const shooter = falling || state.immortal ? null : shooterAt(state, world, here, now, kind);
        return {
          x: here.x,
          y: here.y,
          paint(ctx, at, camera, frame) {
            const { tile } = camera;
            if (leapt && now - leapt.at < LEAP_TRAIL) {
              const from = worldToScreen(camera, this.view, world, leapt.x, leapt.y);
              ctx.globalAlpha = 1 - (now - leapt.at) / LEAP_TRAIL;
              for (const [width, color] of [[10, '#4fe3ff55'], [4, '#e8fbff']]) {
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.beginPath();
                ctx.moveTo(from.x, from.y);
                ctx.lineTo(at.x, at.y);
                ctx.stroke();
              }
              ctx.globalAlpha = 1;
            }
            if (shooter) {
              const from = worldToScreen(camera, this.view, world, shooter.x, shooter.y);
              if (shooter.by === 'boss') paintSpit(ctx, { x: from.x, y: from.y + tile * 0.3 }, at, tile, frame + i * 5, 0.8);
              else if (shooter.by === 'patrol') paintSpit(ctx, from, at, tile, frame + i * 5, 0.4);
              else if (frame % 6 < 3) paintShot(ctx, from, at, frame);
            }
            paintAura(ctx, kind, at, tile, { frame, still, fall: falling, landed: now - start });
            // Im Stand lauert das Schattenauge halb durchsichtig, der Bunker steht fest am Boden.
            const hidden = kind === 'shadow' && still;
            const bob = falling || look.stand !== look.fly ? 0 : ((frame + i * 6) >> 2) % 2;
            ctx.globalAlpha = hidden ? (frame % 40 < 3 ? 0.3 : 0.55) : 1;
            const lift = falling * Math.max(90, tile * 5);
            drawSite(ctx, falling ? look.fly : look.stand, at.x, at.y - bob - lift, tile * 1.5, 24);
            ctx.globalAlpha = 1;
            if (hits[i]) paintHealth(ctx, at, hits[i], endurance);
          },
        };
      });
  });
}

const MARCH = 1; // Kacheln je Sekunde, so schnell sieht man die Wache zum Nest laufen
const BESIDE = 2; // Kacheln vor dem Nest bleibt sie stehen
const sortieWays = new Map();

/** Weg einer Elitewache von ihrer Wachstube zum Nest. */
function sortieWay(state, world, { nest, house, place, start }) {
  const key = `${state.seed}/${house}/${start}`;
  let way = sortieWays.get(key);
  if (!way) {
    const site = world.sites.find((s) => s.key === siteOf(nest));
    const post = place === HOME ? homePlot(state, world) : state.outposts.find((o) => o.id === place);
    if (!site || !post) return null;
    if (sortieWays.size >= 16) sortieWays.delete(sortieWays.keys().next().value);
    sortieWays.set(key, (way = tilePath(world, post, site.x, site.y, wetness(state, world)).points));
  }
  return way;
}

/** Elitewachen beim Gegenschlag: hin, am Nest kämpfen und zurück. Ein Rückblick zeigt sie nicht, sie gehören zu heute. */
function sorties({ state, world, camera, now, faction, replay }) {
  if (replay) return [];
  return state.sorties.flatMap((sortie) => {
    const age = now - sortie.start;
    const left = 2 * SORTIE_MS - age;
    const way = age >= 0 && left > 0 ? sortieWay(state, world, sortie) : null;
    if (!way) return [];
    const length = Math.max(1, pathLength(way) - BESIDE);
    // Kurze Wege laufen sie zügig und kämpfen dafür länger, sonst träten sie auf der Stelle.
    const march = Math.min(SORTIE_MS * 0.9, (length / MARCH) * 1000);
    const share = Math.min(1, age / march, left / march);
    const fights = share === 1;
    const at = pointAlong(way, share * length);
    const ahead = pointAlong(way, share * length + (age < left ? 1 : -1));
    const nest = way.at(-1);
    return [-1, 0, 1].map((n) => ({
      x: at.x + n * 0.7,
      y: at.y + (n ? 0.25 : -0.3),
      paint(ctx, p, { tile }, frame) {
        const u = Math.max(1, tile / 16);
        if (tile < 8) {
          ctx.fillStyle = '#04060b';
          ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
          ctx.fillStyle = FACTIONS[faction].palette.a;
          ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
          return;
        }
        // Wer das ist und warum er nicht zu Hause steht.
        if (n === 1) badge(ctx, p.x - 0.7 * tile, p.y - 24 * u, `Gegenschlag, zurück in ${Math.ceil(left / 60000)} min`, FACTIONS[faction].accent);
        const step = (frame >> 1) % 2 ? 'walkA' : 'walkB';
        paintGuard(ctx, faction, fights ? 'shoot' : step, (fights ? nest.x : ahead.x) < at.x, p, u, fights);
        if (!fights) return;
        // Lichtklingen blitzen reihum auf.
        const beat = (frame + n * 3 + 3) % 9;
        if (beat > 3) return;
        ctx.strokeStyle = beat % 2 ? '#e8fbff' : '#4fe3ff';
        ctx.lineWidth = 2 * u;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 5 * u, 9 * u, beat - 1.5, beat + 0.6);
        ctx.stroke();
      },
    }));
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
    paths.set(id, (way = tilePath(world, homePlot(state, world), x, y, wetness(state, world)).points));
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
    const below = { road: 0.3, pave: 0.3, post: 1.2, clear: 0.5, found: 1, station: 2.3, tower: 1, repair: 0.4 }[work.kind];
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
  // Wer beim Gegenschlag ist, fehlt so lange.
  const away = (place, house) => state.sorties.some((s) => s.place === place && (!house || s.house === house) && now >= s.start && now < s.start + 2 * SORTIE_MS);
  const outside = outpostsOf(state)
    .filter((post) => !fighting.has(post.id) && !away(post.id))
    // Ohne Wachstube sind es nur Bewohner, die kämpfen nicht.
    .flatMap((post) => guardSpots(state, world, post, now).map((at) => ({ ...at, bare: !guardHouse(state, post) })))
    .slice(0, count);
  const home = homeHouses(state)
    .filter((b) => !fighting.has(`base:${b.id}`) && !away(HOME, b.id))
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

const KINDS = [buildingMovers, constructionMovers, depots, trucks, docks, repairMovers, idleTurrets, guards, crews, nestMovers, patrols, bossMovers, battleMovers, damageMovers, sorties, losses, probes, ignitionMovers];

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
      // wide: ragt weit über seine Stelle hinaus.
      if (!item.wide && (at.x < -40 || at.y < -40 || at.x > view.width + 40 || at.y > view.height + 40)) continue;
      item.view = view;
      item.paint(ctx, at, camera, frame);
      any = true;
    }
  }
  return any;
}
