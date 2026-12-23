import { roleOf } from '../game/buildings.js';

/** Ein Satz je Gebäudestatus. */
export function statusText(status, type) {
  if (status === 'running') return 'Läuft.';
  if (status === 'full') {
    return roleOf(type) === 'reactor' ? 'Energielager voll: Überschuss verfällt.' : 'Steht: Lager voll.';
  }
  if (status === 'energy') return 'Gebremst: Energie fehlt.';
  if (status === 'water') return 'Gebremst: Wasser fehlt.';
  if (status === 'crystal') return 'Gebremst: Kristall fehlt.';
  return null;
}

/** Gebäude, die ein Warnzeichen bekommen. Ein voller Reaktor ist kein Problem. */
export function isStalled(status, type) {
  if (status === 'full') return roleOf(type) !== 'reactor';
  return status === 'energy' || status === 'water' || status === 'crystal';
}
