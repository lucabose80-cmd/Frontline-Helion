import { FACTION_IDS } from './factions.js';
import { PENDING, START_RESOURCES, START_STAFF } from './balance.js';
import { baseSight, homePlot, reveal, worldFor } from './sight.js';
import { BASE_HEIGHT, BASE_WIDTH, generateTiles } from './terrain.js';

export const SAVE_VERSION = 18;

export function createPending() {
  return Object.fromEntries(PENDING.map((id) => [id, 0]));
}

/** Neue Kolonie. Seed und Uhrzeit kommen von außen. Zielbild: "Datenmodell" im Projektplan. */
/** Zu Beginn kennt man, was das eigene Baufeld sieht. */
export function startKnown(seed) {
  const world = worldFor(seed);
  return reveal({}, world, { ...homePlot({ seed }, world), r: baseSight() });
}

export function createState(seed, now) {
  return {
    v: SAVE_VERSION,
    seed,
    // Bestimmt die Regeln draußen (factions.js). Bis zur Fraktionswahl Aurora, umschaltbar im Test-Modus.
    faction: FACTION_IDS[0],
    lastTick: now,
    // Bis hierhin ist die Produktion gerechnet (in Schritten von 10 s).
    simTime: now,
    res: { ...START_RESOURCES },
    pending: createPending(),
    // Die Leute der Basis (people.js).
    people: { staff: START_STAFF, arrivalMs: 0, hungry: false },
    // Fabrikator: ids der eingereihten Ausbauten. Spule: Ladung und Ende der Zündung (Rechenzeit).
    queue: [],
    charge: 0,
    boostUntil: 0,
    // Gesehene Kacheln je Segment (sight.js), KI-Basen mit der Zeit, zu der man sie zuletzt sah.
    known: startKnown(seed),
    seen: {},
    // Sonden in der Luft, Zeiten, zu denen Ersatz da ist, und Absturzstellen (probes.js).
    probes: [],
    probeReady: [],
    probeLosses: [],
    // Einmaliger Hinweis nach der Übernahme eines alten Stands: { refund }.
    notice: null,
    // Außenposten als eigene kleine Basen (outposts.js) und ihre Versorgung in Prozent.
    outposts: [],
    supply: {},
    // Stationen auf Fundstellen, Bauaufträge im freien Land, gebaute Straßen (stations.js, roads.js).
    stations: [],
    works: [],
    // Felsen und Wasser, die gerade geräumt werden (clearing.js).
    clearing: [],
    roads: {},
    // Straßen ab Stufe 2 und ab Stufe 3 (roads.js).
    paved: [{}, {}],
    outerId: 1,
    // Straßentürme (towers.js). Überfälle (raiders.js): nächster Aufbruch je Nest, Unterbrechungen,
    // Ruhe bis, Ergebnis seit dem letzten Blick.
    roadTowers: [],
    // Fehlt ihnen gerade Energie? (supply.js)
    towersDark: false,
    // Gegenschläge auf Nester (sortie.js).
    sorties: [],
    // Wie gut Türme und Wachen der Hauptbasis versorgt sind (homeguard.js), in Prozent.
    homeSupply: { energy: 100, food: 100 },
    raids: {},
    cuts: [],
    // Zustand beschädigter Bauwerke in Prozent (condition.js).
    wear: {},
    raidPeace: 0,
    raidNews: null,
    // Die letzten Überfälle zum Abspielen und je Nest der Aufbruch, vor dem schon gewarnt wurde.
    raidLog: [],
    raidWarned: {},
    raidWaves: {},
    // Entdeckte Fundstellen, true = noch nicht gemeldet. Nachtbetrieb mit Helium.
    found: {},
    night: true,
    base: {
      w: BASE_WIDTH,
      h: BASE_HEIGHT,
      tiles: generateTiles(seed),
      buildings: [{ id: 1, type: 'core', x: 5, y: 7, lvl: 1, buildEnd: null, crew: null }],
      nextId: 2,
    },
  };
}
