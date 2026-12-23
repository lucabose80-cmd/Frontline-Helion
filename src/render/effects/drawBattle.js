import { structureAt } from '../../game/repairs.js';
import { STAGES, stageOf } from '../../game/condition.js';
import { BUILDINGS } from '../../game/buildings.js';
import { outpostsOf } from '../../game/places.js';
import { cutPoint } from '../../game/raiders.js';
import { deltaY } from '../../game/ring.js';
import { inSight, isKnown } from '../../game/sight.js';
import { lodeOf, STATION_KINDS } from '../../game/stations.js';
import { openTiles, roadTiles } from '../../game/roads.js';
import { badge } from '../badge.js';
import { worldToScreen } from '../camera.js';
import { beastSprite, figureSprite } from '../figures/sprites.js';
import { buildingSprite } from '../buildingArt.js';
import { decay } from '../decay.js';
import { roadPainter } from '../drawOuter.js';
import { drawSite, stagedKind } from '../siteArt.js';
import { buildingStage, outsideStage } from '../stages.js';
import { FACTIONS } from '../figures/sprites.js';
import { towerArt } from '../towerArt.js';
import { smoke, TOWER_UP, TOWER_WIDTH } from './drawRaids.js';
import { battlesAt, BITE_MS, BREAK_MS, engaged, gunCondition, isSquad, raiderPoint, squadAt, towerOn, turretOn } from './raids.js';

// Der Kampf eines Überfalls: Streuner, Türme und Wachen, Treffer und was am Ende kaputt ist. Live und im
// Rückblick dasselbe Bild.

const LINE = '#04060b';
const NEAR = 14; // Kachelgröße, ab der Figuren statt Punkten zu sehen sind

/** Das Rudel: [Kacheln hinter dem Ersten, Versatz x, y]. */
const PACK = [[0, 0, 0], [0.7, -0.5, 0.2], [0.9, 0.55, -0.2], [1.7, -0.2, 0.3], [2, 0.5, 0.1]];

function beast(ctx, at, tile, frame) {
  const sprite = beastSprite((frame >> 1) % 2 ? 'walkA' : 'walkB');
  const width = Math.max(12, tile * 0.95);
  const height = (width * sprite.height) / sprite.width;
  ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2, width, height);
}

/** Lichtpunkte steigen auf, wo Streuner besiegt wurden. */
function dissolve(ctx, at, tile, share) {
  for (let i = 0; i < 9; i++) {
    const size = Math.max(2, Math.round((tile / 8) * (1 - share)));
    const x = at.x + (((i * 13) % 9) - 4) * (tile / 9) * (1 + share);
    const y = at.y + (((i * 7) % 7) - 3) * (tile / 9) - share * tile * (0.6 + (i % 3) * 0.4);
    ctx.fillStyle = ['#ffffff', '#4fe3ff', '#ffe45c'][i % 3];
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
}

/** Funken, wo etwas trifft. */
function sparks(ctx, at, unit, frame, colors = ['#ffe45c', '#ffffff', '#ff7a1a']) {
  for (let i = 0; i < 7; i++) {
    const [dx, dy] = [((i * 11 + frame * 5) % 13) - 6, ((i * 7 + frame * 3) % 13) - 6];
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(Math.round(at.x + dx * unit), Math.round(at.y + dy * unit), 2 * unit, 2 * unit);
  }
}

/** Eckige Explosion, share von 0 bis 1. */
function blast(ctx, at, tile, share) {
  const unit = Math.max(2, Math.round(tile / 8));
  const reach = tile * (0.5 + 1.8 * share);
  if (share < 0.35) {
    ctx.fillStyle = share < 0.18 ? '#ffffff' : '#ffe45c';
    const size = tile * (1 + 2 * share);
    ctx.fillRect(at.x - size / 2, at.y - size / 4, size, size / 2);
    ctx.fillRect(at.x - size / 4, at.y - size / 2, size / 2, size);
  }
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4;
    const far = reach * (0.55 + ((i * 5) % 9) / 18);
    ctx.fillStyle = ['#ffe45c', '#ff7a1a', '#ffffff', '#5a5260'][i % 4];
    ctx.fillRect(Math.round(at.x + Math.cos(angle) * far - unit / 2), Math.round(at.y + Math.sin(angle) * far - unit / 2), unit, unit);
  }
}

function beam(ctx, from, to) {
  for (const [width, color] of [[5, '#4fe3ff66'], [2, '#e8fbff']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
}

/** Balken mit dem Zustand über etwas, das beschossen wird. */
function conditionBar(ctx, x, y, width, condition) {
  ctx.fillStyle = LINE;
  ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, 6);
  ctx.fillStyle = ['#7ddc6f', '#ffe45c', '#ff9a2e', '#ff5a5a'][stageOf(condition)];
  ctx.fillRect(x - width / 2, y, (width * condition) / 100, 4);
}

const CYCLE = 16; // Bilder zwischen zwei Speisalven
const FLIGHT = 7;

/** Turm oder Geschütz im Kampf: Er schießt, die Streuner speien zurück, und er nimmt sichtbar Schaden. */
function gunMover(scene, group, fight, n) {
  const { state, world, camera, view, faction } = scene;
  const [rect] = fight.gun.rects;
  const condition = gunCondition(group, fight);
  const hot = fight.firing && group.fading === null;
  // Solange er beschossen wird, sieht man wenigstens Kratzer.
  const stage = Math.max(hot ? 1 : 0, stageOf(condition));
  const turret = turretOn(state, world, rect);
  const tower = turret ? null : towerOn(state, world, rect);
  const front = raiderPoint(group, n % 2 ? 0.9 : 0);
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    paint(ctx, at, { tile }, frame) {
      const beat = (frame + n * 5) % CYCLE;
      const shake = hot && beat >= FLIGHT && beat < FLIGHT + 3 ? (beat % 2 ? 1 : -1) * Math.max(1, tile / 16) : 0;
      if (turret) {
        const image = buildingSprite(turret.type, FACTIONS[faction].accent, buildingStage(turret.type, turret.lvl));
        ctx.drawImage(decay(image, { stage, seed: turret.id }), at.x + shake - tile / 2, at.y - tile / 2, tile, tile);
      } else if (tower) {
        drawSite(ctx, towerArt(faction, tower), at.x + shake, at.y - tile * TOWER_UP, tile * TOWER_WIDTH, 12, { stage, seed: tower.id });
      }
      const unit = Math.max(1, Math.round(tile / 14));
      if (stage > 1) smoke(ctx, at.x, at.y - tile * 0.3, unit, frame, stage === 3);
      conditionBar(ctx, at.x, at.y - tile * (turret ? 0.5 : 1) - 8, Math.max(20, tile), condition);
      if (!hot) return;
      const foe = worldToScreen(camera, view, world, front.x, front.y);
      if ((frame + n * 3) % 10 < 4) {
        beam(ctx, { x: at.x, y: at.y - tile * (turret ? 0.4 : 0.75) }, foe);
        sparks(ctx, foe, unit, frame);
      }
      // Grüner Speibatzen im Bogen, dann der Einschlag.
      const aim = { x: at.x, y: at.y - tile * 0.2 };
      if (beat < FLIGHT) {
        const share = beat / FLIGHT;
        const x = foe.x + (aim.x - foe.x) * share;
        const y = foe.y + (aim.y - foe.y) * share - Math.sin(share * Math.PI) * tile;
        const size = Math.max(4, Math.round(tile / 5));
        ctx.fillStyle = LINE;
        ctx.fillRect(x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2);
        ctx.fillStyle = '#a6e34a';
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      } else if (beat < FLIGHT + 4) sparks(ctx, aim, Math.max(2, unit), frame, ['#a6e34a', '#ffffff', '#ff7a1a']);
    },
  };
}

/** Zwei Wachen laufen den Streunern entgegen und schießen selbst. */
function squadMovers(scene, group, fight) {
  const { state, world, camera, view, faction } = scene;
  const at = squadAt(state, group, fight);
  const foe = raiderPoint(group);
  // Nebeneinander, quer zur Richtung des Feinds.
  const gap = Math.max(0.1, Math.hypot(foe.x - at.x, foe.y - at.y));
  const [sx, sy] = [(-(foe.y - at.y) / gap) * 0.45, ((foe.x - at.x) / gap) * 0.45];
  const shoots = fight.firing && group.fading === null && at.share > 0.5;
  return [-1, 1].map((side) => ({
    x: at.x + sx * side,
    y: at.y + sy * side,
    paint(ctx, p, { tile }, frame) {
      const target = worldToScreen(camera, view, world, foe.x, foe.y);
      const left = target.x < p.x !== at.back;
      const scale = tile / 16;
      const small = tile < NEAR;
      if (small) {
        ctx.fillStyle = LINE;
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.fillStyle = '#e8fbff';
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      } else {
        const moves = at.share > 0 && at.share < 1;
        const pose = moves ? ((frame >> 1) % 2 ? 'walkA' : 'walkB') : shoots ? 'shoot' : 'stand';
        const sprite = figureSprite(faction, pose, left);
        const [w, h] = [sprite.width * scale, sprite.height * scale];
        ctx.drawImage(sprite, p.x - w / 2, p.y - h / 2, w, h);
      }
      const beat = (frame + (side > 0 ? 3 : 0)) % 6;
      if (!shoots || beat > 2) return;
      // Mündungsfeuer und ein kurzes Geschoss statt eines Strahls.
      const hand = small ? p : { x: p.x + (left ? -4 : 4) * scale, y: p.y + scale };
      const size = Math.max(2, Math.round(tile / 9));
      ctx.fillStyle = beat ? '#ffe45c' : '#ffffff';
      const share = beat / 2;
      ctx.fillRect(hand.x + (target.x - hand.x) * share - size / 2, hand.y + (target.y - hand.y) * share - size / 2, size, size);
      if (beat === 2) sparks(ctx, target, Math.max(1, Math.round(tile / 16)), frame);
    },
  }));
}

/** Posten, deren Wachen gerade kämpfen. */
export function defendingPosts(scene) {
  const { state, world } = scene;
  const out = new Set();
  for (const group of battlesAt(scene)) {
    if (group.fading >= 1) continue;
    for (const { gun } of engaged(group)) {
      if (!isSquad(gun)) continue;
      const [rect] = gun.rects;
      const far = (p) => Math.hypot(p.x + p.w / 2 - rect.x, deltaY(world, p.y + p.h / 2, rect.y));
      const post = outpostsOf(state).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
      if (post) out.add(post.id);
    }
  }
  return out;
}

const TARGETS = { road: 'Straße', station: 'Station', outpost: 'Außenposten' };

/** Zeichnet das Ziel mit einer Schadensstufe. Die Straße als Kachel, alles andere mit seinem Bild. */
function paintTarget(ctx, scene, at, { target, tiles }, key, stage) {
  const { state, world, faction, camera } = scene;
  const { tile } = camera;
  if (target.kind === 'road') {
    const road = new Set(roadTiles(world, state.roads));
    const i = tiles.at(-1);
    if (road.has(i)) roadPainter(ctx, { ...scene, look: faction }, road)(i, openTiles(state).has(i), stage);
  } else if (target.kind === 'station') {
    const station = state.stations.find((s) => s.id === target.id);
    const type = stagedKind(STATION_KINDS[lodeOf(state, station).kind].type, outsideStage(station.lvl));
    drawSite(ctx, type, at.x, at.y, tile * 3, 16, { stage, seed: station.id });
  } else {
    const building = outpostsOf(state).flatMap((o) => o.buildings).find((b) => key === `post:${b.id}`);
    if (!building) return;
    const { w, h } = BUILDINGS[building.type];
    const image = decay(buildingSprite(building.type, FACTIONS[faction].accent, buildingStage(building.type, building.lvl)), { stage, seed: building.id });
    ctx.drawImage(image, at.x - (w * tile) / 2, at.y - (h * tile) / 2, w * tile, h * tile);
  }
}

/** Das Ziel nimmt Schaden: erst Bisse, dann der Einschlag, danach raucht es je nach Stufe. */
function breakMovers(scene, group) {
  const { state, replay } = scene;
  const { target } = group.raid;
  const { key, hit } = group.outlook;
  const end = raiderPoint(group);
  const { over } = group;
  const broken = over >= BREAK_MS;
  const out = [];
  const spot = structureAt(state, key);
  // Weit weg reicht das Zeichen aus drawRaids.
  if (spot && scene.camera.tile >= 9) {
    const condition = hit[0] + (hit[1] - hit[0]) * Math.min(1, over / BREAK_MS);
    const stage = stageOf(condition);
    out.push({
      x: spot.x,
      y: spot.y,
      paint(ctx, at, { tile }, frame) {
        paintTarget(ctx, scene, at, group.raid, key, stage);
        if (stage > 1) smoke(ctx, at.x, at.y, Math.max(1, Math.round(tile / 14)), frame, stage === 3);
        conditionBar(ctx, at.x, at.y - tile * (target.kind === 'station' ? 1.7 : 0.8) - 6, Math.max(24, tile * 1.2), condition);
      },
    });
  }
  out.push(...biters(end.x, end.y));
  out.push({
    ...end,
    paint(ctx, at, { tile }) {
      const share = (over - BREAK_MS) / 900;
      if (share >= 0 && share < 1) blast(ctx, at, Math.max(12, tile), share);
      if (broken && replay) badge(ctx, at.x, at.y - tile * 1.2 - 12, `${TARGETS[target.kind]}: ${STAGES[stageOf(hit[1])].toLowerCase()}`, '#ff5a5a');
    },
  });
  return out;
}

/**
 * Alle Kämpfe im Bild. scene.replay: { entry, start } zeigt statt der laufenden einen vergangenen
 * Überfall, so weit man die Gegend kennt.
 */
export function battleMovers(scene) {
  const { state, world, now, allSight, replay } = scene;
  const seen = (p) => allSight || (replay ? isKnown(state, world, p.x, p.y) : inSight(state, world, p.x, p.y, now));
  const out = [];
  for (const group of battlesAt(scene)) {
    if (group.fading >= 1 && !replay) continue;
    const front = raiderPoint(group);
    if (!seen(front)) continue;
    const through = !group.outlook.holds && group.over >= 0;
    const fights = engaged(group);
    fights.forEach((fight, n) => {
      if (!isSquad(fight.gun)) out.push(gunMover(scene, group, fight, n));
    });
    if (through) out.push(...breakMovers(scene, group));
    else if (!(group.fading >= 1)) out.push(...packMovers(group, seen));
    // Danach stehen die Wachen wieder am Posten.
    for (const fight of group.fading >= 1 ? [] : fights) if (isSquad(fight.gun)) out.push(...squadMovers(scene, group, fight));
    if (replay && group.fading !== null) {
      out.push({ ...front, paint: (ctx, at, { tile }) => badge(ctx, at.x, at.y - tile * 0.8 - 10, 'Abgewehrt', '#7ddc6f') });
    }
  }
  // Schäden ohne Kampf davor (Test-Modus): Auch dort wird kurz genagt.
  if (!replay) {
    const fought = new Set(state.raidLog.map((entry) => entry.at));
    for (const cut of state.cuts) {
      const at = now >= cut.at && now - cut.at < BITE_MS && !fought.has(cut.at) && cutPoint(state, cut);
      if (at) out.push(...biters(at.x, at.y));
    }
  }
  return out;
}

/** Das laufende Rudel mit seiner Kraft als Balken, oder wie es sich auflöst. */
function packMovers(group, seen) {
  const out = PACK.flatMap(([behind, dx, dy], n) => {
    const on = raiderPoint(group, behind);
    if (!seen(on) || (n && group.walked < behind)) return [];
    return [
      {
        x: on.x + dx,
        y: on.y + dy,
        paint(ctx, at, { tile }, frame) {
          if (group.fading !== null) dissolve(ctx, at, Math.max(12, tile), group.fading);
          else beast(ctx, at, tile, frame + n);
        },
      },
    ];
  });
  if (group.fading !== null) return out;
  out.push({
    ...raiderPoint(group),
    paint(ctx, at, { tile }) {
      const width = Math.max(26, tile * 1.4);
      ctx.fillStyle = LINE;
      ctx.fillRect(at.x - width / 2 - 1, at.y - tile * 0.5 - 11, width + 2, 7);
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(at.x - width / 2, at.y - tile * 0.5 - 10, width * group.left, 5);
    },
  });
  return out;
}

/** Drei Streuner, die an einer Stelle nagen. */
function biters(x, y) {
  return [-1, 0, 1].map((side) => ({
    x: x + side * 0.9,
    y: y + (side ? 0.5 : -0.4),
    paint(ctx, at, { tile }, frame) {
      beast(ctx, { x: at.x, y: at.y - (((frame >> 1) + side + 1) % 2) * 2 }, tile, frame + side + 1);
      if ((frame + side) % 5 < 2) sparks(ctx, at, Math.max(1, Math.round(tile / 16)), frame);
    },
  }));
}
