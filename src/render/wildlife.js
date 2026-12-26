import { NEST_FILL_MS } from '../game/balance.js';
import { bossAt, bossesNear, bossesOf, bossSighting, bossTrail } from '../game/boss.js';
import { leftAt, nestFill, packSize, partnerOf, siteOf } from '../game/nests.js';
import { bigOnes } from '../game/pack.js';
import { raidPlan, raidsActive, raidStrength, waveOf } from '../game/raiders.js';
import { deltaY, TERRAIN_TYPES, wrapY } from '../game/ring.js';
import { inSight, isKnown } from '../game/sight.js';
import { worldToScreen } from './camera.js';
import { isFightingAt } from './effects/sortieFight.js';
import { broodOf, drawBeast } from './figures/beast.js';
import { drawSite } from './siteArt.js';

// Kreaturen um die Nester und die wandernden Bosse. Reine Anzeige aus der Uhrzeit.

const WATER = TERRAIN_TYPES.indexOf('water');
const HERD = 4; // so viele wohnen am vollen Nest
const GATHER_MS = 2 * 60000; // so lange vor dem Aufbruch sammelt sich ein Rudel
const WALK_MS = 2600;
export const BOSS_WIDTH = 3.5; // Kacheln, 32 Bildpunkte je Kachel

/** Feste Zufallszahl von 0 bis unter n. */
const pick = (a, b, n) => Math.floor((((Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0) % 9973) / 9973 * n);

const grounds = [new WeakMap(), new WeakMap()];
/** Trockene Stellen rund um ein Nest: 2,5 Kacheln von der Mitte, für ein Rudel (wide) weiter außen und mehr. */
function groundAround(world, site, wide) {
  const known = grounds[wide ? 1 : 0];
  if (!known.has(site)) {
    const [near, most] = wide ? [3.5, 4.5] : [2.5, 2.5];
    const spots = [];
    for (let dy = -4; dy <= 5; dy++) {
      for (let dx = -4; dx <= 5; dx++) {
        const [x, y] = [site.x + dx, site.y + dy];
        const far = Math.max(Math.abs(dx - 0.5), Math.abs(dy - 0.5));
        if (far < near || far > most || x < 0 || x >= world.w) continue;
        if (world.terrain[wrapY(world, y) * world.w + x] !== WATER) spots.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    // Im Kreis geordnet, damit niemand quer durch das Nest läuft.
    const angle = (p) => Math.atan2(p.y - site.y - 1, p.x - site.x - 1);
    known.set(site, spots.sort((a, b) => angle(a) - angle(b)));
  }
  return known.get(site);
}

/**
 * Was die n-te Kreatur am Nest gerade tut: { x, y, pose, left (Blick nach links) }. Sie läuft ein Stück um das Nest, dann frisst,
 * schläft oder schaut sie eine Weile. pose: 'walk', 'eat', 'sleep', 'look'.
 */
export function nestBeast(world, site, n, now) {
  // Wer zum Rudel gehört, ist unruhig und steht weiter außen.
  const herd = n < HERD;
  const spots = groundAround(world, site, !herd);
  if (!spots.length) return null;
  const span = herd ? 5600 + n * 900 : 3400 + (n % 5) * 300;
  const turn = Math.floor(now / span);
  const seed = site.x * 131 + site.y * 17 + n * 1009;
  // Jede hat ihr eigenes Viertel, so stehen nie zwei aufeinander.
  const part = spots.length / HERD;
  const own = herd ? n * part : ((n * 0.382) % 1) * spots.length;
  const at = (k) => spots[(Math.floor(own) + pick(seed, k, herd ? Math.max(1, Math.floor(part)) : 3)) % spots.length];
  const [from, to] = [at(turn - 1), at(turn)];
  const t = now % span;
  const share = Math.min(1, t / WALK_MS);
  const moving = share < 1 && from !== to;
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    left: to.x < from.x,
    pose: moving ? 'walk' : (herd ? ['eat', 'look', 'sleep', 'eat'] : ['look', 'eat', 'look', 'look'])[pick(seed, turn + 500, 4)],
  };
}

/** Nummer des ersten Tiers dieses Rudels am Nest: Überfall draußen und auf die Hauptbasis getrennt. */
const firstOf = (nest) => (nest.startsWith('home/') ? HERD + 40 : HERD);
const HATCH_MS = 3500; // so lange kriecht eines aus dem Nest

/** Ein Tier, das zur Zeit born zu schlüpfen beginnt und dann nach spot läuft: wie spot mit grow (0 bis 1), vorher null. */
function hatch(site, spot, born, now) {
  if (now < born || !spot) return null;
  const grow = Math.min(1, (now - born) / HATCH_MS);
  if (grow === 1) return { ...spot, grow };
  const [x, y] = [site.x + 1, site.y + 1.4];
  return { x: x + (spot.x - x) * grow, y: y + (spot.y - y) * grow, pose: 'walk', left: spot.x < x, grow };
}

/** Bewohner Nummer n eines Nests, oder null: Nach einem Aufbruch ist es leer, dann schlüpft einer nach dem anderen. */
export function resident(state, world, site, n, now) {
  const left = Math.max(leftAt(state, site.key, now), leftAt(state, `home/${site.key}`, now));
  return hatch(site, nestBeast(world, site, n, now), left + ((n + 1) * NEST_FILL_MS) / HERD, now);
}

/**
 * Das Rudel hinter einem Überfall: { nest, wave (Nummer in WAVES), size, start, herd }. herd: So viele Bewohner
 * ziehen mit, die anderen schlüpfen dafür. Kommen aus einem Nest zwei auf einmal, gehen sie mit dem ersten.
 */
export function packOf(state, nest) {
  const [start, wave, partner] = [state.raids[nest], waveOf(state, nest), partnerOf(nest)];
  const taken = leftAt(state, partner, start) >= start - GATHER_MS && (state.raids[partner] !== start || nest.startsWith('home/'));
  const herd = taken ? 0 : Math.floor(nestFill(state, siteOf(nest), start - GATHER_MS) * HERD);
  return { nest, wave, size: packSize(state, nest, wave), start, herd };
}

/**
 * Das k-te Tier eines Rudels (packOf), solange es noch am Nest wartet: { x, y, pose, grow (0 bis 1) } oder null,
 * solange es nicht geschlüpft ist. Sie kommen einzeln heraus, nur die Bewohner sind schon da.
 */
export function packBeast(world, site, { nest, wave, size, start, herd }, k, now) {
  const n = k - bigOnes(wave);
  if (n >= 0 && n < herd) return hatch(site, nestBeast(world, site, n, now), -Infinity, now);
  const born = start - GATHER_MS + ((n < 0 ? k : k - herd) * (GATHER_MS - 2 * HATCH_MS)) / (size - herd);
  return hatch(site, nestBeast(world, site, firstOf(nest) + k, now), born, now);
}

/** Rudel, die sich an diesem Nest gerade sammeln (packOf). */
export function gathering(state, site, now) {
  if (!raidsActive(state)) return [];
  return raidPlan(state)
    .filter((raid) => siteOf(raid.nest) === site.key && state.raids[raid.nest] > now && state.raids[raid.nest] - now <= GATHER_MS && raidStrength(state, raid) > 0)
    .map(({ nest }) => packOf(state, nest));
}

/**
 * Wo das k-te Tier eines laufenden Rudels ist: Alle brechen zugleich von ihrem Platz am Nest auf
 * und reihen sich ein. on: sein Platz im Zug { x, y, left }, walked: Kacheln, die der Erste gelaufen ist.
 */
export function marching(world, pack, k, { on, walked }, now) {
  const share = Math.min(1, walked / JOIN);
  const site = share < 1 && world.sites.find((s) => s.key === siteOf(pack.nest));
  const from = site && packBeast(world, site, pack, k, now);
  if (!from) return { ...on, pose: 'walk' };
  const left = share ? on.x < from.x : from.left;
  return { x: from.x + (on.x - from.x) * share, y: from.y + deltaY(world, from.y, on.y) * share, left, pose: share ? 'walk' : from.pose };
}
const JOIN = 3; // Wegkacheln, bis alle im Zug laufen

/** Eine Kreatur am Nest. look: wie bei drawBeast, shift versetzt die Bewegungen. */
function paintBeast(ctx, at, tile, frame, { shift, ...look }) {
  const { pose, left } = look;
  const dot = Math.max(1, Math.round(tile / 14));
  // Im Schlaf atmet sie.
  const dip = pose === 'sleep' ? ((frame + shift * 5) >> 3) % 2 : 0;
  const { width, height } = drawBeast(ctx, { x: at.x, y: at.y + dip * dot }, tile, frame, look);
  if (pose === 'eat') morsel(ctx, at.x + (left ? -1 : 1) * width * 0.42, at.y + height * 0.34, dot, frame + shift * 3);
  if (pose === 'sleep' && tile >= 16) snore(ctx, at.x + (left ? -0.4 : 0.25) * width, at.y - height * 0.3, dot, frame + shift * 9);
}

// Woran sie nagen: ein Knochen mit Fleischfetzen, "." frei, k Kontur, w Knochen, s Schatten, r und d Fleisch.
const MORSEL = ['.kk.......kk.', 'kwwk.kkk.kwwk', 'kwwwkrrdkwwsk', '.kswwrrrdwsk.', 'kwwskrddkswwk', 'kssk.kkk.kssk', '.kk.......kk.'];
const MORSEL_COLORS = { k: '#0a0e17', w: '#e8ddc8', s: '#99836e', r: '#c22f3f', d: '#6d1f2c' };

/** Der Happen, mit Krümeln, die beim Zubeißen wegspritzen. */
function morsel(ctx, x, y, dot, frame) {
  const pixel = Math.max(1, Math.round(dot / 2));
  const [left, top] = [Math.round(x - (MORSEL[0].length * pixel) / 2), Math.round(y - (MORSEL.length * pixel) / 2)];
  MORSEL.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    ctx.fillStyle = MORSEL_COLORS[c];
    ctx.fillRect(left + i * pixel, top + j * pixel, pixel, pixel);
  }));
  const age = (frame >> 1) % 4;
  ctx.fillStyle = MORSEL_COLORS.r;
  for (const side of [-1, 1]) ctx.fillRect(Math.round(x + side * (6 + age * 2) * pixel), Math.round(y - (4 - (age - 2) * (age - 2)) * pixel), pixel, pixel);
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
      const brood = broodOf(site.key);
      const gathered = gathering(state, site, now);
      // Wer mitzieht, wird mit dem Rudel gezeichnet.
      const joined = Math.max(0, ...gathered.map((pack) => pack.herd));
      // Während eines Gegenschlags stecken die Bewohner im Kampf (effects/sortieFight.js).
      const busy = isFightingAt(state, world, site.key, now);
      const herd = Array.from({ length: HERD }, (_, n) => ({ n, shift: n, beast: busy || n < joined ? null : resident(state, world, site, n, now) }));
      const packs = gathered.flatMap((pack) =>
        Array.from({ length: pack.size }, (_, k) => ({ n: k, shift: firstOf(pack.nest) + k, beast: packBeast(world, site, pack, k, now), wave: pack.wave })),
      );
      return [...herd, ...packs].flatMap(({ beast, ...more }) => {
        if (!beast || !isKnown(state, world, beast.x, beast.y) || (!allSight && !inSight(state, world, beast.x, beast.y, now))) return [];
        return [{ x: beast.x, y: beast.y, paint: (ctx, at, { tile }, frame) => paintBeast(ctx, at, tile, frame, { brood, ...more, ...beast }) }];
      });
    });
}

/** So weit voraus wird geschaut, um zu wissen, wohin er läuft. */
const AHEAD_MS = 2000;

/** Wohin der Boss gerade läuft: 'l', 'r', 'up' oder '' (zum Betrachter, auch wenn er steht). */
export function bossFacing(state, world, boss, now) {
  const [from, to] = [bossAt(state, world, boss, now), bossAt(state, world, boss, now + AHEAD_MS)];
  const [dx, dy] = [to.x - from.x, deltaY(world, from.y, to.y)];
  if (!dx && !dy) return '';
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'l' : 'r';
  return dy < 0 ? 'up' : '';
}

/** Wo sein Maul gegenüber seiner Mitte liegt, in Kacheln: { x, y }. here: wo er gerade steht. */
export function bossMouth(state, world, here, now) {
  const boss = bossesOf(world).find((b) => {
    const at = bossAt(state, world, b, now);
    return Math.abs(at.x - here.x) < 0.5 && Math.abs(deltaY(world, at.y, here.y)) < 0.5;
  });
  const facing = boss && !bossAt(state, world, boss, now).resting ? bossFacing(state, world, boss, now) : '';
  return { l: { x: -1.5, y: 0.45 }, r: { x: 1.5, y: 0.45 }, up: { x: 0, y: -0.5 } }[facing] ?? { x: 0, y: 0.3 };
}

/** Bild des laufenden Bosses im Schritt step (0 bis 3). */
export const bossWalk = (facing, step) => {
  const name = facing ? `boss-${facing}` : 'boss';
  return [facing ? `${name}A` : 'boss-walkA', name, facing ? `${name}B` : 'boss-walkB', name][step % 4];
};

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
        const pose = here.resting ? 'boss-sleep' : bossWalk(bossFacing(state, world, boss, Date.now()), frame >> 2);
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
