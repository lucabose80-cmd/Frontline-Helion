import { CHARGE_CAP } from './balance.js';
import { buildingAt, coreLevel, partIds, restoreParts, unlockLevel } from './build.js';
import { BUILDINGS, mergeSeconds, RECIPES } from './buildings.js';
import { carryWear } from './condition.js';
import { crewBusy, freeCrew, lacksDrones } from './crews.js';
import { coilOf } from './economy.js';
import { teamMs } from './people.js';

// Gebäude verschmelzen: Füllen die verlangten Teile ein Rechteck der Zielgröße genau aus, kann man sie
// zu einem Gebäude machen. Kostenlos, ein Bautrupp braucht dafür etwas Zeit. Trennen geht sofort.

/** Die Gebäude, die das Rechteck des Rezepts mit linker oberer Ecke (x, y) genau ausfüllen, sonst null. */
function partsAt(base, type, x, y) {
  const { w, h, of } = BUILDINGS[type];
  const found = new Set();
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const b = buildingAt(base, x + dx, y + dy);
      if (!b || !Object.hasOwn(of, b.type)) return null;
      const size = BUILDINGS[b.type];
      if (b.x < x || b.y < y || b.x + size.w > x + w || b.y + size.h > y + h) return null;
      found.add(b);
    }
  }
  const parts = [...found];
  const complete = Object.entries(of).every(([part, n]) => parts.filter((b) => b.type === part).length === n);
  return complete ? parts : null;
}

/**
 * Alle Stellen, an denen ein Rezept liegt, nach Rezept, dann y, dann x:
 * [{ type, x, y, ids, lvl, ready, reason }]. reason: 'busy' (Bau oder Warteschlange), 'level' oder null.
 * lvl ist die höchste Stufe der Teile.
 */
export function mergeOptions(state) {
  const { base } = state;
  const options = [];
  for (const type of RECIPES) {
    if (coreLevel(base) < unlockLevel(type)) continue;
    const { w, h } = BUILDINGS[type];
    for (let y = 0; y + h <= base.h; y++) {
      for (let x = 0; x + w <= base.w; x++) {
        const parts = partsAt(base, type, x, y);
        if (!parts) continue;
        const lvl = Math.max(...parts.map((b) => b.lvl));
        const busy = parts.some((b) => b.lvl === 0 || b.buildEnd !== null || state.queue.includes(b.id));
        const reason = busy ? 'busy' : parts.some((b) => b.lvl !== lvl) ? 'level' : null;
        options.push({ type, x, y, ids: parts.map((b) => b.id), lvl, ready: reason === null, reason });
      }
    }
  }
  return options;
}

/** Für die Karte: ohne Überschneidungen, Fertige zuerst. Was gerade gebaut wird, bekommt keinen Rahmen. */
export function mergeHints(state) {
  const used = new Set();
  return mergeOptions(state)
    .filter((o) => o.reason !== 'busy')
    .sort((a, b) => b.ready - a.ready)
    .filter((o) => {
      if (o.ids.some((id) => used.has(id))) return false;
      o.ids.forEach((id) => used.add(id));
      return true;
    });
}

/** Warum die Möglichkeit gerade nicht startet: ihr eigener Grund, 'crew' (kein Bautrupp frei) oder null. */
export function mergeBlocker(state, option) {
  return option.reason ?? (lacksDrones(state) ? 'drones' : crewBusy(state) ? 'crew' : null);
}

export function mergeBuildings(state, type, ids, now) {
  const key = (list) => [...list].sort((a, b) => a - b).join();
  const option = mergeOptions(state).find((o) => o.type === type && key(o.ids) === key(ids));
  if (!option || mergeBlocker(state, option)) return state;
  const { x, y, lvl } = option;
  const { base } = state;
  const parts = base.buildings
    .filter((b) => option.ids.includes(b.id))
    .map((b) => ({ type: b.type, dx: b.x - x, dy: b.y - y }));
  const buildMs = teamMs(state, mergeSeconds(lvl));
  const merged = { id: base.nextId, type, x, y, lvl, buildEnd: now + buildMs, buildMs, crew: freeCrew(state), parts, merging: true };
  const buildings = [...base.buildings.filter((b) => !option.ids.includes(b.id)), merged];
  return { ...state, wear: carryWear(state, option.ids, [merged.id]), base: { ...base, nextId: base.nextId + 1, buildings } };
}

/** Warum nicht getrennt werden kann: 'single', 'building', 'queued' oder null. */
export function splitBlocker(state, building) {
  if (!building?.parts) return 'single';
  if (building.buildEnd !== null) return 'building';
  if (state.queue.includes(building.id)) return 'queued';
  return null;
}

/** Die Teile stehen wieder an ihrem Platz, mit der jetzigen Stufe. */
export function splitBuilding(state, id) {
  const target = state.base.buildings.find((b) => b.id === id);
  if (splitBlocker(state, target)) return state;
  const next = { ...state, wear: carryWear(state, [id], partIds(state.base, target)), base: restoreParts(state.base, target) };
  // Eine einzelne Spule fasst nur eine Ladung.
  const coil = coilOf(next.base);
  if (coil) next.charge = Math.min(next.charge, CHARGE_CAP[coil.lvl]);
  return next;
}
