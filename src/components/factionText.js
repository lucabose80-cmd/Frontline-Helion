import { BURST_BONUS, BURST_EVERY_MS, BURST_MS, GLOW_MS, HOUR_MS, STREAK_BONUS, STREAK_STEPS, WELCOME_SPEED } from '../game/balance.js';
import { PROBES, rulesOf } from '../game/factions.js';

// Was Sonden und Kombi-Gebäude je Fraktion anders machen, in Worten. Die Zahlen kommen aus den Regeln.

const hours = (ms) => `${ms / HOUR_MS} Stunden`;
const percent = (share) => `${Math.round(share * 100)} %`;

const MERGES = {
  thrift: 'Dachgärten: Ihre Bewohner essen ein Viertel weniger.',
  welcome: `Unterschlupf: Neue Leute ziehen ${WELCOME_SPEED === 2 ? 'doppelt' : `${WELCOME_SPEED}-mal`} so schnell zu.`,
  militia: 'Miliz: Ihre Bewohner verteidigen die Basis mit.',
  streak: `Serienbetrieb: Läuft sie ohne Stocken, bringt sie je Stunde ${percent(STREAK_BONUS)} mehr, bis ${percent(STREAK_BONUS * STREAK_STEPS)}.`,
  burst: `Stoßbetrieb: Auf Tipp ${hours(BURST_MS)} lang ${percent(BURST_BONUS)} mehr Legierung, alle ${hours(BURST_EVERY_MS)}.`,
  afterglow: `Nachglühen: Im Betrieb sammelt sie Glut. Fehlt Kristall oder Energie, läuft sie damit bis zu ${hours(GLOW_MS)} weiter.`,
  double: 'Die Spule fasst zwei volle Ladungen.',
  auto: 'Selbstzünder: Zündet von allein, sobald die Ladung voll ist, auch wenn du weg bist.',
  siphon: 'Abzweigung: Ist die Ladung voll, wird weiterer Überschuss zu Kristall.',
};

/** Was dieses Kombi-Gebäude bei der eigenen Fraktion bewirkt. */
export const mergeText = (state, type) => MERGES[rulesOf(state).merge[type]];

const minutes = (kind) => PROBES[kind].rebuild / 60000;

const PROBE_TEXTS = {
  scout: { name: 'Sonde', text: 'Fliegt noch nach den alten Regeln.' },
  light: { name: 'Lichtsonde', text: `Schnell, kann einmal je Flug ${PROBES.light.leap} Kacheln weit springen. Sie leuchtet: Gegner treffen sie schon eine Kachel früher.` },
  pair: { name: 'Spähdrohnen', text: `Zwei nebeneinander, ${PROBES.pair.gap} Kacheln Abstand. Fällt eine aus, fliegt die andere weiter. Ersatz in ${minutes('pair')} min je Drohne.` },
  shadow: { name: 'Schattenauge', text: `Langsam und fast unsichtbar: Gegner treffen es nur aus halber Entfernung. Ersatz dauert ${minutes('shadow')} min.` },
  drop: { name: 'Abwurfsonde', text: `Eingegraben: Patrouillen bemerken sie nicht. Sie sieht ${PROBES.drop.sight} Kacheln weit und kommt nicht zurück, Ersatz in ${minutes('drop')} min.` },
};

export const probeName = (kind) => PROBE_TEXTS[kind].name;
export const probeText = (kind) => PROBE_TEXTS[kind].text;
