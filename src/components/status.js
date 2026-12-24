import { BUILDINGS, roleOf } from '../game/buildings.js';

/** Ein Satz je Gebäudestatus. */
export function statusText(status, type) {
  if (status === 'running') return 'Läuft.';
  if (status === 'glow') return 'Läuft aus eigener Glut weiter.';
  if (status === 'full') {
    return roleOf(type) === 'reactor' ? 'Energielager voll: Überschuss verfällt.' : 'Steht: Lager voll.';
  }
  if (BUILDINGS[type].group === 'defense' && status === 'energy') return 'Geschwächt: Energie fehlt.';
  if (status === 'food') return 'Geschwächt: Nahrung fehlt.';
  if (status === 'energy') return 'Gebremst: Energie fehlt.';
  if (status === 'water') return 'Gebremst: Wasser fehlt.';
  if (status === 'crystal') return 'Gebremst: Kristall fehlt.';
  return null;
}

/** Gebäude, die ein Warnzeichen bekommen. Ein voller Reaktor ist kein Problem. */
export function isStalled(status, type) {
  if (status === 'full') return roleOf(type) !== 'reactor';
  return status === 'energy' || status === 'water' || status === 'food' || status === 'crystal';
}
