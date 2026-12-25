import { CHARGE, CHARGE_REST, CHASE, gunOf, guardOf, hitOf, SECOND_HIT, SHELL_GAP } from '../game/guns.js';

// Wie Türme und Wachen kämpfen, in Worten. Die Zahlen kommen aus guns.js.

const number = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Stärke eines Treffers als Text, z. B. "12,5". */
export const hitText = (kind, lvl, power = 1) => number(hitOf(kind, lvl) * power);

const GUNS = {
  beam: (hit) => `Strahl mit Stärke ${hit} je Kachel Weg. Er wird stärker, solange er trifft: gut an langen, geraden Wegen, schwach an kurzen Ecken.`,
  swarm: (hit) => `Drohnen mit Stärke ${hit} je Kachel Weg. Sie jagen Streuner noch ${CHASE} Kacheln weiter: gut am Anfang des Wegs.`,
  backstab: (hit, power) => `Schlägt je Überfall aus dem Versteck zu, Stärke ${hit}, und dann noch einmal von hinten, Stärke ${number(SECOND_HIT * power)}. Solange die Abwehr hält, bleibt er heil.`,
  shell: (hit) => `Schwere Granaten mit Stärke ${hit}, die erste sofort, dann alle ${SHELL_GAP} Kacheln Weg. Mehrere hintereinander decken die Pausen.`,
};

const GUARDS = {
  charge: (hit) => `Die Wachen rennen Streunern entgegen und kämpfen ${CHARGE} Kacheln lang mit Stärke ${hit}, danach mit ${CHARGE_REST * 100} % davon weiter.`,
  drones: (hit) => `Drohnen fliegen immer die ganze Straße ab, Stärke ${hit} je Kachel Weg. Eine Wachstube braucht es nicht.`,
  ambush: (hit) => `Die Wachen lauern versteckt und schlagen je Überfall einmal zu, Stärke ${hit}.`,
  shield: (hit) => `Die Schildträger schießen mit Stärke ${hit} je Kachel Weg. Türme in ihrer Nähe nehmen keinen Schaden.`,
};

/** power: Vielfaches eines großen Turms (BUILDINGS.plasma.power). */
export const gunText = (state, lvl, power = 1) => `Reicht ${gunOf(state).range} Kacheln weit. ${GUNS[gunOf(state).kind](hitText(gunOf(state).kind, lvl, power), power)}`;
export const guardText = (state, lvl) => GUARDS[guardOf(state).kind](hitText(guardOf(state).kind, lvl));
/** Zusatz für Wachen in der Hauptbasis. */
export const HOME_GUARDS = 'Zu Hause laufen sie immer zu der Seite, die angegriffen wird.';
