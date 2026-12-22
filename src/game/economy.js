import {
  CORE_CAP,
  CORE_SUPPLY,
  CRYSTAL_BONUS,
  DEPOT_CAP,
  HOUR_MS,
  LIMITED,
  PENDING,
  STEP_MS,
} from './balance.js';
import { BUILDINGS } from './buildings.js';

// Produktion und Lager. Gerechnet wird in festen Schritten von 10 s, online wie offline.

const HOURS = STEP_MS / HOUR_MS;
/** Rundungsreste sollen ein Lager nicht "fast voll" lassen. */
const EPSILON = 1e-6;

export function capacity(base) {
  let total = 0;
  for (const b of base.buildings) {
    if (b.type === 'core') total += CORE_CAP[b.lvl];
    else if (b.type === 'depot') total += DEPOT_CAP[b.lvl];
  }
  return total;
}

/** Lager plus Ausgang. */
export function stored(state, id) {
  return state.res[id] + (state.pending[id] ?? 0);
}

export function isFull(state, id) {
  return LIMITED.includes(id) && stored(state, id) >= capacity(state.base) - EPSILON;
}

/** Legt amount ein, höchstens bis zur Grenze, und gibt den Zuwachs zurück. Was schon darüber liegt, bleibt. */
function put(draft, id, amount, cap) {
  const room = LIMITED.includes(id) ? Math.max(0, cap - stored(draft, id)) : Infinity;
  const target = PENDING.includes(id) ? draft.pending : draft.res;
  const added = Math.min(amount, room);
  target[id] += added;
  return added;
}

/** Nimmt amount, zuerst aus dem Ausgang, dann aus dem Lager. */
function take(draft, id, amount) {
  let rest = amount;
  if (PENDING.includes(id)) {
    const part = Math.min(rest, draft.pending[id]);
    draft.pending[id] -= part;
    rest -= part;
  }
  draft.res[id] = Math.max(0, draft.res[id] - rest);
}

/** Ertragsfaktor durch den Standort. */
function siteBonus(base, building) {
  return building.type === 'drill' && base.tiles[building.y * base.w + building.x].t === 'crystal'
    ? CRYSTAL_BONUS
    : 1;
}

/**
 * Verbrauch und Erzeugung eines Schritts. Verändert draft.res und draft.pending.
 * report (Map id -> Status) nimmt auf, warum ein Gebäude steht, ledger die einzelnen Zu- und Abgänge.
 */
export function produce(draft, report, ledger) {
  const book = (id, type, amount) => ledger?.push({ id, type, amount });
  const { base } = draft;
  const cap = capacity(base);
  for (const [id, perHour] of Object.entries(CORE_SUPPLY)) {
    book(id, 'core', put(draft, id, perHour * HOURS, cap));
  }

  const working = [];
  let demand = 0;
  for (const building of base.buildings) {
    const def = BUILDINGS[building.type];
    if (!def.out || building.lvl < 1) continue;
    const full = isFull(draft, def.out);
    report?.set(building.id, full ? 'full' : 'running');
    const share = def.factor[building.lvl] * HOURS;
    if (building.type === 'reactor') book('energy', 'reactor', put(draft, 'energy', def.rate * share, cap));
    else if (full) book(def.out, building.type, 0);
    else {
      working.push({ building, def, share });
      demand += (def.use.energy ?? 0) * share;
    }
  }

  // Reicht die Energie nicht, laufen alle mit demselben Anteil.
  const power = demand > draft.res.energy ? draft.res.energy / demand : 1;
  take(draft, 'energy', demand * power);
  for (const { building, def, share } of ledger ? working : []) {
    if (def.use.energy) book('energy', building.type, -def.use.energy * share * power);
  }
  if (power < 1 - EPSILON) for (const { building } of working) report?.set(building.id, 'energy');

  const run = (type) => {
    for (const { building, def, share } of working) {
      if (building.type !== type) continue;
      let amount = share * power;
      for (const [input, perHour] of Object.entries(def.use)) {
        if (input === 'energy') continue;
        const need = perHour * amount;
        const have = stored(draft, input);
        const part = need > have ? have / need : 1;
        take(draft, input, need * part);
        book(input, type, -need * part);
        amount *= part;
        if (part < 1 - EPSILON) report?.set(building.id, input);
      }
      book(def.out, type, put(draft, def.out, def.rate * amount * siteBonus(base, building), cap));
    }
  };
  // Verbindliche Reihenfolge: Recycler und Bohrer erzeugen, dann trinkt und schmilzt der Rest.
  run('recycler');
  run('drill');
  run('hydro');
  run('smelter');
}

/** Ausgang ins Lager. Gibt denselben Stand zurück, wenn nichts da ist. */
export function collect(state) {
  if (PENDING.every((id) => !state.pending[id])) return state;
  const res = { ...state.res };
  const pending = { ...state.pending };
  for (const id of PENDING) {
    res[id] += pending[id];
    pending[id] = 0;
  }
  return { ...state, res, pending };
}

/** Erzeugung je Stunde bei voller Besetzung, sonst null. */
export function nominalOutput(building, base) {
  const def = BUILDINGS[building.type];
  if (!def.out) return null;
  return { id: def.out, perHour: def.rate * def.factor[building.lvl] * siteBonus(base, building) };
}

/** Verbrauch je Stunde, z. B. [{ id: 'energy', perHour: 8 }]. */
export function nominalUse(building) {
  const def = BUILDINGS[building.type];
  return Object.entries(def.use ?? {}).map(([id, perHour]) => ({ id, perHour: perHour * def.factor[building.lvl] }));
}

/**
 * Status aller Gebäude: 'building', 'running', 'full', 'energy', 'water', 'crystal'
 * oder null (Kern, Wohnturm, Depot). Rechnet den nächsten Schritt auf einer Kopie vor.
 */
export function buildingStatuses(state) {
  const report = new Map();
  for (const b of state.base.buildings) report.set(b.id, b.lvl === 0 ? 'building' : null);
  produce({ base: state.base, res: { ...state.res }, pending: { ...state.pending } }, report);
  return report;
}

/**
 * Woher eine Ressource gerade kommt und wohin sie geht, je Gebäudetyp und Stunde.
 * Echte Werte: Mangel und volle Lager sind eingerechnet.
 */
export function resourceFlow(state, id) {
  const ledger = [];
  produce({ base: state.base, res: { ...state.res }, pending: { ...state.pending } }, null, ledger);
  const income = new Map();
  const spending = new Map();
  for (const entry of ledger) {
    if (entry.id !== id) continue;
    const side = entry.amount < 0 ? spending : income;
    side.set(entry.type, (side.get(entry.type) ?? 0) + entry.amount / HOURS);
  }
  const list = (side) => [...side].map(([type, perHour]) => ({ type, perHour }));
  const net = [...income.values(), ...spending.values()].reduce((a, b) => a + b, 0);
  return { income: list(income), spending: list(spending), net };
}

export function buildingStatus(state, building) {
  return buildingStatuses(state).get(building.id);
}
