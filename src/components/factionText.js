import { ARRIVAL_MIN_BASE, BURST_BONUS, BURST_EVERY_MS, BURST_MS, GLOW_MS, HOUR_MS, SHIFT_TIME, STREAK_BONUS, STREAK_STEPS, SURGE, TAPPED_USE, WELCOME_SPEED } from '../game/balance.js';
import { PROBES, rulesOf } from '../game/factions.js';

// Was Sonden und Kombi-Gebäude je Fraktion anders machen, in Worten. Die Zahlen kommen aus den Regeln.

const hours = (ms) => `${ms / HOUR_MS} Stunden`;
const percent = (share) => `${Math.round(share * 100)} %`;

const MERGES = {
  thrift: ['Dachgärten', 'Wer hier wohnt, isst ein Viertel weniger Nahrung.'],
  shifts: ['Schichtbetrieb', `Hier wird rund um die Uhr gearbeitet: Alles, was du baust, dauert ${percent(1 - SHIFT_TIME)} kürzer. Mehrere zählen nicht doppelt.`],
  welcome: ['Unterschlupf', `Ist ein Platz frei, zieht alle ${ARRIVAL_MIN_BASE / WELCOME_SPEED} statt ${ARRIVAL_MIN_BASE} Minuten jemand in deine Basis.`],
  militia: ['Miliz', 'Wer hier wohnt, verteidigt die Basis mit. Bei mehreren kämpft nur die größte.'],
  streak: ['Serienbetrieb', `Läuft sie ohne Pause, bringt sie jede Stunde ${percent(STREAK_BONUS)} mehr Legierung, höchstens ${percent(STREAK_BONUS * STREAK_STEPS)}. Stockt sie, fängt sie von vorn an.`],
  burst: ['Stoßbetrieb', `Auf Knopfdruck ${hours(BURST_MS)} lang ${percent(BURST_BONUS)} mehr Legierung. Das geht alle ${hours(BURST_EVERY_MS)}.`],
  tapped: ['Angezapfter Strom', `Zapft heimlich fremde Leitungen an und braucht selbst nur ${percent(TAPPED_USE)} der Energie.`],
  afterglow: ['Nachglühen', `Im Betrieb sammelt sie Glut. Fehlt Kristall oder Energie, läuft sie damit bis zu ${hours(GLOW_MS)} weiter.`],
  double: ['Doppelspeicher', 'Speichert Energie für zwei Zündungen statt für eine.'],
  surge: ['Überspannung', `Während der Zündung kämpft deine Basis um ${percent(SURGE - 1)} stärker.`],
  auto: ['Selbstzünder', 'Zündet von allein, sobald der Speicher voll ist, auch wenn du weg bist.'],
  siphon: ['Abzweigung', 'Ist der Speicher voll, wird aus dem Überschuss Kristall.'],
};

/** Was dieses Kombi-Gebäude bei der eigenen Fraktion besonders macht: [Name, Text]. */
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
