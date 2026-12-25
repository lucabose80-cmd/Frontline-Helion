import { CORE_GUARD_LESS, LOW, MIN_CORE, SORTIE_MS, SUPPLY_MIN, SURGE } from './balance.js';
import { BUILDINGS } from './buildings.js';
import { strengthShare } from './condition.js';
import { dryWays, openGround, wayInside, wetness } from './dry.js';
import { rulesOf } from './factions.js';
import { guardOf, gunOf } from './guns.js';
import { postUse } from './outposts.js';
import { flood } from './paths.js';
import { deltaY, ownHomeIndex, wrapY } from './ring.js';
import { rectTiles } from './roads.js';
import { aiHomes, homePlot, plotRect, worldFor } from './sight.js';

// Verteidigung der Hauptbasis: Plasmatürme, Wachen und Miliz. Wie sie kämpfen, steht in guns.js.
// state.homeSupply = { energy, food }: Anteil des Bedarfs im letzten Rechenschritt, in Prozent.

/** Ist diese Wache gerade beim Gegenschlag (sortie.js) und fehlt hier? */
export const isAway = (state, id) => state.sorties.some((s) => s.house === id && s.start <= state.simTime && state.simTime < s.start + 2 * SORTIE_MS);

/**
 * Wer die Hauptbasis verteidigt: [{ building, kind ('plasma' oder 'guard'), fight, range, lvl,
 * use (je Stunde) }]. Ohne Wachstube starten die Wachen vom Kern.
 */
export function homeFighters(state) {
  const guard = guardOf(state);
  const out = [];
  const squad = (building, lvl, use) => out.push({ building, kind: 'guard', fight: guard.kind, range: guard.range, lvl, use: scaled(use, lvl) });
  let militia = null;
  for (const b of state.base.buildings) {
    if (b.lvl < 1 || isAway(state, b.id)) continue;
    if (b.type === 'plasma') {
      const { kind, range } = gunOf(state);
      out.push({ building: b, kind: 'plasma', fight: kind, range, lvl: b.lvl, use: scaled(postUse(state, b.type), b.lvl) });
    } else if (b.type === 'guard' && guard.from === 'guard') squad(b, b.lvl, guard.use);
    else if (b.type === 'core' && guard.from !== 'guard' && b.lvl >= MIN_CORE.guard) squad(b, b.lvl - CORE_GUARD_LESS, guard.use);
    else if (b.type === 'arcology' && rulesOf(state).merge.arcology === 'militia' && !(militia?.lvl >= b.lvl)) militia = b;
  }
  // Die Miliz isst schon als Bewohner. Nur die größte Arkologie stellt eine.
  if (militia) squad(militia, Math.ceil(militia.lvl / 2), {});
  return out;
}

const scaled = (use, lvl) => Object.fromEntries(Object.entries(use).map(([id, perHour]) => [id, perHour * LOW[lvl]]));

/** Verbrauch der Verteidiger je Stunde: [{ building, type, id, perHour }]. */
export const homeUse = (state) =>
  homeFighters(state).flatMap(({ building, use }) => Object.entries(use).map(([id, perHour]) => ({ building, type: building.type, id, perHour })));

/** Summe daraus, { energy, food } je Stunde. */
export function homeNeed(uses) {
  const need = { energy: 0, food: 0 };
  for (const { id, perHour } of uses) need[id] += perHour;
  return need;
}

/** Kämpft die Hauptbasis gerade mit Überspannung? Dann läuft eine Zündung aus dem Plasmakraftwerk. */
export const isSurging = (state) =>
  state.boostUntil > state.simTime &&
  rulesOf(state).merge.plasmaplant === 'surge' &&
  state.base.buildings.some((b) => b.type === 'plasmaplant' && b.lvl > 0 && !b.merging);

/** Wirksame Kraft eines Verteidigers in Prozent: Versorgung mal Zustand, nie unter der Grenze, mit Überspannung mehr. */
export function homeShare(state, { building, use }) {
  const supply = Math.min(100, ...Object.keys(use).map((id) => state.homeSupply[id]));
  return strengthShare(state, `base:${building.id}`, Math.max(SUPPLY_MIN, supply)) * (isSurging(state) ? SURGE : 1);
}

const ways = new WeakMap();

/**
 * Vom nächsten Nest bis an den Rand des Baufelds, um fremde Basen und Wasser herum: { nest, tiles }.
 * goals: nur an diesen Kacheln des Baufelds ankommen.
 */
function wayHome(state, goals) {
  const { seed } = state;
  // Der Boden der Basis entscheidet mit, wo sie an Land kommen.
  let known = ways.get(state.base.tiles);
  if (!known) ways.set(state.base.tiles, (known = new Map()));
  const key = goals?.join() ?? '';
  let way = known.get(key);
  if (!way) {
    const world = worldFor(seed);
    const others = new Set(aiHomes(seed).flatMap((i) => rectTiles(world, plotRect(world, i))));
    const own = rectTiles(world, plotRect(world, ownHomeIndex(seed)));
    const blocked = (i) => others.has(i);
    const { cost } = flood(world, own, null, { blocked });
    const at = ({ x, y }) => y * world.w + x;
    const nest = world.sites.filter((s) => s.kind === 'nest').reduce((a, b) => (cost[at(b)] < cost[at(a)] ? b : a));
    const tiles = dryWays(world, goals ?? own, wetness(state, world), blocked)(at(nest));
    known.set(key, (way = { nest: nest.key, tiles }));
  }
  return way;
}

/** Was Streuner in der Basis treffen können: alles Fertige außer dem Kern. */
const targets = (state) => state.base.buildings.filter((b) => b.lvl > 0 && b.type !== 'core');

/** Abstand der Weltkachel i zu einem Gebäude in Schritten { dx, dy }, 0 daneben oder darauf. */
function gapTo(world, plot, b, i) {
  const { w, h } = BUILDINGS[b.type];
  const x = i % world.w;
  const y = deltaY(world, plot.y, Math.floor(i / world.w));
  const off = (at, from, size) => (at < from ? from - at : at >= from + size ? from + size - 1 - at : 0);
  return { dx: off(x, plot.x + b.x, w), dy: off(y, b.y, h) };
}

/** Gebäude der Basis, die Kachel i am nächsten stehen, das nächste zuerst. */
export function nearestAtHome(state, i) {
  const world = worldFor(state.seed);
  const plot = homePlot(state, world);
  return targets(state)
    .map((building) => {
      const { dx, dy } = gapTo(world, plot, building, i);
      return { building, steps: Math.abs(dx) + Math.abs(dy) };
    })
    .sort((a, b) => a.steps - b.steps || a.building.id - b.building.id);
}

/**
 * Weg des Nests, das die Hauptbasis angreift: { nest, tiles, target }. Er endet neben dem ersten Gebäude.
 * null, solange nur der Kern steht.
 */
export function homeRaid(state) {
  if (!targets(state).length) return null;
  const world = worldFor(state.seed);
  const plot = homePlot(state, world);
  let { nest, tiles } = wayHome(state);
  // Das nächste Gebäude, zu dem man von dort ohne Wasser kommt.
  const inside = () => {
    for (const one of nearestAtHome(state, tiles.at(-1))) {
      const around = wayInside(state, world, tiles.at(-1), one.building);
      if (around) return { first: one, around };
    }
    return null;
  };
  let found = inside();
  if (!found) {
    // Von dieser Seite ist alles abgeschnitten: an einer Stelle ankommen, von der es trocken weitergeht.
    const open = openGround(state, world, targets(state));
    const goals = rectTiles(world, plotRect(world, ownHomeIndex(state.seed))).filter((i) => open.has(i));
    if (goals.length) {
      ({ nest, tiles } = wayHome(state, goals));
      found = inside();
    }
  }
  const first = found?.first ?? nearestAtHome(state, tiles.at(-1))[0];
  const around = found?.around;
  const way = around ? [...tiles, ...around] : [...tiles];
  // Führt nur Wasser hin, geht es geradeaus.
  while (!around) {
    const at = way.at(-1);
    const { dx, dy } = gapTo(world, plot, first.building, at);
    if (Math.abs(dx) + Math.abs(dy) <= 1) break;
    const [x, y] = [at % world.w, Math.floor(at / world.w)];
    // Der längere Rest zuerst, so laufen sie nicht in Treppen am Rand entlang.
    way.push(Math.abs(dx) >= Math.abs(dy) ? y * world.w + x + Math.sign(dx) : wrapY(world, y + Math.sign(dy)) * world.w + x);
  }
  return { nest: `home/${nest}`, tiles: way, target: { kind: 'base' } };
}
