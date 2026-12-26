import { structureAt } from '../../game/repairs.js';
import { SPIT_RANGE, WAVES } from '../../game/balance.js';
import { stageOf } from '../../game/condition.js';
import { BUILDINGS, buildingName } from '../../game/buildings.js';
import { nearWay, wetness } from '../../game/dry.js';
import { spitOf } from '../../game/nests.js';
import { pathLength, pointAlong } from '../../game/route.js';
import { bigOnes, packSpot } from '../../game/pack.js';
import { outpostsOf } from '../../game/places.js';
import { cutPoint } from '../../game/raiders.js';
import { deltaY, wrapY } from '../../game/ring.js';
import { homePlot, inSight, worldFor } from '../../game/sight.js';
import { towerName } from '../../game/towers.js';
import { lodeOf, STATION_KINDS } from '../../game/stations.js';
import { openTiles, roadTiles } from '../../game/roads.js';
import { badge } from '../badge.js';
import { worldToScreen } from '../camera.js';
import { broodOf, canFly, drawBeast } from '../figures/beast.js';
import { paintGuard, WAIST } from '../figures/guard.js';
import { buildingSprite } from '../buildingArt.js';
import { fine } from '../fine.js';
import { decay } from '../decay.js';
import { drawGroundTile } from '../ground.js';
import { roadPainter } from '../drawOuter.js';
import { roadFumes } from '../roadBreak.js';
import { dryReach, drySide, onLand } from '../lanes.js';
import { drawSite, drawTurning } from '../siteArt.js';
import { buildingStage, outsideStage } from '../stages.js';
import { FACTIONS } from '../figures/sprites.js';
import { stationArt, towerArt } from '../towerArt.js';
import { smoke, TOWER_UP, TOWER_WIDTH } from './drawRaids.js';
import { canAim } from '../aimedArt.js';
import { marching, packOf } from '../wildlife.js';
import { angleTo, paintAimed } from './aim.js';
import { ATTACKS, recoil } from './attacks.js';
import { guardSpots, homeHouses, homeSpots } from './patrol.js';
import { aimOf, ambushesAt, battlesAt, BITE_MS, BREAK_MS, engaged, FADE_MS, gunCondition, isHomeSquad, isSquad, LEAVE_MS, lifeOf, livingOf, raiderPoint, shotBeat, squadAt, isSecondHit, towerOn, turretOn } from './raids.js';

// Der Kampf eines Überfalls: Streuner, Türme und Wachen, Treffer und was am Ende kaputt ist. Live und im
// Rückblick dasselbe Bild.

const LINE = '#04060b';

/** Kacheln von der Mitte eines großen Tiers bis zu seinem Balken. */
const TOP = { leader: 1.7, special: 1.25 };

/**
 * Wo Tier n im Zug läuft: { x, y, left (Blick nach links) }. Jedes hat seine eigene Bahn und pendelt etwas. Nur
 * Flieger kreuzen Wasser, die anderen rücken enger zusammen. Am Anfang laufen alle dicht beieinander los.
 * slot: Kacheln hinter dem Ersten.
 */
function placeInLine({ state, world }, group, n, slot = packSpot(n, group.outlook.size, group.outlook.wave)[0]) {
  const { size, wave } = group.outlook;
  const behind = slot * Math.min(1, (group.walked + 3) / 10);
  const at = group.walked - behind;
  const [front, back] = [raiderPoint(group, behind - 1), raiderPoint(group, behind + 1)];
  const [dx, dy] = [front.x - back.x, front.y - back.y];
  const long = Math.hypot(dx, dy) || 1;
  const on = raiderPoint(group, behind);
  const lane = packSpot(n, size, wave)[1] + (n ? 0.45 * Math.sin(group.walked * 1.1 + n * 2.4) : 0);
  const flies = canFly(broodOf(nestOf(group)), n, wave);
  const side = flies ? lane : drySide(state, world, group.raid.tiles, at, lane);
  const spot = { x: on.x - (dy / long) * side, y: on.y + (dx / long) * side };
  return { ...(flies ? spot : onLand(state, world, spot, on)), left: dx < 0 };
}

/** Wo Tier n gerade ist. Vom Nest aus reiht es sich erst ein, nach seinem Tod bleibt es, wo es fiel. */
export function beastAt(scene, group, n) {
  const { state, world, now, replay } = scene;
  const fallen = group.fallen.find((f) => f.n === n && f.age >= 0);
  const then = fallen ? { ...group, walked: fallen.at } : group;
  const pack = packBehind(state, group, replay);
  return marching(world, pack, n, { on: placeInLine(scene, then, n), walked: then.walked }, fallen && !replay ? now - fallen.age : now);
}

/** Wohin ein Verteidiger schießt: { n, x, y }. */
function targetOf(scene, group, gun) {
  const n = aimOf(group, gun);
  return { n, ...beastAt(scene, group, n) };
}

/** Wie weit sie gerade speien: weiter nur, solange von den besonderen Gegnern noch einer lebt. */
function spitNow(group) {
  const { wave } = group.outlook;
  return livingOf(group).some((n) => n && n < bigOnes(wave)) ? spitOf(nestOf(group), wave) : SPIT_RANGE;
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
const MUZZLE = { aurora: 1.04, ferron: 0.42, vanta: 0.51, kael: 0.26 };
const CYCLE = 16; // Bilder zwischen zwei Speisalven
const FLIGHT = 7;

/** Wessen Angriffe zu sehen sind. Ein alter Rückblick zeigt die, mit denen damals gekämpft wurde. */
const style = ({ faction, replay }) => replay?.entry.faction ?? faction;

/** Das Bauwerk, zu dem ein Turm oder Geschütz gehört. */
function gunAt({ state, world }, { rects: [rect] }) {
  const turret = turretOn(state, world, rect);
  return { turret, tower: turret ? null : towerOn(state, world, rect) };
}

/** Wer einzeln zuschlägt (single aus shotBeat), folgt der Rechnung, alle anderen feuern durchgehend, bis die Überlebenden abziehen. */
const isHot = (group, fight, single) => (single === undefined ? fight.firing && group.fading === null && group.over < LEAVE_MS : single !== null);

/** 0 bis 1, je länger er schon auf dasselbe Rudel schießt. */
const heatOf = (fight) => Math.min(1, (fight.to - fight.from + 1) / 6);

/** Turm oder Geschütz im Kampf: Er schießt, die Streuner speien zurück, und er nimmt sichtbar Schaden. */
function gunMover(scene, group, fight, n) {
  const { state, world, camera, view, faction } = scene;
  const [rect] = fight.gun.rects;
  const condition = gunCondition(group, fight);
  const { turret, tower } = gunAt(scene, fight.gun);
  // Alte Rückblicke kennen Türme, die nicht mehr stehen: Dort wird nichts gezeichnet.
  if (!turret && !tower) return null;
  const kind = turret ? 'turret' : 'tower';
  const attack = ATTACKS[kind][style(scene)];
  const single = shotBeat(group, fight.gun, attack);
  const again = isSecondHit(group, fight.gun, attack);
  const hot = isHot(group, fight, single);
  // Solange er beschossen wird, sieht man wenigstens Kratzer.
  const stage = Math.max(hot ? 1 : 0, stageOf(condition));
  const front = targetOf(scene, group, fight.gun);
  const [cx, cy] = [rect.x + rect.w / 2, rect.y + rect.h / 2];
  // Speien können sie nur auf kurze Entfernung.
  const spat = Math.hypot(front.x - cx, deltaY(world, cy, front.y)) <= spitNow(group) + 1;
  const power = outsideStage((turret ?? tower)?.lvl ?? 1);
  const heat = heatOf(fight);
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    paint(ctx, at, { tile }, frame) {
      const beat = (frame + n * 5) % CYCLE;
      const shake = hot && spat && beat >= FLIGHT && beat < FLIGHT + 3 ? (beat % 2 ? 1 : -1) * Math.max(1, tile / 16) : 0;
      const foe = worldToScreen(camera, view, world, front.x, front.y);
      const shot = single ?? (frame + n * 7) % attack.cycle;
      // Der Straßenturm steht fest: Ein Rückstoß, der das ganze Bauwerk schiebt, sieht wie Zittern aus.
      const [px, py] = [at.x + shake, at.y];
      let muzzle = null;
      if (turret) {
        const kickBack = hot ? recoil(style(scene), kind, shot) : 0;
        muzzle = paintAimed(ctx, { x: at.x + shake, y: at.y }, tile, turret, faction, angleTo(world, cx, cy, front), { stage, seed: turret.id }, -kickBack);
      } else if (tower) {
        const worn = { stage, seed: tower.id };
        // Kaels Kanone schwenkt zum Ziel, nur der Kopf federt beim Schuss zurück.
        if (faction === 'kael') {
          const kickBack = hot ? (recoil(style(scene), kind, shot) * tile) / 32 : 0;
          muzzle = drawTurning(ctx, outsideStage(tower.lvl), hot, px, py - tile * TOWER_UP, tile * TOWER_WIDTH, angleTo(world, cx, cy, front), worn, kickBack);
        }
        if (!muzzle) drawSite(ctx, towerArt(faction, tower, hot), px, py - tile * TOWER_UP, tile * TOWER_WIDTH, 12, worn);
      }
      const unit = Math.max(1, Math.round(tile / 14));
      // Rauch und Balken sitzen am Kopf, beim großen Turm (2 × 2) also höher und breiter als beim Straßenturm.
      const big = Boolean(turret);
      if (stage > 1) smoke(ctx, at.x, at.y - tile * (big ? 0.9 : 0.7), unit, frame, stage === 3);
      conditionBar(ctx, at.x, at.y - tile * (big ? 1.6 : 1.5) - 8, Math.max(20, tile * (big ? 1.5 : 1)), condition);
      if (!hot) return;
      const from = muzzle ?? { x: px, y: py - tile * MUZZLE[faction] };
      attack.draw(ctx, { from, to: foe, u: Math.max(1, tile / 16), beat: shot, power, heat, again, type: turret?.type });
      if (!spat) return;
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

/** Was von einem Angriff über den Streunern liegt, z. B. Dornen, die zwischen ihnen herausbrechen. */
function overMovers(scene, group, fights) {
  return fights.flatMap((fight, n) => {
    if (isSquad(fight.gun)) return [];
    const { turret, tower } = gunAt(scene, fight.gun);
    if (!turret && !tower) return [];
    const attack = ATTACKS[turret ? 'turret' : 'tower'][style(scene)];
    const single = shotBeat(group, fight.gun, attack);
    if (!attack.over || !isHot(group, fight, single)) return [];
    const power = outsideStage((turret ?? tower)?.lvl ?? 1);
    const again = isSecondHit(group, fight.gun, attack);
    const heat = heatOf(fight);
    return [{
      ...targetOf(scene, group, fight.gun),
      paint: (ctx, to, { tile }, frame) => attack.over(ctx, { to, type: turret?.type, u: Math.max(1, tile / 16), beat: single ?? (frame + n * 7) % attack.cycle, power, heat, again }),
    }];
  });
}

/** Der Außenposten, zu dem eine Wachstube oder Streife gehört. */
function postOf({ state, world }, gun) {
  if (isHomeSquad(gun)) return null;
  const [rect] = gun.rects;
  const far = (p) => Math.hypot(p.x + p.w / 2 - rect.x, deltaY(world, p.y + p.h / 2, rect.y));
  return outpostsOf(state).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
}

/** Das Haus der Hauptbasis, zu dem diese Wachen gehören. Die Miliz hat keins, vor dem sie sonst ginge. */
function houseOf({ state, world }, gun) {
  if (!isHomeSquad(gun)) return null;
  const plot = homePlot(state, world);
  const [rect] = gun.rects;
  return homeHouses(state).find((b) => plot.x + b.x === rect.x && deltaY(world, plot.y + b.y, rect.y) === 0) ?? null;
}

/** Wo die Wachen dieses Trupps ohne den Kampf gerade gingen, je Wache eine Stelle oder null. */
function squadSpots(scene, gun, now = scene.now) {
  const { state, world } = scene;
  const post = postOf(scene, gun);
  if (post) return guardSpots(state, world, post, now);
  const house = houseOf(scene, gun);
  return house ? homeSpots(state, world, house, now) : [null, null];
}

/** Wo die Wachen gerade kämpfen, je Wache { spot (Streife jetzt), at (wie squadAt) }. */
function squadPlaces(scene, group, fight) {
  // Wo sie beim ersten Schlag standen, folgt aus der Zeit seither.
  const since = Math.max(0, (group.walked - fight.from) * group.tile + Math.max(0, group.over));
  const then = squadSpots(scene, fight.gun, scene.now - since);
  return squadSpots(scene, fight.gun).map((spot, n) => ({ spot, at: squadAt(scene.state, group, fight, spot, then[n]) }));
}

/** Die beiden Wachen, die sonst Streife gehen, laufen den Streunern entgegen und greifen selbst an. */
function squadMovers(scene, group, fight) {
  const { state, world, camera, view, faction } = scene;
  const foe = targetOf(scene, group, fight.gun);
  const attack = ATTACKS.guard[style(scene)];
  const single = shotBeat(group, fight.gun, attack);
  return squadPlaces(scene, group, fight).map(({ spot, at }, n) => {
    const side = n ? 1 : -1;
    // Nebeneinander, quer zur Richtung des Feinds.
    const gap = Math.max(0.1, Math.hypot(foe.x - at.x, foe.y - at.y));
    const [sx, sy] = [(-(foe.y - at.y) / gap) * 0.45 * at.share, ((foe.x - at.x) / gap) * 0.45 * at.share];
    const shoots = single === undefined ? fight.firing && !at.back && at.share > 0.5 : single !== null;
    // Solange die Streuner laufen, laufen sie mit.
    const walks = at.share < 1 || group.over < 0;
    return {
      x: at.x + sx * side,
      y: at.y + sy * side,
      paint(ctx, p, { tile }, frame) {
        const target = worldToScreen(camera, view, world, foe.x, foe.y);
        const left = at.share > 0 || !spot ? target.x < p.x !== at.back : spot.left;
        // Auch weit herausgezoomt bleiben es Figuren.
        const u = Math.max(1.3, tile / 16);
        const beat = single ?? (frame + n * 5) % attack.cycle;
        const place = shoots ? (attack.place?.(beat) ?? 'home') : 'home';
        const aims = shoots && attack.aims?.(beat);
        if (place !== 'gone') {
          const pose = aims ? 'shoot' : walks ? `walk${(frame >> 1) % 4}` : 'stand';
          const body = place === 'foe' ? { x: target.x + side * 9 * u, y: target.y + WAIST * u } : p;
          paintGuard(ctx, faction, pose, place === 'foe' ? side > 0 : left, body, u);
        }
        if (!shoots) return;
        attack.draw(ctx, { from: { x: p.x + (left ? -4 : 4) * u, y: p.y - (WAIST - 1) * u }, to: target, u, beat, power: 0 });
      },
    };
  });
}

/** Wo Wachen gerade kämpfen statt Streife zu gehen: Außenposten (ids) und Häuser der Hauptbasis ("base:id"). */
export function defendingPosts(scene) {
  const out = new Set();
  for (const group of battlesAt(scene)) {
    if (isDone(group)) continue;
    for (const { gun } of engaged(group)) {
      if (!isSquad(gun)) continue;
      const post = postOf(scene, gun);
      const house = houseOf(scene, gun);
      if (post) out.add(post.id);
      if (house) out.add(`base:${house.id}`);
    }
  }
  return out;
}

/** Alle besiegt oder abgezogen. */
const isDone = (group) => group.fading >= 1 || (!group.outlook.holds && group.over >= BITE_MS);

/** Zeichnet das Bauwerk mit diesem Schlüssel in einer Schadensstufe. */
function paintTarget(ctx, scene, at, key, stage) {
  const { state, world, faction, camera } = scene;
  const { tile } = camera;
  const { kind, i, station, tower, building } = structureAt(state, key);
  if (kind === 'road') {
    const road = new Set(roadTiles(world, state.roads));
    const open = openTiles(state);
    // Erst der Boden: Durch eine zerrissene Straße sähe man sonst die von heute.
    drawGroundTile(ctx, world, i, at, tile);
    roadPainter(ctx, { ...scene, look: faction }, road, undefined, open)(i, open.has(i), stage);
  } else if (kind === 'station') {
    const type = stationArt(faction, STATION_KINDS[lodeOf(state, station).kind].type, station.lvl);
    drawSite(ctx, type, at.x, at.y, tile * 3, 16, { stage, seed: station.id });
  } else if (kind === 'tower') {
    drawSite(ctx, towerArt(faction, tower), at.x, at.y - tile * TOWER_UP, tile * TOWER_WIDTH, 12, { stage, seed: tower.id });
  } else if (canAim(building.type)) {
    paintAimed(ctx, at, tile, building, faction, 0, { stage, seed: building.id });
  } else {
    const { w, h } = BUILDINGS[building.type];
    const image = fine(decay(buildingSprite(building.type, FACTIONS[faction].accent, buildingStage(building.type, building.lvl)), { stage, seed: building.id }));
    const over = ((image.up ?? 0) / 32) * tile;
    ctx.drawImage(image, at.x - (w * tile) / 2, at.y - (h * tile) / 2 - over, w * tile, h * tile + over);
  }
}

/** Name eines Bauwerks nach seinem Schlüssel. */
export function placeName(state, faction, key) {
  const { kind, building } = structureAt(state, key) ?? {};
  if (kind === 'tower') return towerName(state);
  return building ? buildingName(building.type, faction) : { road: 'Straße', station: 'Station' }[kind];
}

/** Höhe für eine Schrift, die keine andere verdeckt: rückt nach oben, bis Platz ist, und merkt sich ihn. */
function freeRow(spots, x, y, width) {
  const blocks = (s) => Math.abs(s.x - x) < (s.width + width) / 2 && Math.abs(s.y - y) < 17;
  let other = spots.find(blocks);
  while (other) {
    y = other.y - 17;
    other = spots.find(blocks);
  }
  spots.push({ x, y, width });
  return y;
}

/** Was getroffen wird, nimmt Schaden: erst Bisse, dann der Einschlag, danach raucht es je nach Stufe. */
function breakMovers(scene, group) {
  const { state, faction, replay } = scene;
  const { over } = group;
  const out = [];
  const bars = [];
  const labels = [];
  const taken = { frame: null, spots: [] };
  // Bei vielen Treffern trägt nur das Ziel seinen Namen.
  const many = group.outlook.hits.length > 3;
  for (const [n, { key, hit }] of group.outlook.hits.entries()) {
    const spot = structureAt(state, key);
    // Weit weg reicht das Zeichen aus drawRaids.
    if (!spot || scene.camera.tile < 9) continue;
    const condition = hit[0] + (hit[1] - hit[0]) * Math.min(1, over / BREAK_MS);
    const stage = stageOf(condition);
    const high = { station: 1.7, road: 0.5 }[spot.kind] ?? (spot.building?.type === 'plasma' || spot.building?.type === 'turret' ? 1.7 : 1.1);
    out.push({
      x: spot.x,
      y: spot.y,
      paint(ctx, at, { tile }, frame) {
        paintTarget(ctx, scene, at, key, stage);
        const unit = Math.max(1, Math.round(tile / 14));
        if (stage > 1 && spot.kind === 'road') roadFumes(ctx, faction, at.x, at.y, unit, frame, stage === 3);
        else if (stage > 1) smoke(ctx, at.x, at.y, unit, frame, stage === 3);
        const share = (over - BREAK_MS) / 900;
        if (share >= 0 && share < 1) blast(ctx, at, Math.max(12, tile), share);
      },
    });
    bars.push({
      x: spot.x,
      y: spot.y,
      paint: (ctx, at, { tile }) => conditionBar(ctx, at.x, at.y - tile * high - 6, Math.max(24, tile * 1.2), condition),
    });
    if (!replay || over < BREAK_MS) continue;
    labels.push({
      x: spot.x,
      y: spot.y,
      paint(ctx, at, { tile }, frame) {
        const text = `${many && n ? '' : `${placeName(state, faction, key)} `}−${hit[0] - hit[1]} %`;
        if (taken.frame !== frame) Object.assign(taken, { frame, spots: [] });
        badge(ctx, at.x, freeRow(taken.spots, at.x, at.y - tile * high - 18, text.length * 8), text, '#ff8a8a');
      },
    });
  }
  // Die Tiere liegen über allem, was sie anknabbern, die Schrift über allem.
  return [...out, ...leavers(scene, group), ...bars, ...labels];
}

/** Zeigt im Rückblick, worauf sie es abgesehen haben. */
function aimMark({ state, faction }, group) {
  const { key } = group.outlook;
  const spot = structureAt(state, key);
  if (!spot) return [];
  const wide = spot.kind === 'station' ? 1.5 : spot.building ? BUILDINGS[spot.building.type].w / 2 : 0.5;
  return [
    {
      x: spot.x,
      y: spot.y,
      paint(ctx, at, { tile }, frame) {
        const reach = tile * wide + 3 + ((frame >> 2) % 2) * 2;
        const arm = Math.max(5, tile * 0.3);
        ctx.fillStyle = '#ff5a5a';
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            ctx.fillRect(at.x + sx * reach - (sx > 0 ? arm : 0), at.y + sy * reach - 1, arm, 3);
            ctx.fillRect(at.x + sx * reach - 1, at.y + sy * reach - (sy > 0 ? arm : 0), 3, arm);
          }
        }
        badge(ctx, at.x, at.y - reach - 12, `Ziel: ${placeName(state, faction, key)}`, '#ff8a8a');
      },
    },
  ];
}

const TOGETHER = 4; // so nah stehende gleiche Geschütze teilen sich ein Schild

/** Zeigt im Rückblick, wer gerade verteidigt: Name in der Farbe der Fraktion, Nachbarn zusammen. */
function defenderMarks(scene, group, fights) {
  const { state, faction } = scene;
  if (group.fading !== null || group.over >= LEAVE_MS) return [];
  const marks = [];
  for (const fight of fights.filter(({ firing }) => firing)) {
    const [rect] = fight.gun.rects;
    const squad = isSquad(fight.gun);
    const at = squad ? squadPlaces(scene, group, fight)[0].at : { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const text = squad ? 'Wachen' : fight.gun.kind !== 'tower' ? buildingName(fight.gun.kind, faction) : towerName(state);
    const near = marks.find((m) => m.text === text && Math.abs(m.x - at.x) <= TOGETHER && Math.abs(m.y - at.y) <= TOGETHER);
    if (!near) marks.push({ ...at, text, count: 1, below: !squad && (fight.gun.kind === 'plasma' || fight.gun.kind === 'turret') ? 1 : 0.5 });
    else {
      near.count++;
      // Das Schild steht unter dem untersten.
      if (at.y > near.y) Object.assign(near, { x: at.x, y: at.y });
    }
  }
  return marks.map(({ x, y, text, count, below }) => ({
    x,
    y,
    paint: (ctx, p, { tile }) => badge(ctx, p.x, p.y + tile * below + 10, count > 1 ? `${count} × ${text}` : text, FACTIONS[faction].accent),
  }));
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
    // Der Rückblick ist abgedunkelt, was kämpft, steht hell darüber.
    if (replay && !through && group.fading === null) out.push(...aimMark(scene, group));
    fights.forEach((fight, n) => {
      const gun = !isSquad(fight.gun) && gunMover(scene, group, fight, n);
      if (gun) out.push(gun);
    });
    out.push(...fallenMovers(scene, group, seen));
    if (through) out.push(...breakMovers(scene, group));
    else if (!(group.fading >= 1)) out.push(...packMovers(scene, group, fights, seen));
    // Danach gehen die Wachen wieder Streife.
    for (const fight of isDone(group) ? [] : fights) if (isSquad(fight.gun)) out.push(...squadMovers(scene, group, fight));
    if (replay) out.push(...defenderMarks(scene, group, fights));
    out.push(...overMovers(scene, group, fights));
    if (replay && group.fading !== null) {
      out.push({ ...front, paint: (ctx, at, { tile }) => badge(ctx, at.x, at.y - tile * 0.8 - 10, 'Abgewehrt', '#7ddc6f') });
    }
  }
  // Schäden ohne Kampf davor (Test-Modus): Auch dort wird kurz genagt.
  if (!replay) {
    const fought = new Set(state.raidLog.map((entry) => entry.at));
    for (const cut of state.cuts) {
      const at = now >= cut.at && now - cut.at < BITE_MS && !fought.has(cut.at) && cutPoint(state, cut);
      if (at) out.push(...biters(at.x, at.y, 5, now - cut.at));
    }
  }
  return out;
}

const STRIKE_COLOR = '#d9b8ff';

/** Schlüssel des Nests, aus dem ein Rudel kommt. Im Protokoll steht er nur in der id (nest/Zeit). */
const nestOf = ({ raid }) => raid.nest ?? raid.id.slice(0, raid.id.lastIndexOf('/'));

/** Das Rudel am Nest, das hier kämpft. Im Rückblick und nach dem Durchbruch sind längst alle geschlüpft. */
const packBehind = (state, group, replay) =>
  replay || state.raids[group.raid.nest] === undefined
    ? { nest: nestOf(group), wave: group.outlook.wave, size: group.outlook.size, start: -Infinity, herd: 0 }
    : packOf(state, group.raid.nest);

/** Wer gerade getroffen wird: Nummern der Tiere, auf die jemand schießt. */
function struckNow(group, fights) {
  const out = new Set();
  for (const { gun, firing } of fights) if (firing && gun.supply > 0) out.add(aimOf(group, gun));
  return out;
}

/** Ein schmaler Balken über einem Tier. */
function lifeBar(ctx, at, top, width, left) {
  ctx.fillStyle = LINE;
  ctx.fillRect(at.x - width / 2 - 1, at.y - top - 1, width + 2, 5);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(at.x - width / 2, at.y - top, width * left, 3);
}

/** Das laufende Rudel, jedes Tier für sich, und über dem vordersten die Kraft des ganzen Rudels. */
function packMovers(scene, group, fights, seen) {
  if (group.fading !== null) return [];
  const { size, wave } = group.outlook;
  const brood = broodOf(nestOf(group));
  const struck = struckNow(group, fights);
  const living = livingOf(group).map((n) => ({ n, on: beastAt(scene, group, n) }));
  const out = living.filter(({ on }) => seen(on)).map(({ n, on }) => {
    const life = lifeOf(group, n);
    return {
      x: on.x,
      y: on.y,
      paint(ctx, at, { tile }, frame) {
        drawBeast(ctx, at, tile, frame, { brood, n, wave, pose: on.pose, left: on.left, hit: struck.has(n) && (frame + n) % 4 === 0 });
        if (life !== null && life < 1) lifeBar(ctx, at, tile * (n ? TOP.special : TOP.leader), Math.max(12, tile), life);
      },
    };
  });
  // Wer weiter unten steht, verdeckt die anderen.
  out.sort((a, b) => a.y - b.y);
  const first = living.reduce((a, b) => (packSpot(b.n, size, wave)[0] < packSpot(a.n, size, wave)[0] ? b : a), living[0]);
  if (!first) return out;
  const top = bigOnes(wave) ? TOP.leader : 0.7;
  out.push({
    x: first.on.x,
    y: first.on.y,
    paint(ctx, at, { tile }) {
      const width = Math.max(26, tile * 1.4);
      const y = at.y - tile * top - 11;
      ctx.fillStyle = LINE;
      ctx.fillRect(at.x - width / 2 - 1, y, width + 2, 7);
      // Was ein Schlag aus dem Versteck gerade gekostet hat, blitzt violett nach.
      const [blow] = ambushesAt(group);
      if (blow) {
        ctx.fillStyle = STRIKE_COLOR;
        ctx.fillRect(at.x - width / 2, y + 1, width * blow.before, 5);
      }
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(at.x - width / 2, y + 1, width * group.left, 5);
      if (scene.replay) badge(ctx, at.x, y - 10, `${WAVES[wave].name}: ${living.length} von ${size}`, '#ff8a8a');
    },
  });
  return out;
}

const DEATH_MS = 900;

/** Gefallene kippen dort um, wo es sie traf, und verblassen. Nichts bleibt liegen. */
function fallenMovers(scene, group, seen) {
  const [brood, wave] = [broodOf(nestOf(group)), group.outlook.wave];
  return group.fallen.flatMap(({ n, age }) => {
    if (age < 0 || age >= DEATH_MS) return [];
    const on = beastAt(scene, group, n);
    if (!seen(on)) return [];
    return [
      {
        x: on.x,
        y: on.y,
        paint: (ctx, p, { tile }, frame) => drawBeast(ctx, p, tile, frame, { brood, n, wave, pose: 'look', left: on.left, hit: age < 120, dying: age < 120 ? 0 : age / DEATH_MS }),
      },
    ];
  });
}

/** Plätze um das Ziel, an dem sie nagen. */
const BITES = [[0, -0.9], [-1.2, 0.2], [1.2, 0.3], [-0.6, 1.1], [0.7, 1.2], [-1.4, -1], [1.4, -1], [-2.3, 0.7], [2.3, 0.8], [0, 2.2], [-1.6, 1.9], [1.7, 2], [-2.6, -0.5], [2.6, -0.5]];
// Für eine ganze Horde an einem Ziel: ein Ring darum.
for (let n = 0; n < 16; n++) BITES.push([3.3 * Math.cos((n * Math.PI) / 8), 2.9 * Math.sin((n * Math.PI) / 8)]);
const FLEE = 2.5; // Kacheln je Sekunde
const SPREAD_MS = 900; // so lange laufen sie vom Weg zu dem, was sie treffen
const FUNNEL = 3; // Kacheln, bis alle von ihrer Bahn auf den Weg eingeschwenkt sind

/**
 * Die Überlebenden verteilen sich auf alles, was getroffen wird, nagen dort und laufen dann auf ihrem Weg
 * zurück, bis sie verschwinden.
 */
const routes = new WeakMap();

/** Weg zu Fuß vom Ende des Zugs zu einem Bissen, um Wasser herum: Punkte wie bei einem Überfall. */
function biteRoute(world, ground, from, to) {
  const tile = (p) => wrapY(world, Math.floor(p.y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(p.x)));
  let known = routes.get(ground.wet);
  if (!known) routes.set(ground.wet, (known = new Map()));
  const key = `${tile(from)}>${tile(to)}`;
  let tiles = known.get(key);
  if (!tiles) known.set(key, (tiles = nearWay(world, tile(from), tile(to), ground) ?? []));
  // Von Kachelmitte zu Kachelmitte, auch in die letzte: Schräg zum Ziel schnitte der Weg eine nasse Ecke.
  const between = tiles.slice(1).map((i) => {
    const x = (i % world.w) + 0.5;
    return { x, y: from.y + deltaY(world, from.y, Math.floor(i / world.w) + 0.5) };
  });
  return [from, ...between, to];
}

const REACH_STEPS = 12;

/** Kacheln, die von p aus in wenigen Schritten trocken zu erreichen sind. */
function dryAround(world, wet, p) {
  const start = wrapY(world, Math.floor(p.y)) * world.w + Math.floor(p.x);
  const found = new Set([start]);
  let edge = [start];
  for (let step = 0; step < REACH_STEPS; step++) {
    const next = [];
    for (const i of edge) {
      const x = i % world.w;
      const y = (i - x) / world.w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const to = wrapY(world, ny) * world.w + nx;
        if (nx < 0 || nx >= world.w || wet[to] || found.has(to)) continue;
        found.add(to);
        next.push(to);
      }
    }
    edge = next;
  }
  return found;
}

export function leavers(scene, group) {
  if (group.over >= BITE_MS) return [];
  const { state, world } = scene;
  const ground = wetness(state, world);
  const { wet } = ground;
  const end = raiderPoint(group);
  const spots = group.outlook.hits.map(({ key }) => structureAt(state, key)).filter(Boolean);
  const gone = Math.max(0, group.over - LEAVE_MS);
  const [brood, wave] = [broodOf(nestOf(group)), group.outlook.wave];
  const reach = dryAround(world, wet, end);
  const tileAt = (x, y) => wrapY(world, Math.floor(y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(x)));
  return livingOf(group).map((n, k) => {
    const behind = packSpot(n, group.outlook.size, wave)[0];
    const spot = spots[k % spots.length] ?? end;
    // Am Wasser drängen sie sich auf der trockenen Seite.
    const flies = canFly(brood, n, wave);
    const places = BITES.filter(([x, y]) => flies || reach.has(tileAt(spot.x + x, spot.y + y)));
    const [dx, dy] = places[Math.floor(k / Math.max(1, spots.length)) % places.length] ?? [0, 0];
    // Kommt keiner zu Fuß an das Ziel heran, bleiben sie am Ende ihres Wegs.
    const bite = flies || places.length ? { x: spot.x + dx, y: end.y + deltaY(world, end.y, spot.y) + dy } : end;
    // Zu Fuß geht es um das Wasser herum, Flieger nehmen die gerade Linie.
    const route = flies ? [end, bite] : biteRoute(world, ground, end, bite);
    const length = pathLength(route);
    // Erst den Rest des Wegs, dann zum Bissen. Wer weiter hinten läuft, kommt später an.
    const total = behind + length;
    const run = SPREAD_MS + total * 170;
    const biting = group.over >= run && !gone;
    // Zurück geht es denselben Weg.
    const share = Math.min(1, group.over / run);
    // Wer beim Abzug noch unterwegs war, kehrt dort um, wo er ist.
    const walked = gone ? Math.max(0, total * Math.min(1, LEAVE_MS / run) - (gone / 1000) * FLEE * 2) : share * total;
    // Die eigene Bahn neben dem Weg läuft auf den ersten Kacheln aus.
    const start = placeInLine(scene, group, n, behind);
    const from = raiderPoint(group, behind);
    const [ox, oy] = [start.x - from.x, deltaY(world, from.y, start.y)];
    const way = (d) => (d < behind ? raiderPoint(group, behind - d) : pointAlong(route, d - behind));
    // Wie viel der Bahn neben dem Weg an jeder Stelle trocken ist. Engstellen wirken schon davor, damit niemand springt.
    const funnel = Math.max(0.25, Math.min(FUNNEL, total)); // am Bissen ist niemand mehr neben dem Weg
    const narrow = flies ? [] : Array.from({ length: Math.ceil(funnel * 10) }, (_, i) => {
      const [at, on] = [i / 10, way(i / 10)];
      const lane = 1 - at / funnel;
      return [at, dryReach(state, world, on, { x: on.x + ox * lane, y: on.y + oy * lane }, 1) * lane];
    });
    const room = (d) => Math.max(0, narrow.reduce((least, [at, wide]) => Math.min(least, wide + Math.abs(d - at) / funnel), 1));
    const along = (d) => {
      const on = way(d);
      const lane = Math.max(0, 1 - d / funnel);
      const mixed = { x: on.x + ox * lane, y: on.y + oy * lane };
      if (flies) return mixed;
      // Neben dem Weg nur so weit, wie es trocken ist: Auch eine trockene Stelle jenseits des Wassers zählt nicht.
      const wide = Math.min(lane, room(d));
      const spot = { x: on.x + ox * wide, y: on.y + oy * wide };
      return wet[tileAt(spot.x, spot.y)] ? on : spot;
    };
    const here = along(walked);
    // Beim Nagen schauen sie auf das Ziel, sonst in Laufrichtung.
    const next = along(Math.max(0, Math.min(total, walked + (gone ? -0.2 : 0.2))));
    const left = biting ? dx > 0 : next.x < here.x;
    return {
      n,
      ...here,
      paint(ctx, p, { tile }, frame) {
        ctx.globalAlpha = Math.min(1, (BITE_MS - group.over) / 1200);
        drawBeast(ctx, p, tile, frame, { brood, n, wave, left, pose: biting ? 'eat' : 'walk' });
        ctx.globalAlpha = 1;
        if (biting && (frame + n) % 5 < 2) sparks(ctx, p, Math.max(1, Math.round(tile / 16)), frame);
      },
    };
  }).sort((a, b) => a.y - b.y);
}

/** Streuner, die an einer Stelle nagen. age (ms): Kurz vor BITE_MS verblassen sie. */
function biters(x, y, count, age) {
  return BITES.slice(0, count).map(([dx, dy], n) => ({
    x: x + dx,
    y: y + dy,
    paint(ctx, at, { tile }, frame) {
      ctx.globalAlpha = Math.max(0, Math.min(1, (BITE_MS - age) / 1200));
      drawBeast(ctx, at, tile, frame, { n, left: dx > 0, pose: 'eat' });
      ctx.globalAlpha = 1;
      if ((frame + n) % 5 < 2 && age < LEAVE_MS) sparks(ctx, at, Math.max(1, Math.round(tile / 16)), frame);
    },
  }));
}
