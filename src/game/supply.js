import { HOUR_MS, STEP_MS, SUPPLY_DOWN, SUPPLY_MIN, SUPPLY_UP } from './balance.js';
import { rulesOf } from './factions.js';
import { workShare } from './swarm.js';
import { outpostUse } from './outposts.js';
import { commandKey, lineOutput } from './repairs.js';
import { isConnected } from './roads.js';
import { lodeOf, outerCap, STATION_KINDS, stationRate, stationUse } from './stations.js';

const HOURS = STEP_MS / HOUR_MS;

/**
 * Verbundene Stationen verbrauchen Energie und liefern direkt ins Lager. Läuft nach der Basis, die
 * sich zuerst nimmt, was sie braucht. Verändert draft.res.
 */
export function supplyStep(draft, ledger) {
  stations(draft, ledger);
  outposts(draft, ledger);
  lines(draft, ledger);
}

/** Straßentürme und Straßen zusammen, als Ort im Buch der Zu- und Abgänge. */
export const LINES = 'lines';

/** Energie je Stunde, die Straßentürme und Straßen selbst brauchen. */
export function linesUse(state) {
  const { towerEnergy, road } = rulesOf(state);
  const tiles = road.energy ? Object.values(state.roads).reduce((sum, list) => sum + list.length, 0) : 0;
  return state.roadTowers.length * towerEnergy + tiles * road.energy;
}

/** Fehlt den Türmen und Straßen die Energie, schießen die Türme nur noch schwach (towerSupply). */
function lines(draft, ledger) {
  const need = linesUse(draft) * HOURS;
  const used = Math.min(need, draft.res.energy);
  if (used) {
    draft.res.energy -= used;
    ledger?.push({ id: 'energy', type: rulesOf(draft).towerEnergy ? 'roadtower' : 'road', amount: -used, place: LINES });
  }
  draft.towersDark = used < need;
}

/** Außenposten verbrauchen nach den Stationen. Versorgt steigt ihr Wert, sonst sinkt er. */
function outposts(draft, ledger) {
  if (!draft.outposts?.length) return;
  let supply = draft.supply;
  for (const outpost of draft.outposts) {
    let ok = isConnected(draft, outpost);
    if (ok) {
      for (const [id, perHour] of Object.entries(outpostUse(draft, outpost))) {
        const need = perHour * HOURS;
        if (!need) continue;
        const used = Math.min(need, draft.res[id]);
        draft.res[id] -= used;
        ledger?.push({ id, type: id === 'energy' ? 'turret' : 'guard', amount: -used, place: outpost.id });
        if (used < need) ok = false;
      }
    }
    const before = supply[outpost.id] ?? 100;
    const after = ok ? Math.min(100, before + SUPPLY_UP * HOURS * lineOutput(draft, outpost, commandKey(outpost))) : Math.max(SUPPLY_MIN, before - SUPPLY_DOWN * HOURS);
    if (after !== before) supply = { ...supply, [outpost.id]: after };
  }
  draft.supply = supply;
}

function stations(draft, ledger) {
  if (!draft.stations?.length) return;
  const cap = outerCap(draft);
  for (const station of draft.stations) {
    if (station.lvl < 1 || !isConnected(draft, station)) continue;
    const { type, resource } = STATION_KINDS[lodeOf(draft, station).kind];
    const room = Math.max(0, cap - draft.res[resource]);
    if (room <= 0) continue;
    const staffed = workShare(draft, `station:${station.id}`);
    const need = stationUse(draft, station) * HOURS * staffed;
    const part = need > draft.res.energy ? draft.res.energy / need : 1;
    draft.res.energy -= need * part;
    const added = Math.min(room, stationRate(draft, station) * HOURS * staffed * part * lineOutput(draft, station, `station:${station.id}`));
    draft.res[resource] += added;
    ledger?.push({ id: 'energy', type, amount: -need * part, place: station.id }, { id: resource, type, amount: added, place: station.id });
  }
}
