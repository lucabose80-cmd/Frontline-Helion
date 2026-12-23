import { HOUR_MS, STEP_MS } from './balance.js';
import { isConnected } from './roads.js';
import { lodeOf, outerCap, STATION_KINDS, stationRate, stationUse } from './stations.js';

const HOURS = STEP_MS / HOUR_MS;

/**
 * Verbundene Stationen verbrauchen Energie und liefern direkt ins Lager. Läuft nach der Basis, die
 * sich zuerst nimmt, was sie braucht. Verändert draft.res.
 */
export function supplyStep(draft, ledger) {
  if (!draft.stations?.length) return;
  const cap = outerCap(draft);
  for (const station of draft.stations) {
    if (station.lvl < 1 || !isConnected(draft, station)) continue;
    const { type, resource } = STATION_KINDS[lodeOf(draft, station).kind];
    const room = Math.max(0, cap - draft.res[resource]);
    if (room <= 0) continue;
    const need = stationUse(draft, station) * HOURS;
    const part = need > draft.res.energy ? draft.res.energy / need : 1;
    draft.res.energy -= need * part;
    const added = Math.min(room, stationRate(draft, station) * HOURS * part);
    draft.res[resource] += added;
    ledger?.push({ id: 'energy', type, amount: -need * part }, { id: resource, type, amount: added });
  }
}
