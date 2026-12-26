import { BUILDINGS, buildingName, roleOf } from '../game/buildings.js';
import { buildingStatuses, limitOf, stored } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { formatAmount } from './format.js';

const nameOf = (id) => RESOURCES.find((r) => r.id === id).name;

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
  if (status === 'drones') return 'Gebremst: Drohnen fehlen.';
  return null;
}

/** Gebäude, die ein Warnzeichen bekommen. Ein voller Reaktor ist kein Problem. */
export function isStalled(status, type) {
  if (status === 'full') return roleOf(type) !== 'reactor';
  return status === 'energy' || status === 'water' || status === 'food' || status === 'crystal' || status === 'drones';
}

/** Warum nichts mehr dazukommt, wenn das Lager voll oder übervoll ist, mit Zahlen. */
export function fullText(state, id) {
  const [have, cap] = [stored(state, id), limitOf(state, id)];
  const over = have > cap + 1;
  return `Lager ${over ? 'übervoll' : 'voll'}: ${formatAmount(have)} ${nameOf(id)}, Platz ist für ${formatAmount(cap)}. Die Produktion steht, bis wieder Platz ist.`;
}

/** Welche Erzeuger dieser Ressource gerade gebremst sind und was ihnen fehlt, sonst null. */
export function shortageText(state, id, look) {
  const statuses = buildingStatuses(state);
  const slow = state.base.buildings.find((b) => BUILDINGS[b.type].out === id && ['energy', 'water', 'crystal'].includes(statuses.get(b.id)));
  return slow ? `Gebremst: ${buildingName(slow.type, look)} bekommt zu wenig ${nameOf(statuses.get(slow.id))}.` : null;
}
