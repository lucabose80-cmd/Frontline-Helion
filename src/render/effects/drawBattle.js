import { structureAt } from '../../game/repairs.js';
import { STAGES, stageOf } from '../../game/condition.js';
import { BUILDINGS } from '../../game/buildings.js';
import { outpostsOf } from '../../game/places.js';
import { cutPoint } from '../../game/raiders.js';
import { deltaY } from '../../game/ring.js';
import { inSight } from '../../game/sight.js';
import { lodeOf, STATION_KINDS } from '../../game/stations.js';
import { openTiles, roadTiles } from '../../game/roads.js';
import { badge } from '../badge.js';
import { worldToScreen } from '../camera.js';
import { beastSprite, figureSprite } from '../figures/sprites.js';
import { buildingSprite } from '../buildingArt.js';
import { decay } from '../decay.js';
import { roadPainter } from '../drawOuter.js';
import { drawSite } from '../siteArt.js';
import { buildingStage, outsideStage } from '../stages.js';
import { FACTIONS } from '../figures/sprites.js';
import { stationArt, towerArt } from '../towerArt.js';
import { smoke, TOWER_UP, TOWER_WIDTH } from './drawRaids.js';
import { ATTACKS, recoil } from './attacks.js';
import { guardSpots } from './patrol.js';
import { battlesAt, BITE_MS, BREAK_MS, engaged, FADE_MS, gunCondition, isSquad, LEAVE_MS, PACK_SIZE, raiderPoint, shotBeat, squadAt, towerOn, turretOn } from './raids.js';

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

/** Balken mit dem Zustand über etwas, das beschossen wird. */
function conditionBar(ctx, x, y, width, condition) {
  ctx.fillStyle = LINE;
  ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, 6);
  ctx.fillStyle = ['#7ddc6f', '#ffe45c', '#ff9a2e', '#ff5a5a'][stageOf(condition)];
  ctx.fillRect(x - width / 2, y, (width * condition) / 100, 4);
}

/** Wie hoch über der Mitte seiner Kachel ein Straßenturm schießt, in Kacheln. */
const MUZZLE = { aurora: 0.72, ferron: 0.25, vanta: 0.45, kael: 0.85 };
const CYCLE = 16; // Bilder zwischen zwei Speisalven
const FLIGHT = 7;

/** Wessen Angriffe zu sehen sind. Ein alter Rückblick zeigt die, mit denen damals gekämpft wurde. */
const style = ({ faction, replay }) => replay?.entry.faction ?? faction;

/** Turm oder Geschütz im Kampf: Er schießt, die Streuner speien zurück, und er nimmt sichtbar Schaden. */
function gunMover(scene, group, fight, n) {
  const { state, world, camera, view, faction } = scene;
  const [rect] = fight.gun.rects;
  const condition = gunCondition(group, fight);
  const turret = turretOn(state, world, rect);
  const tower = turret ? null : towerOn(state, world, rect);
  const kind = turret ? 'turret' : 'tower';
  const attack = ATTACKS[kind][style(scene)];
  // Wer einzeln zuschlägt, folgt der Rechnung, alle anderen feuern durchgehend, bis die Überlebenden abziehen.
  const single = shotBeat(group, fight.gun, attack);
  const hot = single === undefined ? fight.firing && group.fading === null && group.over < LEAVE_MS : single !== null;
  // Solange er beschossen wird, sieht man wenigstens Kratzer.
  const stage = Math.max(hot ? 1 : 0, stageOf(condition));
  const front = raiderPoint(group, n % 2 ? 0.9 : 0);
  const power = outsideStage((turret ?? tower)?.lvl ?? 1);
  const heat = Math.min(1, (fight.to - fight.from + 1) / 6);
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    paint(ctx, at, { tile }, frame) {
      const beat = (frame + n * 5) % CYCLE;
      const shake = hot && beat >= FLIGHT && beat < FLIGHT + 3 ? (beat % 2 ? 1 : -1) * Math.max(1, tile / 16) : 0;
      const foe = worldToScreen(camera, view, world, front.x, front.y);
      const shot = single ?? (frame + n * 7) % attack.cycle;
      const away = Math.max(1, Math.hypot(foe.x - at.x, foe.y - at.y));
      const kick = hot ? (recoil(style(scene), kind, shot) * tile) / 16 : 0;
      const [px, py] = [at.x + shake - ((foe.x - at.x) / away) * kick, at.y - ((foe.y - at.y) / away) * kick];
      if (turret) {
        const image = buildingSprite(turret.type, FACTIONS[faction].accent, buildingStage(turret.type, turret.lvl));
        ctx.drawImage(decay(image, { stage, seed: turret.id }), px - tile / 2, py - tile / 2, tile, tile);
      } else if (tower) {
        drawSite(ctx, towerArt(faction, tower), px, py - tile * TOWER_UP, tile * TOWER_WIDTH, 12, { stage, seed: tower.id });
      }
      const unit = Math.max(1, Math.round(tile / 14));
      if (stage > 1) smoke(ctx, at.x, at.y - tile * 0.3, unit, frame, stage === 3);
      conditionBar(ctx, at.x, at.y - tile * (turret ? 0.5 : 1) - 8, Math.max(20, tile), condition);
      if (!hot) return;
      const from = { x: px, y: py - tile * (turret ? 0.35 : MUZZLE[faction]) };
      attack.draw(ctx, { from, to: foe, u: Math.max(1, tile / 16), beat: shot, power, heat });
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

/** Der Außenposten, zu dem eine Wachstube oder Streife gehört. */
function postOf({ state, world }, gun) {
  const [rect] = gun.rects;
  const far = (p) => Math.hypot(p.x + p.w / 2 - rect.x, deltaY(world, p.y + p.h / 2, rect.y));
  return outpostsOf(state).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
}

/** Zwei Wachen laufen von ihrer Streife aus den Streunern entgegen und greifen selbst an. */
function squadMovers(scene, group, fight) {
  const { state, world, camera, view, faction, now } = scene;
  const post = postOf(scene, fight.gun);
  const spots = post ? guardSpots(state, world, post, now) : [null, null];
  const foe = raiderPoint(group);
  const attack = ATTACKS.guard[style(scene)];
  const single = shotBeat(group, fight.gun, attack);
  return spots.map((spot, n) => {
    const side = n ? 1 : -1;
    const at = squadAt(state, group, fight, spot);
    // Nebeneinander, quer zur Richtung des Feinds.
    const gap = Math.max(0.1, Math.hypot(foe.x - at.x, foe.y - at.y));
    const [sx, sy] = [(-(foe.y - at.y) / gap) * 0.45 * at.share, ((foe.x - at.x) / gap) * 0.45 * at.share];
    const shoots = single === undefined ? fight.firing && !at.back && at.share > 0.5 : single !== null;
    return {
      x: at.x + sx * side,
      y: at.y + sy * side,
      paint(ctx, p, { tile }, frame) {
        const target = worldToScreen(camera, view, world, foe.x, foe.y);
        const left = target.x < p.x !== at.back;
        const u = Math.max(1, tile / 16);
        const beat = single ?? (frame + n * 5) % attack.cycle;
        const place = shoots ? (attack.place?.(beat) ?? 'home') : 'home';
        const body = place === 'foe' ? { x: target.x + side * 9 * u, y: target.y } : p;
        if (tile < NEAR) {
          ctx.fillStyle = LINE;
          ctx.fillRect(body.x - 4, body.y - 4, 8, 8);
          ctx.fillStyle = FACTIONS[faction].palette.a;
          ctx.fillRect(body.x - 3, body.y - 3, 6, 6);
        } else if (place !== 'gone') {
          const pose = at.share < 1 ? ((frame >> 1) % 2 ? 'walkA' : 'walkB') : shoots ? 'shoot' : 'stand';
          const sprite = figureSprite(faction, pose, place === 'foe' ? side > 0 : left);
          const [w, h] = [sprite.width * u, sprite.height * u];
          ctx.drawImage(sprite, body.x - w / 2, body.y - h / 2, w, h);
        }
        if (!shoots) return;
        attack.draw(ctx, { from: { x: p.x + (left ? -4 : 4) * u, y: p.y + u }, to: target, u, beat, power: 0 });
      },
    };
  });
}

/** Posten, deren Wachen gerade kämpfen. */
export function defendingPosts(scene) {
  const out = new Set();
  for (const group of battlesAt(scene)) {
    if (isDone(group)) continue;
    for (const { gun } of engaged(group)) {
      const post = isSquad(gun) && postOf(scene, gun);
      if (post) out.add(post.id);
    }
  }
  return out;
}

/** Alle besiegt oder abgezogen. */
const isDone = (group) => group.fading >= 1 || (!group.outlook.holds && group.over >= BITE_MS);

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
    const type = stationArt(faction, STATION_KINDS[lodeOf(state, station).kind].type, station.lvl);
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
  out.push(...leavers(group));
  out.push({
    ...end,
    paint(ctx, at, { tile }) {
      const share = (over - BREAK_MS) / 900;
      if (share >= 0 && share < 1) blast(ctx, at, Math.max(12, tile), share);
      if (broken && replay) badge(ctx, at.x, at.y - tile * 1.2 - 12, `${TARGETS[target.kind]}: ${stageOf(hit[1]) ? STAGES[stageOf(hit[1])].toLowerCase() : 'leicht getroffen'}`, '#ff5a5a');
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
  const seen = (p) => allSight || replay || inSight(state, world, p.x, p.y, now);
  const out = [];
  for (const group of battlesAt(scene)) {
    if (group.fading >= 1 && !replay) continue;
    const front = raiderPoint(group);
    // Den Rückblick sieht man immer ganz, er beginnt erst im bekannten Land.
    if (!replay && !seen(front)) continue;
    const through = !group.outlook.holds && group.over >= 0;
    const fights = engaged(group);
    fights.forEach((fight, n) => {
      if (!isSquad(fight.gun)) out.push(gunMover(scene, group, fight, n));
    });
    out.push(...fallenMovers(group, seen));
    if (through) out.push(...breakMovers(scene, group));
    else if (!(group.fading >= 1)) out.push(...packMovers(group, seen));
    // Danach gehen die Wachen wieder Streife.
    for (const fight of isDone(group) ? [] : fights) if (isSquad(fight.gun)) out.push(...squadMovers(scene, group, fight));
    if (replay && group.fading !== null) {
      out.push({ ...front, paint: (ctx, at, { tile }) => badge(ctx, at.x, at.y - tile * 0.8 - 10, 'Abgewehrt', '#7ddc6f') });
    }
  }
  // Schäden ohne Kampf davor (Test-Modus): Auch dort wird kurz genagt.
  if (!replay) {
    const fought = new Set(state.raidLog.map((entry) => entry.at));
    for (const cut of state.cuts) {
      const at = now >= cut.at && now - cut.at < BITE_MS && !fought.has(cut.at) && cutPoint(state, cut);
      if (at) out.push(...biters(at.x, at.y, PACK_SIZE, now - cut.at));
    }
  }
  return out;
}

/** Das laufende Rudel mit seiner Kraft als Balken, oder wie es sich auflöst. */
function packMovers(group, seen) {
  const out = PACK.slice(0, PACK_SIZE - group.fallen.filter(({ age }) => age >= 0).length).flatMap(([behind, dx, dy], n) => {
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

/** Gefallene: Sie blitzen auf und lösen sich dort auf, wo sie getroffen wurden. Nichts bleibt liegen. */
function fallenMovers(group, seen) {
  return group.fallen.flatMap(({ at, age }, k) => {
    if (age < 0 || age >= FADE_MS) return [];
    const [behind, dx, dy] = PACK[PACK_SIZE - 1 - k];
    const on = raiderPoint({ points: group.points, walked: at }, behind);
    if (!seen(on)) return [];
    return [
      {
        x: on.x + dx,
        y: on.y + dy,
        paint(ctx, p, { tile }, frame) {
          const size = Math.max(12, tile);
          if (age < 300) {
            beast(ctx, p, tile, 0);
            sparks(ctx, p, Math.max(1, Math.round(tile / 14)), frame, ['#ffffff']);
          } else dissolve(ctx, p, size, age / FADE_MS);
        },
      },
    ];
  });
}

/** Plätze um das Ziel, an dem sie nagen. */
const BITES = [[0, -0.4], [-0.9, 0.5], [0.9, 0.5], [-0.6, -0.9], [0.7, -0.9]];
const FLEE = 2.5; // Kacheln je Sekunde

/** Die Überlebenden nagen am Ziel und laufen dann auf ihrem Weg zurück, bis sie verschwinden. */
function leavers(group) {
  const alive = PACK_SIZE - group.fallen.filter(({ age }) => age >= 0).length;
  const end = raiderPoint(group);
  const gone = group.over - LEAVE_MS;
  if (gone < 0) return biters(end.x, end.y, alive, 0);
  if (group.over >= BITE_MS) return [];
  return BITES.slice(0, alive).map(([dx, dy], n) => {
    const on = raiderPoint(group, Math.max(0, (gone / 1000) * FLEE - n * 0.5));
    return {
      x: on.x + dx * 0.6,
      y: on.y + dy * 0.6,
      paint(ctx, at, { tile }, frame) {
        ctx.globalAlpha = Math.min(1, (BITE_MS - group.over) / 1200);
        beast(ctx, at, tile, frame * 2 + n);
        ctx.globalAlpha = 1;
      },
    };
  });
}

/** Streuner, die an einer Stelle nagen. age (ms): Kurz vor BITE_MS verblassen sie. */
function biters(x, y, count, age) {
  return BITES.slice(0, count).map(([dx, dy], n) => ({
    x: x + dx,
    y: y + dy,
    paint(ctx, at, { tile }, frame) {
      ctx.globalAlpha = Math.max(0, Math.min(1, (BITE_MS - age) / 1200));
      beast(ctx, { x: at.x, y: at.y - (((frame >> 1) + n) % 2) * 2 }, tile, frame + n);
      ctx.globalAlpha = 1;
      if ((frame + n) % 5 < 2 && age < LEAVE_MS) sparks(ctx, at, Math.max(1, Math.round(tile / 16)), frame);
    },
  }));
}
