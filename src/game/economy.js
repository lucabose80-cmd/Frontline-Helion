import {
  BOOST_FACTOR,
  BOOST_MIN,
  CHARGE_CAP,
  COOLING,
  CORE_CAP,
  CORE_SUPPLY,
  CRYSTAL_BONUS,
  DEPOT_CAP,
  HOUR_MS,
  LIMITED,
  PENDING,
  STEP_MS,
  STREAK_BONUS,
  STREAK_STEPS,
} from './balance.js';
import { BUILDINGS, roleOf } from './buildings.js';
import { outerCap } from './stations.js';
import { homeNeed, homeUse } from './homeguard.js';
import { outputOf } from './condition.js';
import { supplyStep } from './supply.js';
import { arrive, drink, eat } from './people.js';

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

/** Lagergrenze einer Ressource. Nur sinnvoll für LIMITED, Titan und Helium. */
export const limitOf = (state, id) => (id === 'titan' || id === 'helium' ? outerCap(state) : capacity(state.base));

/** Lager plus Ausgang. */
export function stored(state, id) {
  return state.res[id] + (state.pending[id] ?? 0);
}

export function isFull(state, id) {
  if (id === 'titan' || id === 'helium') return state.res[id] >= outerCap(state) - EPSILON;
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

/** Berührt die 1 × 1 große Pumpe bei (px, py) das Rechteck, auch schräg? */
const touches = (px, py, r) => px >= r.x - 1 && px <= r.x + r.w && py >= r.y - 1 && py <= r.y + r.h;

const rectOf = (b) => ({ x: b.x, y: b.y, w: BUILDINGS[b.type].w, h: BUILDINGS[b.type].h });

/** ids der Gebäude, die mit diesem Typ an (x, y) kühlen würden: Schmelzen zur Pumpe und umgekehrt. */
export function coolingPartners(base, type, x, y) {
  if (type !== 'pump' && roleOf(type) !== 'smelter') return [];
  const own = rectOf({ type, x, y });
  return base.buildings
    .filter((b) =>
      type === 'pump'
        ? roleOf(b.type) === 'smelter' && touches(x, y, rectOf(b))
        : b.type === 'pump' && touches(b.x, b.y, own),
    )
    .map((b) => b.id);
}

/** Zusätzlicher Legierungsanteil einer Schmelze durch die stärkste berührende Pumpe. */
export function cooling(base, building) {
  if (roleOf(building.type) !== 'smelter') return 0;
  const rect = rectOf(building);
  let best = 0;
  for (const b of base.buildings) {
    if (b.type === 'pump' && touches(b.x, b.y, rect)) best = Math.max(best, COOLING[b.lvl]);
  }
  return best;
}

/** Zusätzlicher Ertragsanteil durch den Serienbetrieb der Großschmelze. */
export function streakBonus(building) {
  return Math.min(STREAK_STEPS, Math.floor((building.streakMs ?? 0) / HOUR_MS)) * STREAK_BONUS;
}

/** Die Spule der Kolonie, auch als Teil des Plasmakraftwerks, sonst undefined. */
export function coilOf(base) {
  return base.buildings.find((b) => BUILDINGS[b.type].charges);
}

/** Fertige Spule (im Ausbau zählt ihre alte Stufe), sonst undefined. */
export function activeCoil(base) {
  const coil = coilOf(base);
  return coil?.lvl > 0 ? coil : undefined;
}

/** Wie viel Energie sie fasst. Eine Zündung verbraucht immer nur CHARGE_CAP[Stufe]. */
export function coilCapacity(coil) {
  // Während des Verschmelzens gilt noch die einfache Spule.
  return CHARGE_CAP[coil.lvl] * (coil.merging ? 1 : BUILDINGS[coil.type].charges);
}

export function isBoosting(state) {
  return state.boostUntil > state.simTime;
}

/** Restzeit der Zündung in Sekunden für die Anzeige, nie mehr als die volle Dauer. */
export function boostSeconds(state, now) {
  const coil = coilOf(state.base);
  return Math.max(0, Math.min(BOOST_MIN[coil?.lvl ?? 0] * 60, (state.boostUntil - now) / 1000));
}

export function canIgnite(state) {
  const coil = activeCoil(state.base);
  return Boolean(coil) && !isBoosting(state) && state.charge >= CHARGE_CAP[coil.lvl] - EPSILON;
}

/** Zündet eine volle Ladung. Gezählt wird in Rechenzeit, nie gegen die Uhr. */
export function ignite(state) {
  if (!canIgnite(state)) return state;
  const coil = activeCoil(state.base);
  const charge = Math.max(0, state.charge - CHARGE_CAP[coil.lvl]);
  return { ...state, charge, boostUntil: state.simTime + BOOST_MIN[coil.lvl] * 60000 };
}

/**
 * Verbrauch und Erzeugung eines Schritts, der bei draft.simTime endet. Verändert draft.res,
 * draft.pending und draft.charge.
 * report (Map id -> Status) nimmt auf, warum ein Gebäude steht, ledger die einzelnen Zu- und Abgänge.
 */
export function produce(draft, report, ledger) {
  const book = (id, type, amount, building) => ledger?.push({ id, type, amount, building });
  const { base } = draft;
  const cap = capacity(base);
  const coil = activeCoil(base);
  const boost = draft.simTime <= draft.boostUntil ? BOOST_FACTOR : 1;
  /** Kern und Reaktoren: Energie, die nicht mehr ins Lager passt, lädt die Spule. */
  const supply = (id, type, amount, building) => {
    const added = put(draft, id, amount, cap);
    book(id, type, added, building);
    if (id !== 'energy' || !coil || draft.charge >= coilCapacity(coil)) return;
    draft.charge = Math.min(coilCapacity(coil), draft.charge + amount - added);
  };
  for (const [id, perHour] of Object.entries(CORE_SUPPLY)) supply(id, 'core', perHour * HOURS);

  const working = [];
  let demand = 0;
  for (const building of base.buildings) {
    const def = BUILDINGS[building.type];
    if (!def.out || building.lvl < 1) continue;
    const full = isFull(draft, def.out);
    report?.set(building.id, full ? 'full' : 'running');
    // Beschädigt leistet und verbraucht es weniger.
    const share = def.factor[building.lvl] * HOURS * outputOf(draft, `base:${building.id}`);
    if (roleOf(building.type) === 'reactor') supply('energy', building.type, def.rate * share, building.id);
    else if (full) book(def.out, building.type, 0, building.id);
    else {
      working.push({ building, def, share });
      demand += (def.use.energy ?? 0) * share;
    }
  }

  // Türme und Wachen der Basis brauchen auch Energie.
  const guards = homeUse(draft);
  const guarding = homeNeed(guards);
  demand += guarding.energy * HOURS;

  // Reicht die Energie nicht, laufen alle mit demselben Anteil.
  const power = demand > draft.res.energy ? draft.res.energy / demand : 1;
  take(draft, 'energy', demand * power);
  for (const { building, def, share } of ledger ? working : []) {
    if (def.use.energy) book('energy', building.type, -def.use.energy * share * power);
  }
  for (const { type, id, perHour } of ledger ? guards : []) if (id === 'energy') book(id, type, -perHour * HOURS * power);
  if (power < 1 - EPSILON) for (const { building } of [...working, ...guards.filter(({ id }) => id === 'energy')]) report?.set(building.id, 'energy');

  /** Großschmelzen, die diesen Schritt ohne Stocken durchliefen. */
  const smooth = new Set();
  const run = (role) => {
    for (const { building, def, share } of working) {
      if (roleOf(building.type) !== role) continue;
      // Die Zündung vervielfacht Ertrag und Rohstoffe, die Energie bleibt einfach.
      let amount = share * power * boost;
      for (const [input, perHour] of Object.entries(def.use)) {
        if (input === 'energy') continue;
        const need = perHour * amount;
        const have = stored(draft, input);
        const part = need > have ? have / need : 1;
        take(draft, input, need * part);
        book(input, building.type, -need * part);
        amount *= part;
        if (part < 1 - EPSILON) report?.set(building.id, input);
      }
      if (amount >= share * boost * (1 - EPSILON)) smooth.add(building.id);
      const out =
        def.rate * amount * siteBonus(base, building) * (1 + cooling(base, building)) * (1 + streakBonus(building));
      book(def.out, building.type, put(draft, def.out, out, cap), building.id);
    }
  };
  // Verbindliche Reihenfolge: Recycler und Bohrer erzeugen, die Leute trinken, die Hydrokultur
  // wächst, die Leute essen, die Schmelze läuft, dann der Zuzug.
  run('recycler');
  run('drill');
  const drunk = drink(draft, ledger);
  run('hydro');
  const fed = eat(draft, ledger);
  // Erst die Leute, dann die Wachen.
  const rations = Math.min(1, stored(draft, 'food') / (guarding.food * HOURS || 1));
  take(draft, 'food', guarding.food * HOURS * rations);
  for (const { building, type, id, perHour } of guards) {
    if (id !== 'food') continue;
    book(id, type, -perHour * HOURS * rations);
    if (rations < 1 - EPSILON) report?.set(building.id, 'food');
  }
  const supplied = { energy: power * 100, food: guarding.food ? rations * 100 : 100 };
  if (supplied.energy !== draft.homeSupply.energy || supplied.food !== draft.homeSupply.food) draft.homeSupply = supplied;
  run('smelter');
  arrive(draft, drunk && fed);
  countStreaks(draft, smooth);
  supplyStep(draft, ledger);
}

/** Serienbetrieb fortschreiben. Ersetzt draft.base nur, wenn sich wirklich etwas ändert. */
function countStreaks(draft, smooth) {
  const { base } = draft;
  const next = (b) => (smooth.has(b.id) ? Math.min(STREAK_STEPS * HOUR_MS, b.streakMs + STEP_MS) : 0);
  const changed = (b) => b.streakMs !== undefined && b.lvl > 0 && next(b) !== b.streakMs;
  if (!base.buildings.some(changed)) return;
  draft.base = { ...base, buildings: base.buildings.map((b) => (changed(b) ? { ...b, streakMs: next(b) } : b)) };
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
  const perHour = def.rate * def.factor[building.lvl] * siteBonus(base, building) * (1 + cooling(base, building));
  return { id: def.out, perHour };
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
/** Kopie für eine Vorschau auf den nächsten Schritt. */
function preview(state) {
  const { res, pending, simTime } = state;
  return { ...state, res: { ...res }, pending: { ...pending }, simTime: simTime + STEP_MS };
}

/** Was im nächsten Schritt nach draußen geht und von dort kommt, je Stunde: [{ id, amount, place }]. */
export function supplyLedger(state) {
  const ledger = [];
  produce(preview(state), null, ledger);
  return ledger.filter((e) => e.place !== undefined).map((e) => ({ ...e, amount: e.amount / HOURS }));
}

export function buildingStatuses(state) {
  const report = new Map();
  for (const b of state.base.buildings) report.set(b.id, b.lvl === 0 ? 'building' : null);
  produce(preview(state), report);
  return report;
}

/**
 * Was ein Gebäude im nächsten Schritt wirklich ins Lager oder in den Ausgang bringt, je Stunde,
 * mit allem, was es bremst oder antreibt. null, wenn es nichts erzeugt.
 */
export function actualOutput(state, building) {
  const { out } = BUILDINGS[building.type];
  if (!out || building.lvl < 1) return null;
  const ledger = [];
  produce(preview(state), null, ledger);
  const entry = ledger.find((e) => e.building === building.id && e.id === out);
  return { id: out, perHour: (entry?.amount ?? 0) / HOURS };
}

/**
 * Woher eine Ressource gerade kommt und wohin sie geht, je Gebäudetyp und Stunde.
 * Echte Werte: Mangel und volle Lager sind eingerechnet.
 */
export function resourceFlow(state, id) {
  const ledger = [];
  produce(preview(state), null, ledger);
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
