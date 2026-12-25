import { CLEAR_COST, CLEAR_SECONDS, HIDE_TILES, HIDE_TILES_CORE, RESERVE_PUMPS, RESERVE_ROCK } from './balance.js';
import { BUILDINGS } from './buildings.js';
import { crewBusy, freeCrew, startQueued } from './crews.js';
import { rulesOf } from './factions.js';
import { teamMs } from './people.js';
import { HOME, placeById, placeOf } from './places.js';
import { canPay, charge } from './resources.js';
import { marchTo } from './build.js';
import { capacity } from './economy.js';

// Felsen räumen und Wasser zuschütten, in der Hauptbasis und in Außenposten. Die Karte draußen bleibt.
// Eine geräumte Kachel merkt sich in was, was sie war, und lässt sich zurückverwandeln. Solange an ihr
// gearbeitet wird, trägt sie work (Nummer des Auftrags).
// state.clearing = [{ id, place, restore, together, tiles: [{ i, cost, ms }], start, march, buildEnd,
// buildMs, crew }]. together: alle Kacheln zugleich, sonst eine nach der anderen.

const CLEARABLE = ['rock', 'water'];

const coreOf = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;
const terrainRules = (state) => rulesOf(state).terrain;

/** Kosten einer Kachel. type: 'rock' oder 'water'. */
export function tileCost(state, type) {
  const rules = terrainRules(state);
  const alloy = Math.round(CLEAR_COST[type] * coreOf(state) * rules.price);
  return rules.energy ? { alloy, energy: rules.energy } : { alloy };
}

const sum = (costs) => {
  const out = {};
  for (const cost of costs) for (const [id, n] of Object.entries(cost)) out[id] = (out[id] ?? 0) + n;
  return out;
};

const isRock = (tile) => tile.t === 'rock' || tile.t === 'crystal';

/** Wasserkacheln, neben die eine Schmelze (2 × 2 auf Boden) passt. Gezählt wird nur das Gelände. */
export function pumpSpots(place, types) {
  const { w, h } = place;
  const ground = (x, y) => x >= 0 && y >= 0 && x < w && y < h && types[y * w + x] === 'ground';
  const block = (x, y) => ground(x, y) && ground(x + 1, y) && ground(x, y + 1) && ground(x + 1, y + 1);
  return types.filter((type, i) => {
    if (type !== 'water') return false;
    const [x, y] = [i % w, Math.floor(i / w)];
    return [[x - 2, y - 1], [x - 2, y], [x + 1, y - 1], [x + 1, y], [x - 1, y - 2], [x, y - 2], [x - 1, y + 1], [x, y + 1]].some(([a, b]) => block(a, b));
  }).length;
}

/** Was übrig bleibt, wenn alle laufenden Aufträge und dazu extra geräumt sind: { rock, pumps }. */
export function remaining(place, extra = []) {
  const gone = new Set(extra);
  place.tiles.forEach((tile, i) => tile.work !== undefined && tile.was === undefined && gone.add(i));
  const types = place.tiles.map((tile, i) => (gone.has(i) ? 'ground' : tile.t));
  return { rock: place.tiles.filter((tile, i) => !gone.has(i) && isRock(tile)).length, pumps: pumpSpots(place, types) };
}

/** Bleibt genug für Bohrer und Pumpen? Nur zu Hause: In Außenposten gibt es beides nicht. */
function keepsReserve(place, placeId, tiles) {
  if (placeId !== HOME) return true;
  const before = remaining(place);
  const after = remaining(place, tiles);
  return (after.rock >= RESERVE_ROCK || after.rock >= before.rock) && (after.pumps >= RESERVE_PUMPS || after.pumps >= before.pumps);
}

const built = (place, x, y) =>
  place.buildings.some((b) => x >= b.x && x < b.x + BUILDINGS[b.type].w && y >= b.y && y < b.y + BUILDINGS[b.type].h);

/** Liegt hier etwas, das man räumen kann? */
const open = (place, i) =>
  CLEARABLE.includes(place.tiles[i].t) && place.tiles[i].work === undefined && !built(place, i % place.w, Math.floor(i / place.w));

/** Kacheln, die ein Tipp auf i räumt, samt Reserve: je Fraktion eine, ein Feld von 2 × 2 oder eine Kolonne. */
function reach(state, place, placeId, i) {
  const { kind } = terrainRules(state);
  const { w, h } = place;
  const add = (list, j) => (open(place, j) && !list.includes(j) && keepsReserve(place, placeId, [...list, j]) ? [...list, j] : list);
  const first = add([], i);
  if (!first.length) return first;
  const [x, y] = [i % w, Math.floor(i / w)];
  if (kind === 'slice') {
    const fields = [[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]]
      .map(([a, b]) => [Math.min(w - 2, Math.max(0, a)), Math.min(h - 2, Math.max(0, b))])
      .map(([a, b]) => [b * w + a, b * w + a + 1, (b + 1) * w + a, (b + 1) * w + a + 1].reduce(add, first));
    return fields.reduce((best, field) => (field.length > best.length ? field : best));
  }
  if (kind === 'harvest') {
    let list = first;
    for (let n = 0; n < list.length; n++) {
      const [cx, cy] = [list[n] % w, Math.floor(list[n] / w)];
      for (const [nx, ny] of [[cx + 1, cy], [cx, cy + 1], [cx - 1, cy], [cx, cy - 1]]) {
        if (list.length < terrainRules(state).column && nx >= 0 && ny >= 0 && nx < w && ny < h) list = add(list, ny * w + nx);
      }
    }
    return list;
  }
  return first;
}

/** Läuft schon eine Kolonne Drohnen? Es gibt nur eine. */
const column = (state) => state.clearing.some((job) => job.crew === null);

/**
 * Was ein Tipp auf (x, y) am Gelände täte, sonst null: { restore, type, tiles: [i], cost, seconds,
 * blocker }. blocker: 'reserve', 'running', 'busy', 'cost' oder null.
 */
export function clearPlan(state, x, y, placeId = HOME) {
  const place = placeById(state, placeId);
  const i = y * place?.w + x;
  const tile = place?.tiles[i];
  if (!tile || tile.work !== undefined || built(place, x, y)) return null;
  const restore = tile.t === 'ground' && tile.was !== undefined;
  if (!restore && !CLEARABLE.includes(tile.t)) return null;
  const rules = terrainRules(state);
  const list = restore ? [i] : reach(state, place, placeId, i);
  const type = restore ? tile.was : tile.t;
  const parts = (list.length ? list : [i]).map((j) => {
    const kind = restore ? tile.was : place.tiles[j].t;
    return { i: j, cost: tileCost(state, kind), ms: teamMs(state, CLEAR_SECONDS[kind]) };
  });
  const together = rules.kind === 'slice';
  const work = together ? Math.max(...parts.map((p) => p.ms)) : parts.reduce((all, p) => all + p.ms, 0);
  const cost = sum(parts.map((p) => p.cost));
  const drones = rules.kind === 'harvest';
  let blocker = null;
  if (!list.length) blocker = 'reserve';
  else if (drones && column(state)) blocker = 'running';
  else if (!drones && crewBusy(state)) blocker = 'busy';
  else if (!canPay(state.res, cost)) blocker = 'cost';
  return { restore, type, tiles: parts.map((p) => p.i), parts, together, cost, seconds: marchTo(state, placeId) + work / 1000, blocker };
}

/** Neue Kachelliste eines Orts, mit change(tile) auf den Kacheln indices. */
function withTiles(state, placeId, indices, change) {
  const set = new Set(indices);
  const apply = (place) => ({ ...place, tiles: place.tiles.map((tile, i) => (set.has(i) ? change(tile) : tile)) });
  if (placeId === HOME) return { ...state, base: apply(state.base) };
  return { ...state, outposts: state.outposts.map((o) => (o.id === placeId ? apply(o) : o)) };
}

export function startClear(state, x, y, now, placeId = HOME) {
  const plan = clearPlan(state, x, y, placeId);
  if (!plan || plan.blocker) return state;
  const march = marchTo(state, placeId);
  const ms = plan.together ? Math.max(...plan.parts.map((p) => p.ms)) : plan.parts[0].ms;
  const job = {
    id: state.outerId,
    place: placeId,
    restore: plan.restore,
    together: plan.together,
    tiles: plan.parts,
    start: now,
    march,
    buildEnd: now + march * 1000 + ms,
    buildMs: march * 1000 + ms,
    crew: terrainRules(state).kind === 'harvest' ? null : freeCrew(state),
  };
  const next = withTiles(state, placeId, plan.tiles, (tile) => ({ ...tile, work: job.id }));
  return { ...next, outerId: state.outerId + 1, clearing: [...state.clearing, job], res: charge(state.res, plan.cost) };
}

const release = ({ work, ...tile }) => tile;

/** Bricht ab: Was noch nicht fertig ist, kommt voll zurück. */
export function cancelClear(state, id, now = state.lastTick) {
  const job = state.clearing.find((j) => j.id === id);
  if (!job) return state;
  const next = withTiles(state, job.place, job.tiles.map((p) => p.i), release);
  next.clearing = state.clearing.filter((j) => j !== job);
  next.res = charge(state.res, sum(job.tiles.map((p) => p.cost)), -1);
  startQueued(next, now);
  return next;
}

/** Test-Modus und Aufgeben eines Außenpostens: alle Aufträge dort zurück. */
export const cancelClearingAt = (state, placeId) =>
  state.clearing.filter((j) => j.place === placeId).reduce((next, j) => cancelClear(next, j.id), state);

/**
 * Die nächste Kachel (oder alle zugleich) ist fertig. Verändert draft. Beim Ernten bringt jede Kachel
 * nur beim ersten Mal etwas.
 */
export function finishClear(draft, id) {
  const job = draft.clearing.find((j) => j.id === id);
  const done = job.together ? job.tiles : job.tiles.slice(0, 1);
  const rest = job.tiles.slice(done.length);
  const harvest = terrainRules(draft).kind === 'harvest' && !job.restore;
  const gain = {};
  const next = withTiles(draft, job.place, done.map((p) => p.i), (tile) => {
    const { work, was, t, dug, ...other } = tile;
    if (job.restore) return { ...other, t: was, ...(dug ? { dug } : {}) };
    if (harvest && !dug) {
      const [res, amount] = terrainRules(draft).yield[t];
      gain[res] = (gain[res] ?? 0) + amount * coreOf(draft);
    }
    return { ...other, t: 'ground', was: t, ...(dug || harvest ? { dug: true } : {}) };
  });
  draft.base = next.base;
  draft.outposts = next.outposts;
  for (const [res, amount] of Object.entries(gain)) {
    draft.res[res] = Math.max(draft.res[res], Math.min(capacity(draft.base), draft.res[res] + amount));
  }
  draft.clearing = rest.length
    ? draft.clearing.map((j) => (j === job ? { ...j, tiles: rest, start: j.buildEnd, march: 0, buildEnd: j.buildEnd + rest[0].ms, buildMs: rest[0].ms } : j))
    : draft.clearing.filter((j) => j !== job);
}

export const clearingAt = (state, placeId, i) => state.clearing.find((j) => j.place === placeId && j.tiles.some((p) => p.i === i));

// Versteck: Gebäude ganz auf geräumtem Grund trifft ein Durchbruch erst, wenn sonst nichts da ist.

/** So viele Kacheln eines Orts lassen sich verstecken. */
export const hideLimit = (state) => (coreOf(state) >= HIDE_TILES_CORE ? HIDE_TILES[1] : HIDE_TILES[0]);

/** Steht das Gebäude ganz auf geräumtem Grund? */
function onCleared(place, b) {
  const { w, h } = BUILDINGS[b.type];
  for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) if (place.tiles[y * place.w + x].was === undefined) return false;
  return true;
}

/** ids der versteckten Gebäude aller Orte. */
export function hiddenIds(state) {
  const out = new Set();
  if (terrainRules(state).kind !== 'hide') return out;
  for (const place of [state.base, ...state.outposts]) {
    let room = hideLimit(state);
    for (const b of place.buildings) {
      const size = BUILDINGS[b.type].w * BUILDINGS[b.type].h;
      if (b.hidden && size <= room && onCleared(place, b)) {
        room -= size;
        out.add(b.id);
      }
    }
  }
  return out;
}

/** Was das Sheet eines Gebäudes zum Versteck anbietet: null, 'on', 'off' oder 'full'. */
export function hideState(state, building) {
  const placeId = placeOf(state, building.id);
  if (terrainRules(state).kind !== 'hide' || placeId === null || !onCleared(placeById(state, placeId), building)) return null;
  if (hiddenIds(state).has(building.id)) return 'on';
  return hiddenIds(toggleHidden(state, building.id)).has(building.id) ? 'off' : 'full';
}

export function toggleHidden(state, id) {
  const flip = (b) => (b.id === id ? { ...b, hidden: !b.hidden } : b);
  return {
    ...state,
    base: { ...state.base, buildings: state.base.buildings.map(flip) },
    outposts: state.outposts.map((o) => ({ ...o, buildings: o.buildings.map(flip) })),
  };
}
