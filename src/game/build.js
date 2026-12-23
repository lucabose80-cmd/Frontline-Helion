import { CORE_TITAN, COST, MIN_CORE, QUEUE_SLOTS } from './balance.js';
import { canPay, charge } from './resources.js';
import { BUILDABLE, BUILDINGS, buildSeconds, jobSeconds, MAX_LEVEL, upgradeEnd } from './buildings.js';
import { crewBusy, freeCrew, startQueued } from './crews.js';

// Bauregeln. Die Uhrzeit (now, in ms) kommt immer von außen.

export function buildingAt(base, x, y) {
  return base.buildings.find((b) => {
    const { w, h } = BUILDINGS[b.type];
    return x >= b.x && x < b.x + w && y >= b.y && y < b.y + h;
  });
}

/** Darf diese Kachel zu einem Gebäude des Typs gehören? ignoreId zählt als frei (Versetzen). */
export function cellFits(base, type, x, y, ignoreId) {
  if (x < 0 || y < 0 || x >= base.w || y >= base.h) return false;
  if (!BUILDINGS[type].terrain.includes(base.tiles[y * base.w + x].t)) return false;
  const taken = buildingAt(base, x, y);
  return !taken || taken.id === ignoreId;
}

/** Passt ein Gebäude mit der linken oberen Ecke auf (x, y)? */
export function fits(base, type, x, y, ignoreId) {
  const { w, h } = BUILDINGS[type];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) if (!cellFits(base, type, x + dx, y + dy, ignoreId)) return false;
  }
  return true;
}

/** Große Gebäude (über 4 Kacheln) werden mit Vorschau platziert. */
export function isLarge(type) {
  return BUILDINGS[type].w * BUILDINGS[type].h > 4;
}

/** Linke obere Ecke, bei der das Gebäude die angetippte Kachel bedeckt, sonst null. */
export function findAnchor(base, type, x, y) {
  const { w, h } = BUILDINGS[type];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (fits(base, type, x - dx, y - dy)) return { x: x - dx, y: y - dy };
    }
  }
  return null;
}

/** Die passende linke obere Ecke, deren Gebäudemitte der Kachel (x, y) am nächsten ist, sonst null. */
export function nearestAnchor(base, type, x, y, ignoreId) {
  const { w, h } = BUILDINGS[type];
  let best = null;
  let bestDistance = Infinity;
  for (let ay = 0; ay + h <= base.h; ay++) {
    for (let ax = 0; ax + w <= base.w; ax++) {
      const dx = ax + (w - 1) / 2 - x;
      const dy = ay + (h - 1) / 2 - y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance && fits(base, type, ax, ay, ignoreId)) {
        best = { x: ax, y: ay };
        bestDistance = distance;
      }
    }
  }
  return best;
}

export function coreLevel(base) {
  return base.buildings.find((b) => b.type === 'core').lvl;
}

/** Wie viele Gebäude dieses Typs erlaubt sind. */
export function countLimit(type, base) {
  if (BUILDINGS[type].unique) return 1;
  if (type === 'depot' || type === 'pump') return coreLevel(base) < 6 ? 1 : 2;
  if (type === 'fabricator' || type === 'coil') return 1;
  return BUILDINGS[type].max * (1 + Math.floor(coreLevel(base) / 3));
}

/** Wie viele Gebäude dieses Typs stehen. Verschmolzene zählen mit ihren Teilen. */
export function countOf(base, type) {
  return base.buildings.reduce((n, b) => n + (b.type === type ? 1 : (BUILDINGS[b.type].of?.[type] ?? 0)), 0);
}

/** Kernstufe, ab der ein Typ gebaut werden kann. */
export function unlockLevel(type) {
  return MIN_CORE[type] ?? 1;
}

/** Legierung für den Schritt von Stufe lvl auf lvl + 1. */
export function buildCost(type, lvl) {
  const { cost, of } = BUILDINGS[type];
  const base = of ? Object.entries(of).reduce((sum, [part, n]) => sum + n * BUILDINGS[part].cost, 0) : cost;
  return base * COST[lvl];
}

/** Kosten des nächsten Ausbaus je Rohstoff, z. B. { alloy, titan }. Immer hierüber abfragen. */
export function upgradeCost(state, building) {
  const cost = { alloy: buildCost(building.type, building.lvl) };
  // Übernommene Ausbauten aus der Zeit vor dem Titan haben keins bezahlt.
  const titan = building.type === 'core' && !building.noTitan ? CORE_TITAN[building.lvl] : 0;
  return titan ? { ...cost, titan } : cost;
}

/** Warum (x, y) nicht bebaut werden kann: 'type', 'locked', 'limit', 'space', 'busy', 'cost' oder null. */
export function buildBlocker(state, type, x, y) {
  if (!BUILDABLE.includes(type)) return 'type';
  if (coreLevel(state.base) < unlockLevel(type)) return 'locked';
  if (countOf(state.base, type) >= countLimit(type, state.base)) return 'limit';
  // Große Gebäude dürfen irgendwo stehen, der Platz wird in der Vorschau gewählt.
  const room = isLarge(type) ? nearestAnchor(state.base, type, x, y) : findAnchor(state.base, type, x, y);
  if (!room) return 'space';
  if (crewBusy(state)) return 'busy';
  if (state.res.alloy < buildCost(type, 0)) return 'cost';
  return null;
}

/** Warum nicht ausgebaut werden kann: 'building', 'queued', 'max', 'core', 'busy', 'cost' oder null. */
export function upgradeBlocker(state, building) {
  if (building.buildEnd !== null) return 'building';
  if (state.queue.includes(building.id)) return 'queued';
  if (building.lvl >= MAX_LEVEL) return 'max';
  // Kein Gebäude überholt den Kommandokern.
  if (building.type !== 'core' && building.lvl >= coreLevel(state.base)) return 'core';
  if (crewBusy(state)) return 'busy';
  if (!canPay(state.res, upgradeCost(state, building))) return 'cost';
  return null;
}

/** Plätze in der Warteschlange. 0 ohne fertigen Fabrikator; im Ausbau zählt seine alte Stufe. */
export function queueSlots(base) {
  return Math.max(0, ...base.buildings.filter((b) => b.type === 'fabricator').map((b) => QUEUE_SLOTS[b.lvl]));
}

/**
 * Warum nicht eingereiht werden kann: 'building', 'queued', 'max', 'core' (wie beim Ausbau),
 * 'none' (kein Fabrikator), 'free' (ein Trupp ist frei), 'full', 'cost' oder null.
 */
export function queueBlocker(state, building) {
  const upgrade = upgradeBlocker(state, building);
  if (['building', 'queued', 'max', 'core'].includes(upgrade)) return upgrade;
  const slots = queueSlots(state.base);
  if (!slots) return 'none';
  if (!crewBusy(state)) return 'free';
  if (state.queue.length >= slots) return 'full';
  if (!canPay(state.res, upgradeCost(state, building))) return 'cost';
  return null;
}

/** Ausbau in die Warteschlange: wird sofort bezahlt. */
export function enqueue(state, id) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || queueBlocker(state, target)) return state;
  return { ...pay(state, upgradeCost(state, target)), queue: [...state.queue, id] };
}

/** Aus der Warteschlange nehmen, die Kosten kommen zurück. */
export function dequeue(state, id) {
  if (!state.queue.includes(id)) return state;
  const target = state.base.buildings.find((b) => b.id === id);
  return { ...pay(state, upgradeCost(state, target), -1), queue: state.queue.filter((other) => other !== id) };
}

export { buildSeconds };

function withBuildings(state, buildings) {
  return { ...state, base: { ...state.base, buildings } };
}

function pay(state, cost, sign = 1) {
  return { ...state, res: charge(state.res, cost, sign) };
}

export function startBuild(state, type, x, y, now) {
  const anchor = findAnchor(state.base, type, x, y);
  if (!anchor || buildBlocker(state, type, x, y)) return state;
  return placeBuilding(state, type, anchor, now);
}

/** Wie startBuild, aber mit fester linker oberer Ecke (Platzieren großer Gebäude). */
export function startBuildAt(state, type, x, y, now) {
  if (!fits(state.base, type, x, y) || buildBlocker(state, type, x, y)) return state;
  return placeBuilding(state, type, { x, y }, now);
}

function placeBuilding(state, type, anchor, now) {
  const id = state.base.nextId;
  const building = {
    id,
    type,
    x: anchor.x,
    y: anchor.y,
    lvl: 0,
    buildEnd: now + buildSeconds(0) * 1000,
    crew: freeCrew(state),
  };
  const paid = pay(state, { alloy: buildCost(type, 0) });
  return { ...paid, base: { ...state.base, nextId: id + 1, buildings: [...state.base.buildings, building] } };
}

export function startUpgrade(state, id, now) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || upgradeBlocker(state, target)) return state;
  const buildEnd = upgradeEnd(state, target, now);
  const crew = freeCrew(state);
  return withBuildings(
    pay(state, upgradeCost(state, target)),
    state.base.buildings.map((b) => (b === target ? { ...b, buildEnd, crew } : b)),
  );
}

/** base ohne das verschmolzene Gebäude, dafür wieder mit seinen Teilen an ihrem Platz. */
export function restoreParts(base, building) {
  const parts = building.parts.map(({ type, dx, dy }, i) => ({
    id: base.nextId + i,
    type,
    x: building.x + dx,
    y: building.y + dy,
    lvl: building.lvl,
    buildEnd: null,
    crew: null,
  }));
  const others = base.buildings.filter((b) => b !== building);
  return { ...base, nextId: base.nextId + parts.length, buildings: [...others, ...parts] };
}

/**
 * Bricht den Auftrag ab und gibt die Kosten voll zurück. Ein Neubau verschwindet,
 * ein Ausbau behält seine Stufe, beim Verschmelzen stehen wieder die Teile da. Der nächste Eintrag der Warteschlange rückt bei now nach.
 */
export function cancelBuild(state, id, now = state.lastTick) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || target.buildEnd === null) return state;
  // Verschmelzen ist kostenlos, also gibt es auch nichts zurück.
  if (target.merging) {
    const apart = { ...state, base: restoreParts(state.base, target) };
    startQueued(apart, now);
    return apart;
  }
  const refunded = pay(state, upgradeCost(state, target), -1);
  const next = withBuildings(
    refunded,
    target.lvl === 0
      ? state.base.buildings.filter((b) => b !== target)
      : state.base.buildings.map((b) => (b === target ? { ...b, buildEnd: null, crew: null } : b)),
  );
  startQueued(next, now);
  return next;
}

/** Restzeit in Sekunden, nie mehr als die volle Bauzeit (die Anzeige läuft bis zu 1 s nach). */
export function secondsLeft(building, now) {
  return Math.min(jobSeconds(building), (building.buildEnd - now) / 1000);
}

/** Warum nicht versetzt werden kann: 'unique', 'building', 'space' oder null. */
export function moveBlocker(state, id, x, y) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || BUILDINGS[target.type].unique) return 'unique';
  if (target.buildEnd !== null) return 'building';
  if (!fits(state.base, target.type, x, y, id)) return 'space';
  return null;
}

/** Versetzen: kostenlos, sofort, ohne Bautrupp. Ändert nur x und y. */
export function moveBuilding(state, id, x, y) {
  if (moveBlocker(state, id, x, y)) return state;
  return withBuildings(
    state,
    state.base.buildings.map((b) => (b.id === id ? { ...b, x, y } : b)),
  );
}
