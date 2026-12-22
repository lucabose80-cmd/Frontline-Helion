import { BUILD_SECONDS, BUILDABLE, BUILDINGS, MAX_LEVEL } from './buildings.js';

// Bauregeln. Die Uhrzeit (now, in ms) kommt immer von außen.

export function buildingAt(base, x, y) {
  return base.buildings.find((b) => {
    const { w, h } = BUILDINGS[b.type];
    return x >= b.x && x < b.x + w && y >= b.y && y < b.y + h;
  });
}

/** Passt ein Gebäude mit der linken oberen Ecke auf (x, y)? */
export function fits(base, type, x, y) {
  const { w, h, terrain } = BUILDINGS[type];
  if (x < 0 || y < 0 || x + w > base.w || y + h > base.h) return false;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!terrain.includes(base.tiles[(y + dy) * base.w + x + dx].t)) return false;
      if (buildingAt(base, x + dx, y + dy)) return false;
    }
  }
  return true;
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

/** Das Gebäude, an dem der einzige Bautrupp gerade arbeitet. */
export function activeBuild(base) {
  return base.buildings.find((b) => b.buildEnd !== null);
}

export function coreLevel(base) {
  return base.buildings.find((b) => b.type === 'core').lvl;
}

/** Warum (x, y) nicht bebaut werden kann: 'type', 'space', 'busy' oder null. */
export function buildBlocker(base, type, x, y) {
  if (!BUILDABLE.includes(type)) return 'type';
  if (!findAnchor(base, type, x, y)) return 'space';
  if (activeBuild(base)) return 'busy';
  return null;
}

/** Warum nicht ausgebaut werden kann: 'building', 'max', 'core', 'busy' oder null. */
export function upgradeBlocker(base, building) {
  if (building.buildEnd !== null) return 'building';
  if (building.lvl >= MAX_LEVEL) return 'max';
  // Kein Gebäude überholt den Kommandokern.
  if (building.type !== 'core' && building.lvl >= coreLevel(base)) return 'core';
  if (activeBuild(base)) return 'busy';
  return null;
}

/** Bauzeit in Sekunden für den Schritt von Stufe lvl auf lvl + 1. */
export function buildSeconds(lvl) {
  return BUILD_SECONDS[lvl];
}

function withBuildings(state, buildings) {
  return { ...state, base: { ...state.base, buildings } };
}

export function startBuild(state, type, x, y, now) {
  if (buildBlocker(state.base, type, x, y)) return state;
  const anchor = findAnchor(state.base, type, x, y);
  const id = state.base.nextId;
  const building = { id, type, ...anchor, lvl: 0, buildEnd: now + buildSeconds(0) * 1000 };
  return { ...state, base: { ...state.base, nextId: id + 1, buildings: [...state.base.buildings, building] } };
}

export function startUpgrade(state, id, now) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || upgradeBlocker(state.base, target)) return state;
  const buildEnd = now + buildSeconds(target.lvl) * 1000;
  return withBuildings(
    state,
    state.base.buildings.map((b) => (b === target ? { ...b, buildEnd } : b)),
  );
}

/** Bricht den laufenden Auftrag ab. Ein Neubau verschwindet, ein Ausbau behält seine Stufe. */
export function cancelBuild(state, id) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (!target || target.buildEnd === null) return state;
  return withBuildings(
    state,
    target.lvl === 0
      ? state.base.buildings.filter((b) => b !== target)
      : state.base.buildings.map((b) => (b === target ? { ...b, buildEnd: null } : b)),
  );
}

/** Restzeit in Sekunden, nie mehr als die volle Bauzeit (die Anzeige läuft bis zu 1 s nach). */
export function secondsLeft(building, now) {
  return Math.min(buildSeconds(building.lvl), (building.buildEnd - now) / 1000);
}

/** Schließt alles ab, was bis now fertig ist, und merkt sich die Zeit. */
export function tick(state, now) {
  const done = (b) => b.buildEnd !== null && b.buildEnd <= now;
  const next = state.base.buildings.some(done)
    ? withBuildings(
        state,
        state.base.buildings.map((b) => (done(b) ? { ...b, lvl: b.lvl + 1, buildEnd: null } : b)),
      )
    : state;
  return { ...next, lastTick: now };
}

/** Test-Modus: lässt ms Millisekunden Bauzeit sofort verstreichen. */
export function skipTime(state, ms, now) {
  const buildings = state.base.buildings.map((b) =>
    b.buildEnd === null ? b : { ...b, buildEnd: b.buildEnd - ms },
  );
  return tick(withBuildings(state, buildings), now);
}
