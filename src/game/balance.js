// Alle Zahlen der Wirtschaft. Index 0 in Stufentabellen heißt "noch im Bau".

export const STEP_MS = 10000;
export const HOUR_MS = 3600000;
export const OFFLINE_CAP_MS = 8 * HOUR_MS;

/** Kostenfaktor je jetziger Stufe: Schritt l -> l + 1 kostet Grundkosten × COST[l]. */
export const COST = [1, 2, 4, 7, 12, 20, 34, 54, 80, 115];
/** Kernstufe, ab der Trupp 1, 2, 3 da ist. */
export const CREW_CORE = [1, 4, 7];

export const HIGH = [0, 1, 1.5, 2.1, 2.8, 3.6, 4.5, 5.5, 6.6, 7.8, 9];
export const LOW = [0, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3];
export const CORE_CAP = [0, 400, 700, 1200, 2200, 4000, 7000, 11000, 16500, 24000, 24000];
export const DEPOT_CAP = [0, 400, 700, 1200, 2200, 4000, 7000, 11000, 16000, 22000, 30000];

/** Grundversorgung des Kommandokerns je Stunde, stufenlos. */
export const CORE_SUPPLY = { food: 20, water: 16, energy: 20, alloy: 10 };
/** Ertragsfaktor eines Bohrers auf einer Kristallader. */
export const CRYSTAL_BONUS = 1.5;

/** Für diese Ressourcen gilt die Lagergrenze (Lager plus Ausgang). */
export const LIMITED = ['food', 'water', 'crystal', 'alloy', 'energy'];
/** Diese landen erst im Ausgang und werden mit einem Tipp eingesammelt. */
export const PENDING = ['crystal', 'alloy', 'credits'];

export const START_RESOURCES = {
  food: 100,
  water: 100,
  crystal: 80,
  alloy: 260,
  energy: 100,
  credits: 20,
  data: 0,
};

// Kühlpumpe, Fabrikator und Überladungsspule. Index = Stufe, 0 = im Bau.

/** Kernstufe, ab der ein Typ gebaut werden kann. Fehlt ein Typ: ab Kern 1. */
export const MIN_CORE = { pump: 2, fabricator: 3, coil: 4, arcology: 3, megasmelter: 3, plasmaplant: 4 };
/** So viel mehr Legierung gewinnt eine gekühlte Schmelze. */
export const COOLING = [0, 0.15, 0.17, 0.19, 0.21, 0.23, 0.25, 0.28, 0.31, 0.35, 0.4];
/** Plätze in der Warteschlange des Fabrikators. */
export const QUEUE_SLOTS = [0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3];
/** Energie, die die Spule fasst. */
export const CHARGE_CAP = [0, 400, 600, 840, 1120, 1440, 1800, 2200, 2640, 3120, 3600];
/** Dauer einer Zündung in Minuten. */
export const BOOST_MIN = [0, 20, 22, 24, 26, 28, 30, 32, 34, 37, 40];
export const BOOST_FACTOR = 3;

// Serienbetrieb der Großschmelze: je volle Stunde ohne Stocken eine Stufe mehr Ertrag.
export const STREAK_BONUS = 0.05;
export const STREAK_STEPS = 2;

// Außenposten und Sperren draußen auf der Karte.

/** Legierung je Art. */
export const OUTPOST_COST = { outpost: 120, barrier: 80 };
export const OUTPOST_SECONDS = 120;
/** So weit (Kacheln Weg) darf man von der Basis oder einem fertigen Außenposten aus bauen. */
export const OUTPOST_REACH = 60;
/** Kernstufe, ab der das erste, zweite, dritte Bauwerk erlaubt ist. */
export const OUTPOST_CORE = [1, 4, 7];
export const MAX_BARRIERS = 2;
