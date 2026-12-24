import { WAVES } from '../game/balance.js';
import { bossesNear, bossesOf, bossSighting, bossTrail } from '../game/boss.js';
import { raidsActive, waveOf } from '../game/raiders.js';
import { deltaY, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { inSight, isKnown } from '../game/sight.js';
import { worldToScreen } from './camera.js';
import { beastSprite } from './figures/sprites.js';
import { drawSite } from './siteArt.js';

// Kreaturen um die Nester und die wandernden Bosse. Reine Anzeige aus der Uhrzeit.

const WATER = TERRAIN_TYPES.indexOf('water');
const HERD = 4; // so viele sind immer am Nest
const GATHER_MS = 2 * 60000; // so lange vor dem Aufbruch sammelt sich ein Rudel
const WALK_MS = 2600;
export const BOSS_WIDTH = 3.4; // Kacheln

/** Feste Zufallszahl von 0 bis unter n. */
const pick = (a, b, n) => Math.floor((((Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0) % 9973) / 9973 * n);

const grounds = new WeakMap();
/** Trockene Stellen rund um ein Nest, 2 bis 3 Kacheln von der Mitte. */
function groundAround(world, site) {
  if (!grounds.has(site)) {
    const spots = [];
    for (let dy = -3; dy <= 4; dy++) {
      for (let dx = -3; dx <= 4; dx++) {
        const [x, y] = [site.x + dx, site.y + dy];
        const far = Math.max(Math.abs(dx - 0.5), Math.abs(dy - 0.5));
        if (far < 2 || far > 3 || x < 0 || x >= world.w) continue;
        if (world.terrain[wrapY(world, y) * world.w + x] !== WATER) spots.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    // Im Kreis geordnet, damit niemand quer durch das Nest läuft.
    const angle = (p) => Math.atan2(p.y - site.y - 1, p.x - site.x - 1);
    grounds.set(site, spots.sort((a, b) => angle(a) - angle(b)));
  }
  return grounds.get(site);
}

/**
 * Was die n-te Kreatur am Nest gerade tut: { x, y, pose }. Sie läuft ein Stück um das Nest, dann frisst,
 * schläft oder schaut sie eine Weile. pose: 'walk', 'eat', 'sleep', 'look'.
 */
export function nestBeast(world, site, n, now) {
  const spots = groundAround(world, site);
  if (!spots.length) return null;
  const span = 9000 + n * 1700;
  const turn = Math.floor(now / span);
  const seed = site.x * 131 + site.y * 17 + n * 1009;
  // Jede hat ihr eigenes Viertel, so stehen nie zwei aufeinander.
  const part = spots.length / HERD;
  const at = (k) => spots[Math.floor((n % HERD) * part) + pick(seed, k, Math.max(1, Math.floor(part)))];
  const [from, to] = [at(turn - 1), at(turn)];
  const t = now % span;
  const share = Math.min(1, t / WALK_MS);
  const moving = share < 1 && from !== to;
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    pose: moving ? 'walk' : ['eat', 'look', 'sleep', 'eat'][pick(seed, turn + 500, 4)],
  };
}

/** So viele stehen zusätzlich da, weil bald ein Rudel aufbricht. */
export function gathering(state, site, now) {
  if (!raidsActive(state)) return 0;
  return [site.key, `home/${site.key}`].reduce((sum, key) => {
    const left = (state.raids[key] ?? -1) - now;
    return left <= 0 || left > GATHER_MS ? sum : Math.max(sum, Math.ceil(WAVES[waveOf(state, key)].size * (1 - left / GATHER_MS)));
  }, 0);
}

/** Eine Kreatur am Nest. n versetzt die Bewegungen. */
function paintBeast(ctx, at, tile, frame, n, pose) {
  const sprite = beastSprite(pose === 'walk' && (frame >> 1) % 2 ? 'walkB' : pose === 'sleep' ? 'sleep' : 'walkA');
  const dot = Math.max(1, Math.round(tile / 14));
  const width = Math.max(14, tile * 1.2);
  const height = (width * sprite.height) / sprite.width;
  // Beim Fressen nickt sie, im Schlaf atmet sie.
  const dip = pose === 'eat' ? ((frame + n * 3) >> 1) % 2 : pose === 'sleep' ? ((frame + n * 5) >> 3) % 2 : 0;
  ctx.drawImage(sprite, at.x - width / 2, at.y - height / 2 + dip * dot, width, height - (pose === 'sleep' ? dip * dot : 0));
  if (pose === 'eat') {
    ctx.fillStyle = '#c9e86a';
    ctx.fillRect(at.x - dot * 2, at.y + height / 2, dot * 4, dot);
  }
  if (pose === 'sleep' && tile >= 16) snore(ctx, at.x + width * 0.4, at.y - height * 0.5, dot, frame + n * 9);
}

/** Zwei aufsteigende z. */
function snore(ctx, x, y, dot, frame) {
  ctx.fillStyle = '#dbe6ff';
  for (const shift of [0, 12]) {
    const age = (frame + shift) % 24;
    const [left, top] = [x + (age >> 3) * dot, y - (age >> 1) * dot];
    ctx.fillRect(left, top, dot * 3, dot);
    ctx.fillRect(left + dot, top + dot, dot, dot);
    ctx.fillRect(left, top + dot * 2, dot * 3, dot);
  }
}

/** Kreaturen um alle Nester im Bild. */
export function nestMovers({ state, world, camera, view, now, allSight, replay }) {
  if (replay) return [];
  const [wide, high] = [view.width / camera.tile / 2 + 5, view.height / camera.tile / 2 + 5];
  return world.sites
    .filter((s) => s.kind === 'nest' && Math.abs(s.x - camera.x) < wide && Math.abs(deltaY(world, camera.y, s.y)) < high)
    .flatMap((site) => {
      const extra = gathering(state, site, now);
      return Array.from({ length: HERD + extra }, (_, n) => {
        const beast = nestBeast(world, site, n, now);
        if (!beast || !isKnown(state, world, beast.x, beast.y) || (!allSight && !inSight(state, world, beast.x, beast.y, now))) return null;
        return { x: beast.x, y: beast.y, paint: (ctx, at, { tile }, frame) => paintBeast(ctx, at, tile, frame, n, n < HERD ? beast.pose : 'look') };
      }).filter(Boolean);
    });
}

/** Bosse in Sicht: Sie stapfen oder schlafen. */
export function bossMovers({ state, world, camera, view, now, allSight, replay }) {
  if (replay) return [];
  return bossesNear(world, camera, Math.max(view.width, view.height) / camera.tile / 2 + 6).flatMap((boss) => {
    const here = bossSighting(state, world, boss, now, allSight);
    if (!here?.live || !isKnown(state, world, here.x, here.y)) return [];
    return [{
      x: here.x,
      y: here.y,
      paint(ctx, at, { tile }, frame) {
        const width = tile * BOSS_WIDTH;
        const pose = here.resting ? 'boss-sleep' : ['boss-walkA', 'boss', 'boss-walkB', 'boss'][(frame >> 2) % 4];
        const bob = here.resting ? (frame >> 4) % 2 : (frame >> 2) % 2;
        drawSite(ctx, pose, at.x, at.y - bob * Math.max(1, tile / 16), width);
        if (here.resting && tile >= 10) snore(ctx, at.x + width * 0.3, at.y - width * 0.35, Math.max(1, Math.round(tile / 9)), frame >> 1);
      },
    }];
  });
}

/** Trampelpfade der Bosse auf gesehenem Land. */
export function drawTrails(ctx, { state, world, camera, view }) {
  const { tile } = camera;
  if (tile < 5) return;
  const dot = Math.max(1, Math.round(tile / 12));
  for (const boss of bossesNear(world, camera, Math.max(view.width, view.height) / tile / 2 + 6)) {
    const trail = bossTrail(state, world, boss);
    trail.forEach((p, d) => {
      const at = worldToScreen(camera, view, world, p.x, p.y);
      if (at.x < -20 || at.y < -20 || at.x > view.width + 20 || at.y > view.height + 20 || !isKnown(state, world, p.x, p.y)) return;
      const next = trail[(d + 1) % trail.length];
      const upright = Math.abs(next.y - p.y) > Math.abs(next.x - p.x);
      // Abwechselnd linke und rechte Pranke, je drei Krallen.
      const side = (d % 2 ? 1 : -1) * tile * 0.28;
      const [x, y] = [Math.round(at.x + (upright ? side : 0)), Math.round(at.y + (upright ? 0 : side))];
      ctx.fillStyle = '#5a2a3c';
      ctx.fillRect(x - dot * 1.5, y - dot, dot * 3, dot * 2);
      ctx.fillRect(x - dot * 2, y - dot * 2, dot, dot);
      ctx.fillRect(x - dot * 0.5, y - dot * 2.5, dot, dot);
      ctx.fillRect(x + dot, y - dot * 2, dot, dot);
    });
  }
}

/** Außer Sicht steht der Boss blass dort, wo man ihn zuletzt sah: [{ x, y, at }]. */
export const bossGhosts = (state, world, now, allSight) =>
  bossesOf(world)
    .map((boss) => bossSighting(state, world, boss, now, allSight))
    .filter((seen) => seen && !seen.live);
