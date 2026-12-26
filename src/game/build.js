import { CORE_TITAN, COST, MIN_CORE, QUEUE_SLOTS } from './balance.js';
import { canPay, charge } from './resources.js';
import { BUILDABLE, BUILDINGS, OUTPOST_BUILDABLE, buildSeconds, jobSeconds, MAX_LEVEL, upgradeEnd } from './buildings.js';
import { carryWear } from './condition.js';
import { crewBusy, freeCrew, lacksDrones, startQueued } from './crews.js';
import { economyOf, rulesOf } from './factions.js';
import { guardOf } from './guns.js';
import { commandLimit, outpostRect } from './outposts.js';
import { findBuilding, HOME, placeById, placeOf, withBuildings } from './places.js';
import { marchSeconds } from './stations.js';
import { teamMs } from './people.js';

// Bauregeln. Die Uhrzeit (now, in ms) kommt immer von außen.

export function buildingAt(base, x, y) {
  return base.buildings.find((b) => {
    const { w, h } = BUILDINGS[b.type];
    return x >= b.x && x < b.x + w && y >= b.y && y < b.y + h;
  });
}

/** Dürfen bei dieser Fraktion Türme auf Fels stehen? */
export const perches = (state) => rulesOf(state).terrain.kind === 'perch';

/** Geländearten, auf denen ein Gebäude stehen darf. perch: Türme auch auf Fels (perches). */
export const terrainsOf = (type, perch) =>
  perch && (type === 'plasma' || type === 'turret') ? [...BUILDINGS[type].terrain, 'rock'] : BUILDINGS[type].terrain;

/** Darf diese Kachel zu einem Gebäude des Typs gehören? ignoreId zählt als frei (Versetzen). */
export function cellFits(base, type, x, y, ignoreId, perch) {
  if (x < 0 || y < 0 || x >= base.w || y >= base.h) return false;
  const tile = base.tiles[y * base.w + x];
  // Wo gerade geräumt wird, lässt sich nicht bauen.
  if (tile.work !== undefined || !terrainsOf(type, perch).includes(tile.t)) return false;
  const taken = buildingAt(base, x, y);
  return !taken || taken.id === ignoreId;
}

/** Bauregeln dieses Orts für fits: { perch (Türme auf Fels), touch (nur am Bestand), free (ohne touch) }. */
export function siteRules(state, placeId = HOME) {
  const { touch, touchFree } = economyOf(state);
  return { perch: perches(state), touch: touch && placeId === HOME, free: touchFree };
}

/** Berührt das Rechteck eines Gebäudes ein anderes, auch schräg? */
export function touchesBuilding(base, type, x, y, ignoreId) {
  const { w, h } = BUILDINGS[type];
  return base.buildings.some((b) => {
    const size = BUILDINGS[b.type];
    return b.id !== ignoreId && x <= b.x + size.w && b.x <= x + w && y <= b.y + size.h && b.y <= y + h;
  });
}

/** Passt ein Gebäude mit der linken oberen Ecke auf (x, y)? rules: siteRules, fehlt = keine Besonderheit. */
export function fits(base, type, x, y, ignoreId, rules = {}) {
  const { w, h } = BUILDINGS[type];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) if (!cellFits(base, type, x + dx, y + dy, ignoreId, rules.perch)) return false;
  }
  return !rules.touch || rules.free.includes(type) || touchesBuilding(base, type, x, y, ignoreId);
}

/** Große Gebäude (über 4 Kacheln) werden mit Vorschau platziert. */
export function isLarge(type) {
  return BUILDINGS[type].w * BUILDINGS[type].h > 4;
}

/** Linke obere Ecke, bei der das Gebäude die angetippte Kachel bedeckt, sonst null. */
export function findAnchor(base, type, x, y, rules) {
  const { w, h } = BUILDINGS[type];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (fits(base, type, x - dx, y - dy, undefined, rules)) return { x: x - dx, y: y - dy };
    }
  }
  return null;
}

/** Die passende linke obere Ecke, deren Gebäudemitte der Kachel (x, y) am nächsten ist, sonst null. */
export function nearestAnchor(base, type, x, y, ignoreId, rules) {
  const { w, h } = BUILDINGS[type];
  let best = null;
  let bestDistance = Infinity;
  for (let ay = 0; ay + h <= base.h; ay++) {
    for (let ax = 0; ax + w <= base.w; ax++) {
      const dx = ax + (w - 1) / 2 - x;
      const dy = ay + (h - 1) / 2 - y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance && fits(base, type, ax, ay, ignoreId, rules)) {
        best = { x: ax, y: ay };
        bestDistance = distance;
      }
    }
  }
  return best;
}

/** Stufe des Kommandokerns bzw. im Außenposten des Leitstands. */
export function coreLevel(base) {
  return base.buildings.find((b) => b.type === 'core' || b.type === 'command').lvl;
}

/** Was sich an diesem Ort setzen lässt. Eine Wachstube braucht nur, wessen Wachen dort wohnen. */
export const buildableIn = (placeId, state) =>
  (placeId === HOME ? [...economyOf(state).own, ...BUILDABLE] : OUTPOST_BUILDABLE).filter(
    (type) => (type !== 'guard' || guardOf(state).from === 'guard') && !economyOf(state).without.includes(type),
  );

/** Wie viele Gebäude dieses Typs erlaubt sind. state: für die Regeln der Fraktion. */
export function countLimit(type, base, state) {
  if (BUILDINGS[type].unique) return 1;
  // Geschütztürme: Jeder große zählt wie zwei kleine (früher zwei, ab Leitstand 3 drei, ab 5 vier), aufgerundet.
  if (type === 'turret') return Math.ceil(Math.ceil((2 + (coreLevel(base) >= 3) + (coreLevel(base) >= 5)) * rulesOf(state).towers) / BUILDINGS.turret.power);
  if (type === 'guard') return 1;
  if (type === 'depot' || type === 'pump') return coreLevel(base) < 6 ? 1 : 2;
  if (type === 'fabricator' || type === 'coil') return 1;
  const limit = BUILDINGS[type].max * (economyOf(state).limits[type] ?? 1) * (1 + Math.floor(coreLevel(base) / 3));
  // Ein großer Turm ersetzt mehrere kleine, aufgerundet.
  return type === 'plasma' ? Math.ceil(Math.ceil(limit * rulesOf(state).towers) / BUILDINGS.plasma.power) : limit;
}

/** Wie viele Gebäude dieses Typs stehen. Verschmolzene zählen mit ihren Teilen. */
export function countOf(base, type) {
  return base.buildings.reduce((n, b) => n + (b.type === type ? 1 : (BUILDINGS[b.type].of?.[type] ?? 0)), 0);
}

/** Kernstufe, ab der ein Typ gebaut werden kann. In Außenposten geht alles sofort. */
export function unlockLevel(type, placeId = HOME) {
  return placeId === HOME ? (MIN_CORE[type] ?? 1) : 1;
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

/**
 * Warum (x, y) nicht bebaut werden kann: 'type', 'locked', 'limit', 'space', 'reach' (kein Anschluss),
 * 'busy', 'drones', 'cost' oder null.
 */
export function buildBlocker(state, type, x, y, placeId = HOME) {
  const place = placeById(state, placeId);
  if (!place || !buildableIn(placeId, state).includes(type)) return 'type';
  if (coreLevel(place) < unlockLevel(type, placeId)) return 'locked';
  if (countOf(place, type) >= countLimit(type, place, state)) return 'limit';
  // Große Gebäude dürfen irgendwo stehen, der Platz wird in der Vorschau gewählt.
  const rules = siteRules(state, placeId);
  const find = (site) => (isLarge(type) ? nearestAnchor(place, type, x, y, undefined, site) : findAnchor(place, type, x, y, site));
  if (!find(rules)) return rules.touch && find({ ...rules, touch: false }) ? 'reach' : 'space';
  // Im Schwarm braucht ein Neubau keinen Trupp, nur Drohnen.
  if (economyOf(state).staff === 'drones') {
    if (lacksDrones(state)) return 'drones';
  } else if (crewBusy(state)) return 'busy';
  if (state.res.alloy < buildCost(type, 0)) return 'cost';
  return null;
}

const isOutside = (state, building) => (placeOf(state, building.id) ?? HOME) !== HOME;

/** Höchste Stufe, die dieses Gebäude überhaupt erreichen kann. */
export function maxLevel(state, building) {
  if (isOutside(state, building)) return commandLimit(state);
  return (building.type === 'core' && economyOf(state).coreMax) || MAX_LEVEL;
}

/** Anmarsch zu einem Außenposten in Sekunden, zu Hause 0. */
export function marchTo(state, placeId) {
  if (placeId === HOME) return 0;
  const { x, y, w, h } = outpostRect(placeById(state, placeId));
  return marchSeconds(state, x + w / 2, y + h / 2);
}

/** Warum nicht ausgebaut werden kann: 'building', 'queued', 'max', 'core', 'busy', 'cost' oder null. */
export function upgradeBlocker(state, building) {
  if (building.buildEnd !== null) return 'building';
  if (state.queue.includes(building.id)) return 'queued';
  if (building.lvl >= maxLevel(state, building)) return 'max';
  // Kein Gebäude überholt den Kommandokern bzw. den Leitstand.
  const leader = building.type === 'core' || building.type === 'command';
  if (!leader && building.lvl >= coreLevel(placeById(state, placeOf(state, building.id) ?? HOME))) return 'core';
  if (lacksDrones(state)) return 'drones';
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
  // Die Warteschlange gilt nur zu Hause.
  const slots = isOutside(state, building) ? 0 : queueSlots(state.base);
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

function pay(state, cost, sign = 1) {
  return { ...state, res: charge(state.res, cost, sign) };
}

export function startBuild(state, type, x, y, now, placeId = HOME) {
  const place = placeById(state, placeId);
  const anchor = place && findAnchor(place, type, x, y, siteRules(state, placeId));
  if (!anchor || buildBlocker(state, type, x, y, placeId)) return state;
  return placeBuilding(state, type, anchor, now, placeId);
}

/** Wie startBuild, aber mit fester linker oberer Ecke (Platzieren großer Gebäude). */
export function startBuildAt(state, type, x, y, now, placeId = HOME) {
  const place = placeById(state, placeId);
  if (!place || !fits(place, type, x, y, undefined, siteRules(state, placeId)) || buildBlocker(state, type, x, y, placeId)) return state;
  return placeBuilding(state, type, { x, y }, now, placeId);
}

/** Felder eines neuen Auftrags: draußen kommt der Anmarsch dazu. */
function order(state, placeId, now, workMs, drones = false) {
  const march = marchTo(state, placeId);
  const buildMs = march * 1000 + workMs;
  // Neubauten im Schwarm laufen ohne Trupp, so viele nebeneinander, wie Drohnen da sind.
  return { buildEnd: now + buildMs, buildMs, crew: drones ? null : freeCrew(state), ...(march ? { march } : {}) };
}

function placeBuilding(state, type, anchor, now, placeId) {
  const id = state.base.nextId;
  const building = { id, type, x: anchor.x, y: anchor.y, lvl: 0, ...order(state, placeId, now, teamMs(state, buildSeconds(0)), economyOf(state).staff === 'drones') };
  const paid = pay(state, { alloy: buildCost(type, 0) });
  const counted = { ...paid, base: { ...paid.base, nextId: id + 1 } };
  return withBuildings(counted, placeId, [...placeById(counted, placeId).buildings, building]);
}

export function startUpgrade(state, id, now) {
  const target = findBuilding(state, id);
  if (!target || upgradeBlocker(state, target)) return state;
  const placeId = placeOf(state, id);
  const job = order(state, placeId, now, upgradeEnd(state, target, now) - now);
  return withBuildings(
    pay(state, upgradeCost(state, target)),
    placeId,
    placeById(state, placeId).buildings.map((b) => (b === target ? { ...b, ...job } : b)),
  );
}

/** Die ids, die restoreParts den Teilen gibt. */
export const partIds = (base, building) => building.parts.map((_, i) => base.nextId + i);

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
  const target = findBuilding(state, id);
  if (!target || target.buildEnd === null) return state;
  // Verschmelzen ist kostenlos, also gibt es auch nichts zurück.
  if (target.merging) {
    const apart = { ...state, wear: carryWear(state, [id], partIds(state.base, target)), base: restoreParts(state.base, target) };
    startQueued(apart, now);
    return apart;
  }
  const placeId = placeOf(state, id);
  const { buildings } = placeById(state, placeId);
  const idle = ({ march, buildMs, ...b }) => ({ ...b, buildEnd: null, crew: null });
  const next = withBuildings(
    pay(state, upgradeCost(state, target), -1),
    placeId,
    target.lvl === 0 ? buildings.filter((b) => b !== target) : buildings.map((b) => (b === target ? idle(b) : b)),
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
  const target = findBuilding(state, id);
  if (!target || BUILDINGS[target.type].unique) return 'unique';
  if (target.buildEnd !== null) return 'building';
  const placeId = placeOf(state, id);
  const rules = siteRules(state, placeId);
  const place = placeById(state, placeId);
  if (!fits(place, target.type, x, y, id, rules)) return rules.touch && fits(place, target.type, x, y, id, { ...rules, touch: false }) ? 'reach' : 'space';
  return null;
}

/** Versetzen: kostenlos, sofort, ohne Bautrupp. Ändert nur x und y. */
export function moveBuilding(state, id, x, y) {
  if (moveBlocker(state, id, x, y)) return state;
  const placeId = placeOf(state, id);
  return withBuildings(
    state,
    placeId,
    placeById(state, placeId).buildings.map((b) => (b.id === id ? { ...b, x, y } : b)),
  );
}

/** Freie Bodenkacheln am Bestand, an denen im Schwarm angebaut werden kann: [{ x, y }]. */
export function reachCells(base) {
  return base.tiles.flatMap((tile, i) => {
    const [x, y] = [i % base.w, Math.floor(i / base.w)];
    // Der Wasserrecycler steht hier nur für "eine Kachel groß".
    return tile.t === 'ground' && tile.work === undefined && !buildingAt(base, x, y) && touchesBuilding(base, 'recycler', x, y) ? [{ x, y }] : [];
  });
}
