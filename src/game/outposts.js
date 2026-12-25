import {
  COMMAND_MAX,
  OUTPOST_CORE,
  OUTPOST_COST,
  OUTPOST_GAP,
  OUTPOST_MIN_GROUND,
  OUTPOST_SECONDS,
  OUTPOST_SIZE,
  OUTPOST_USE,
  LOW,
} from './balance.js';
import { BUILDINGS, jobSeconds } from './buildings.js';
import { lodesOf } from './lodes.js';
import { strengthShare } from './condition.js';
import { crewBusy, freeCrew, startQueued } from './crews.js';
import { rulesOf } from './factions.js';
import { guardOf, gunOf, strengthOf } from './guns.js';
import { outpostsOf } from './places.js';
import { teamMs } from './people.js';
import { canPay, charge } from './resources.js';
import { isNeutralSector, MAX_PLOT, ownHomeIndex, SECTOR, SEGMENT, TERRAIN_TYPES, wrapY } from './ring.js';
import { rectTiles, roadTiles, stationRect, worldTile } from './roads.js';
import { isKnown, worldFor } from './sight.js';
import { marchSeconds } from './stations.js';
import { cancelClearingAt } from './clearing.js';

// Außenposten: state.outposts = [{ id, x, y, w, h, tiles, buildings, paid }], x/y in Weltkacheln.
// Gegründet wird über einen Auftrag draußen (kind 'found'). Versorgung: state.supply[id], 25 bis 100.

const coreLvl = (state) => state.base.buildings.find((b) => b.type === 'core').lvl;

export const outpostLimit = (state) => OUTPOST_CORE.filter((level) => coreLvl(state) >= level).length;
export const outpostCore = () => OUTPOST_CORE[0];
/** Höchste Stufe des Leitstands und damit aller Gebäude draußen. */
export const commandLimit = (state) => COMMAND_MAX[outpostLimit(state)];

const foundings = (state) => state.works.filter((w) => w.kind === 'found');
export function outpostCost(state) {
  const cost = OUTPOST_COST[Math.min(OUTPOST_COST.length - 1, outpostsOf(state).length + foundings(state).length)];
  return Object.fromEntries(Object.entries(cost).map(([id, n]) => [id, Math.round(n * rulesOf(state).outpostCost)]));
}

export const outpostRect = ({ x, y }) => ({ x, y, w: OUTPOST_SIZE, h: OUTPOST_SIZE });

const overlaps = (world, a, b, gap) => {
  if (a.x >= b.x + b.w + gap || b.x >= a.x + a.w + gap) return false;
  let dy = wrapY(world, b.y - a.y);
  if (dy > world.h / 2) dy -= world.h;
  return dy < a.h + gap && -dy < b.h + gap;
};

/** Die linke obere Ecke zu einer angetippten Stelle (Mitte), im Ring und auf der Karte. */
export function outpostAnchor(world, point) {
  const half = OUTPOST_SIZE / 2;
  const x = Math.min(world.w - OUTPOST_SIZE, Math.max(0, Math.floor(point.x) - half));
  return { x, y: wrapY(world, Math.floor(point.y) - half) };
}

const terrainAt = (world, x, y) => TERRAIN_TYPES[world.terrain[wrapY(world, y) * world.w + x]];

/**
 * Warum hier (linke obere Ecke) kein Außenposten entstehen kann: 'core', 'limit', 'dark', 'sector',
 * 'site', 'lode', 'taken', 'ground', 'busy', 'cost' oder null.
 */
export function foundBlocker(state, x, y) {
  const world = worldFor(state.seed);
  const rect = outpostRect({ x, y });
  if (!outpostLimit(state)) return 'core';
  if (outpostsOf(state).length + foundings(state).length >= outpostLimit(state)) return 'limit';
  if (x < 0 || x + rect.w > world.w) return 'sector';
  const corners = [
    [x, y],
    [x + rect.w - 1, y],
    [x, y + rect.h - 1],
    [x + rect.w - 1, y + rect.h - 1],
  ];
  for (let dy = 0; dy < rect.h; dy++) {
    for (let dx = 0; dx < rect.w; dx++) if (!isKnown(state, world, x + dx, y + dy)) return 'dark';
  }
  const neutral = corners.every(([cx, cy]) => {
    const row = wrapY(world, cy) % SEGMENT.h;
    return isNeutralSector(Math.floor(cx / SECTOR.w), Math.floor(row / SECTOR.h));
  });
  if (!neutral) return 'sector';
  const own = ownHomeIndex(state.seed);
  const home = (h) => ({ x: h.x + MAX_PLOT.x, y: h.y + MAX_PLOT.y, w: MAX_PLOT.w, h: MAX_PLOT.h });
  if (
    world.sites.some((s) => s.kind !== 'spot' && overlaps(world, rect, { x: s.x, y: s.y, w: 2, h: 2 }, OUTPOST_GAP)) ||
    world.homes.some((h, i) => i !== own && overlaps(world, rect, home(h), OUTPOST_GAP))
  ) {
    return 'site';
  }
  if (lodesOf(world, state.seed).some((l) => overlaps(world, rect, stationRect(l), OUTPOST_GAP))) return 'lode';
  const built = [...outpostsOf(state), ...foundings(state)].map(outpostRect);
  if (built.some((other) => overlaps(world, rect, other, OUTPOST_GAP))) return 'taken';
  const inside = new Set(rectTiles(world, rect));
  const towers = [...state.roadTowers, ...state.works.filter((w) => w.kind === 'tower')].map((t) => worldTile(world, t));
  if ([...roadTiles(world, state.roads), ...towers].some((i) => inside.has(i))) return 'taken';
  let ground = 0;
  for (let dy = 0; dy < rect.h; dy++) {
    for (let dx = 0; dx < rect.w; dx++) if (terrainAt(world, x + dx, y + dy) === 'ground') ground++;
  }
  // In der Mitte steht der Leitstand.
  const middle = [3, 4].every((dx) => [3, 4].every((dy) => terrainAt(world, x + dx, y + dy) === 'ground'));
  if (ground < OUTPOST_MIN_GROUND || !middle) return 'ground';
  if (crewBusy(state)) return 'busy';
  if (!canPay(state.res, outpostCost(state))) return 'cost';
  return null;
}

export function startFounding(state, x, y, now) {
  if (foundBlocker(state, x, y)) return state;
  const paid = outpostCost(state);
  const march = marchSeconds(state, x + OUTPOST_SIZE / 2, y + OUTPOST_SIZE / 2);
  const work = {
    id: state.outerId,
    kind: 'found',
    x,
    y,
    start: now,
    march,
    buildEnd: now + march * 1000 + teamMs(state, OUTPOST_SECONDS),
    crew: freeCrew(state),
    paid,
  };
  return { ...state, outerId: state.outerId + 1, works: [...state.works, work], res: charge(state.res, paid) };
}

/** Die Gründung ist fertig: Der Posten steht mit Leitstand Stufe 1. Verändert draft. */
export function raiseOutpost(draft, work) {
  const world = worldFor(draft.seed);
  const tiles = [];
  for (let dy = 0; dy < OUTPOST_SIZE; dy++) {
    for (let dx = 0; dx < OUTPOST_SIZE; dx++) tiles.push({ t: terrainAt(world, work.x + dx, work.y + dy) });
  }
  const id = draft.base.nextId;
  const command = { id, type: 'command', x: 3, y: 3, lvl: 1, buildEnd: null, crew: null };
  draft.base = { ...draft.base, nextId: id + 1 };
  // Der Außenposten teilt die Nummern mit den Stationen, damit Straßen beide gleich ansprechen.
  const outpost = { id: work.id, ...outpostRect(work), tiles, buildings: [command], paid: work.paid };
  draft.outposts = [...draft.outposts, outpost];
  draft.supply = { ...draft.supply, [work.id]: 100 };
}

export function leaveOutpostRefund(state, outpost) {
  return Object.fromEntries(Object.entries(outpost.paid).map(([id, n]) => [id, Math.floor(n / 2)]));
}

/** Aufgeben: halbe Gründungskosten zurück, laufende Ausbauten dort kommen voll zurück. */
export function leaveOutpost(before, id, refundJob, now = before.lastTick) {
  // Was dort gerade geräumt wird, kommt zurück.
  const state = cancelClearingAt(before, id);
  const outpost = outpostsOf(state).find((o) => o.id === id);
  if (!outpost) return before;
  let res = charge(state.res, leaveOutpostRefund(state, outpost), -1);
  for (const building of outpost.buildings) {
    if (building.buildEnd !== null) res = charge(res, refundJob(state, building), -1);
  }
  const { [id]: gone, ...supply } = state.supply;
  const next = {
    ...state,
    res,
    supply,
    outposts: state.outposts.filter((o) => o !== outpost),
    works: state.works.filter((w) => !(w.kind === 'road' && w.station === id)),
  };
  for (const work of state.works) {
    if (work.kind === 'road' && work.station === id) next.res = charge(next.res, work.paid, -1);
  }
  startQueued(next, now);
  return next;
}

/** Was ein Gebäude der Verteidigung auf Stufe 1 je Stunde braucht. Die Wachen essen dort, woher sie kommen. */
export function postUse(state, type) {
  const guard = guardOf(state);
  if (type === guard.from) return guard.use;
  return OUTPOST_USE[type] ?? {};
}

/** Verbrauch je Stunde, z. B. { energy: 12, food: 10 }. */
export function outpostUse(state, outpost) {
  const use = { energy: 0, food: 0 };
  for (const b of outpost.buildings) {
    if (b.lvl < 1) continue;
    for (const [id, perHour] of Object.entries(postUse(state, b.type))) use[id] += perHour * LOW[b.lvl];
  }
  return use;
}

export const supplyOf = (state, outpost) => state.supply[outpost.id] ?? 100;

/** Schussweite der Türme in Kacheln. */
export const towerRange = (state) => gunOf(state).range;

/** Wie ein Gebäude kämpft: { kind, range } oder null. */
export function fighterOf(state, type) {
  if (type === 'turret' || type === 'plasma') return gunOf(state);
  return type === guardOf(state).from ? guardOf(state) : null;
}

/** Abwehr: Stärke von Türmen und Wachen mal Versorgung und Zustand. */
export function defense(state, outpost) {
  const supply = supplyOf(state, outpost);
  const strength = outpost.buildings
    .filter((b) => fighterOf(state, b.type) && b.lvl > 0)
    .reduce((sum, b) => sum + strengthOf(fighterOf(state, b.type).kind, b.lvl) * (BUILDINGS[b.type].power ?? 1) * strengthShare(state, `post:${b.id}`, supply), 0);
  return Math.round(strength / 100);
}

/**
 * Alles, wofür ein Trupp draußen ist: die Aufträge (works) und Bauten in Außenposten, gleich
 * aufgebaut: { key, id, kind, crew, start, march, buildEnd, x, y } (kind 'post' für Außenposten).
 */
export function outsideJobs(state) {
  const posts = outpostsOf(state).flatMap((outpost) =>
    outpost.buildings
      .filter((b) => b.buildEnd !== null)
      .map((b) => ({
        key: `post-${b.id}`,
        id: b.id,
        kind: 'post',
        crew: b.crew,
        march: b.march,
        start: b.buildEnd - jobSeconds(b) * 1000,
        buildEnd: b.buildEnd,
        x: outpost.x + b.x + BUILDINGS[b.type].w / 2,
        y: outpost.y + b.y + BUILDINGS[b.type].h / 2,
      })),
  );
  const cleared = (state.clearing ?? [])
    .filter((c) => c.place !== 0)
    .flatMap((c) => {
      const outpost = outpostsOf(state).find((o) => o.id === c.place);
      const at = c.tiles[0].i;
      return [{ key: `clear-${c.id}`, id: c.id, kind: 'clear', crew: c.crew, march: c.march, start: c.start, buildEnd: c.buildEnd, x: outpost.x + (at % outpost.w) + 0.5, y: outpost.y + Math.floor(at / outpost.w) + 0.5 }];
    });
  return [...(state.works ?? []).map((w) => ({ ...w, key: w.id })), ...posts, ...cleared];
}

/** Was im Umkreis eines Turms (6 Kacheln) um die Fläche liegt: { stations, road }. */
export function guarded(state, x, y) {
  const world = worldFor(state.seed);
  const rect = outpostRect({ x, y });
  const near = (other) => overlaps(world, rect, other, towerRange(state));
  return {
    stations: state.stations.filter((s) => near(stationRect(s))).length,
    road: roadTiles(world, state.roads).filter((i) => near({ x: i % world.w, y: Math.floor(i / world.w), w: 1, h: 1 })).length,
  };
}
