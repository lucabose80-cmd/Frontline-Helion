import { HOME_RAID_MS, NEST_BARE, NEST_FILL_MS, NEST_WEAK, RAID_MS, SPIT_RANGE, WAVES } from './balance.js';
import { rulesOf } from './factions.js';

// Nester: Welche Art darin brütet und wie voll sie gerade sind. Zu einem Überfall ziehen alle Tiere los,
// danach ist das Nest leer und füllt sich wieder. So lange ist der nächste Überfall aus demselben Nest
// schwächer, und ein Gegenschlag trifft härter. Alles folgt aus state.raids und state.raidWaves.
// Aus einem Nest kommen höchstens zwei Überfälle: draußen (Schlüssel des Nests) und auf die Hauptbasis ('home/' davor).

/** Das Nest auf der Karte, aus dem ein Überfall kommt. */
export const siteOf = (key) => key.replace('home/', '');
const isHome = (key) => key.startsWith('home/');
/** Der andere Überfall aus demselben Nest. */
export const partnerOf = (key) => (isHome(key) ? siteOf(key) : `home/${key}`);

/** Abstand zwischen zwei Überfällen mit diesem Schlüssel. */
export const everyOf = (state, key) => Math.round((isHome(key) ? HOME_RAID_MS : RAID_MS) * rulesOf(state).road.pause);

/**
 * Die Arten. elite: besondere Gegner in einer Horde, spit: so weit reicht deren Säure (Kacheln), force: so viel
 * härter trifft ihr Durchbruch.
 */
export const BROODS = [
  { name: 'Insekten', elite: ['skorpion', 'brutmutter'], spit: 5, force: 1 },
  { name: 'Bestien', elite: ['behemoth', 'hydra'], spit: SPIT_RANGE, force: 1.25 },
];

/** Welche Art ein Nest brütet (Nummer in BROODS), auch aus dem Schlüssel eines Angriffs auf die Hauptbasis. */
export function broodOf(nest) {
  let sum = 0;
  for (const c of siteOf(nest)) sum = (Math.imul(sum, 31) + c.charCodeAt(0)) >>> 0;
  return (sum ^ (sum >>> 7)) % BROODS.length;
}

/** So weit speit diese Welle aus diesem Nest, in Kacheln. */
export const spitOf = (nest, wave) => (WAVES[wave].elite ? BROODS[broodOf(nest)].spit : SPIT_RANGE);
/** Wucht dieser Welle aus diesem Nest. */
export const forceOf = (nest, wave) => WAVES[wave].force * (WAVES[wave].elite ? BROODS[broodOf(nest)].force : 1);

/** Letzter Aufbruch dieses Überfalls bis zur Zeit t, auch in der Zukunft, sonst -Infinity. */
export function leftAt(state, key, t) {
  const start = state.raids[key];
  if (start === undefined) return -Infinity;
  const every = everyOf(state, key);
  const at = t - ((((t - start) % every) + every) % every);
  // Vor dem ersten Überfall war noch keiner weg.
  return at >= start || state.raidWaves[key] > 0 ? at : -Infinity;
}

const fillAfter = (left, t) => Math.min(1, (t - left) / NEST_FILL_MS);

/** Wie voll dieses Nest (Schlüssel auf der Karte) zur Zeit t ist: 0 leer, 1 voll. */
export const nestFill = (state, site, t) => fillAfter(Math.max(leftAt(state, site, t), leftAt(state, `home/${site}`, t)), t);

/** Anteil der Stärke, mit dem dieser Überfall aufbricht: weniger, wenn der andere aus dem Nest kurz vorher los ist. */
export function packShare(state, key) {
  const start = state.raids[key];
  if (start === undefined) return 1;
  return 1 - NEST_WEAK * (1 - fillAfter(leftAt(state, partnerOf(key), start - 1), start));
}

/** So viele Tiere kommen in dieser Welle. */
export const packSize = (state, key, wave) => Math.round(WAVES[wave].size * packShare(state, key));

/** So viel härter trifft ein Gegenschlag, solange das Nest nicht voll ist. */
export const bareBonus = (state, site, t) => 1 + NEST_BARE * (1 - nestFill(state, site, t));
