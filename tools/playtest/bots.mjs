// Bots für den Playtest. Sie spielen nur über src/game/, mit denselben Funktionen wie die Oberfläche.
import {
  buildBlocker,
  buildCost,
  findAnchor,
  isLarge,
  moveBlocker,
  moveBuilding,
  nearestAnchor,
  startBuild,
  startBuildAt,
  startUpgrade,
  upgradeBlocker,
} from '../../src/game/build.js';
import { BUILDABLE, BUILDINGS, MAX_LEVEL } from '../../src/game/buildings.js';
import { crewBusy, crewJobs, crewSlots } from '../../src/game/crews.js';
import { buildingStatuses, capacity, collect, isFull } from '../../src/game/economy.js';
import { createRng } from '../../src/game/rng.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';

const MINUTE = 60000;
export const DAY = 1440 * MINUTE;

// Besuche je Tag: [Minute am Tag, Dauer in Minuten].
const OFTEN = [[420, 15], [540, 5], [720, 15], [900, 5], [1080, 20], [1200, 10], [1350, 10]];
export const BOTS = {
  bauer: { visits: OFTEN },
  sparer: { visits: [[480, 10], [780, 10], [1140, 10], [1320, 5]], reserve: 0.3 },
  gelegen: { visits: [[480, 4], [1200, 6]] },
  chaot: { visits: OFTEN, random: true },
};

/** Reihenfolge, in der die vernünftigen Bots Neues bauen. */
const ORDER = ['reactor', 'drill', 'smelter', 'recycler', 'hydro', 'depot', 'habitat'];

/** Alle Kachelecken, Kristalladern zuerst (für den Bohrer). */
function cells(base) {
  const all = base.tiles.map((tile, i) => ({ x: i % base.w, y: Math.floor(i / base.w), t: tile.t }));
  return all.sort((a, b) => (b.t === 'crystal') - (a.t === 'crystal'));
}

function build(state, type, now) {
  if (isLarge(type)) {
    const anchor = nearestAnchor(state.base, type, 5, 7);
    return anchor ? startBuildAt(state, type, anchor.x, anchor.y, now) : state;
  }
  const spot = cells(state.base).find((c) => findAnchor(state.base, type, c.x, c.y));
  return spot ? startBuild(state, type, spot.x, spot.y, now) : state;
}

/** Ein oder zwei Gebäude versetzen, damit das große irgendwo Platz findet. */
function makeRoom(state, type, depth = 2) {
  if (nearestAnchor(state.base, type, 5, 7)) return state;
  if (!depth) return null;
  const { w, h } = BUILDINGS[type];
  for (let y = 0; y + h <= state.base.h; y++) {
    for (let x = 0; x + w <= state.base.w; x++) {
      const overlaps = (b, at) => {
        const size = BUILDINGS[b.type];
        return at.x < x + w && at.x + size.w > x && at.y < y + h && at.y + size.h > y;
      };
      const inside = state.base.buildings.filter((b) => overlaps(b, b));
      if (inside.length > depth) continue;
      let current = state;
      const moved = inside.every((b) => {
        for (const c of cells(current.base)) {
          if (overlaps(b, c) || moveBlocker(current, b.id, c.x, c.y)) continue;
          current = moveBuilding(current, b.id, c.x, c.y);
          return true;
        }
        return false;
      });
      if (moved && nearestAnchor(current.base, type, 5, 7)) return current;
    }
  }
  return null;
}

/** Alles, was gerade baubar oder ausbaubar wäre, wenn die Legierung reichte. */
function options(state) {
  const list = [];
  for (const type of BUILDABLE) {
    const blocker = buildBlocker(state, type, 0, 0);
    // "space" bei kleinen Gebäuden hängt von der Kachel ab, das prüft build() selbst.
    const possible = blocker === null || blocker === 'cost' || (blocker === 'space' && !isLarge(type));
    if (possible) list.push({ type, lvl: 0, cost: buildCost(type, 0) });
  }
  for (const b of state.base.buildings) {
    const blocker = upgradeBlocker(state, b);
    if (blocker === null || blocker === 'cost') list.push({ id: b.id, type: b.type, lvl: b.lvl, cost: buildCost(b.type, b.lvl) });
  }
  return list;
}

function choose(state, bot, rng) {
  const all = options(state);
  if (bot.random) {
    const affordable = all.filter((o) => o.cost <= state.res.alloy);
    return affordable.length ? affordable[rng.int(affordable.length)] : null;
  }
  const rank = (o) => ORDER.indexOf(o.type);
  const fresh = all
    .filter((o) => o.id === undefined && (isLarge(o.type) || cells(state.base).some((c) => findAnchor(state.base, o.type, c.x, c.y))))
    .sort((a, b) => rank(a) - rank(b));
  if (fresh.length) return fresh[0];
  // Sonst die niedrigste Stufe zuerst, bei Gleichstand der Kern zuletzt.
  return all.sort((a, b) => a.lvl - b.lvl || (a.type === 'core') - (b.type === 'core') || rank(a) - rank(b))[0];
}

/** Ein Besuch: einsammeln und alle freien Trupps belegen, solange es reicht. */
function act(state, bot, rng, now) {
  let next = collect(state);
  let started = 0;
  while (!crewBusy(next)) {
    // Kein Platz für das Depot: umräumen.
    if (buildBlocker(next, 'depot', 0, 0) === 'space') next = makeRoom(next, 'depot') ?? next;
    const option = choose(next, bot, rng);
    if (!option || option.cost > next.res.alloy) break;
    if (bot.reserve && option.lvl > 0 && next.res.alloy - option.cost < bot.reserve * capacity(next.base)) break;
    const before = next;
    next = option.id === undefined ? build(next, option.type, now) : startUpgrade(next, option.id, now);
    if (next === before) break;
    started++;
  }
  if (bot.random && rng.int(20) === 0) {
    const b = next.base.buildings[rng.int(next.base.buildings.length)];
    next = moveBuilding(next, b.id, rng.int(next.base.w), rng.int(next.base.h));
  }
  return { state: next, started };
}

function check(state) {
  for (const group of [state.res, state.pending]) {
    for (const [id, value] of Object.entries(group)) {
      if (!Number.isFinite(value) || value < 0) return `${id} ist ${value}`;
    }
  }
  return null;
}

const maxed = (state) => state.base.buildings.every((b) => b.lvl >= MAX_LEVEL);

export function play(name, seed, days) {
  const bot = BOTS[name];
  const rng = createRng(seed);
  let state = createState(seed, 0);
  const result = { name, seed, rows: [], errors: [], gap: 0, visits: 0, short: 0, full: 0, crewDay: {}, busy: 0, slots: 0 };
  let lastBuild = 0;

  for (let day = 0; day < days; day++) {
    const visits = day === 0 ? [[0, 20], ...bot.visits] : bot.visits;
    for (const [start, length] of visits) {
      for (let minute = start; minute < start + length; minute++) {
        const now = day * DAY + minute * MINUTE;
        // Die Abwesenheit ist ein einziges großes tick, so wird auch der Offline-Weg geprüft.
        state = tick(state, now);
        if (minute === start) {
          result.visits++;
          const statuses = [...buildingStatuses(state).values()];
          if (statuses.some((s) => s === 'energy' || s === 'water' || s === 'crystal')) result.short++;
          if (isFull(state, 'alloy')) result.full++;
        }
        result.busy += crewJobs(state).length;
        result.slots += crewSlots(state);
        const acted = act(state, bot, rng, now);
        state = acted.state;
        if (acted.started) {
          result.gap = Math.max(result.gap, now - lastBuild);
          lastBuild = now;
        }
        const slots = crewSlots(state);
        if (slots > 1) result.crewDay[slots] ??= (now / DAY + 1).toFixed(1);
        const error = check(state);
        if (error && !result.errors.length) result.errors.push(`Tag ${day + 1}: ${error}`);
      }
    }
    state = tick(state, (day + 1) * DAY - MINUTE);
    if ([1, 2, 3, 5, 7, 10, 14, 21, 28].includes(day + 1)) {
      const levels = state.base.buildings.map((b) => b.lvl);
      const average = levels.reduce((a, b) => a + b, 0) / levels.length;
      result.rows.push(`T${day + 1}: Kern ${levels[0]}, ${levels.length} Geb., ø ${average.toFixed(1)}`);
    }
  }
  if (!maxed(state)) result.gap = Math.max(result.gap, days * DAY - lastBuild);
  if (result.gap >= DAY) result.errors.push(`${(result.gap / 3600000).toFixed(1)} h lang nichts gebaut`);
  result.never = BUILDABLE.filter((type) => !state.base.buildings.some((b) => b.type === type));
  result.state = state;
  return result;
}
