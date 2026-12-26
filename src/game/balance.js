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
  titan: 0,
  helium: 0,
};

// Die Leute der Basis (people.js): Sie bauen alle selbst, essen und trinken.

/** Zusätzliche Wohnplätze eines Wohnturms je Stufe. */
export const HABITAT_ROOM = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
/** Wohnplätze (und Leute) mit Kern 1 ohne Wohntürme. */
export const START_STAFF = 6;
/** So viele Minuten dauert es, bis jemand in einen freien Platz zieht. */
export const ARRIVAL_MIN_BASE = 10;
/** [Leute je Trupp, Faktor auf die Bauzeit], dazwischen linear, darüber der letzte Wert. */
export const TEAM_TIME = [[2, 2], [6, 1.6], [10, 1.3], [16, 1], [24, 0.8], [32, 0.65], [40, 0.55]];
/** Bei Hunger oder Durst dauern neue Bauten so viel länger. */
export const HUNGRY_TIME = 1.5;
/** Truppgröße und Hunger zusammen verlängern höchstens so weit. */
export const TIME_MAX = 2.5;
/** Verbrauch je Kopf und Stunde. */
export const FOOD_HEAD = 4;
export const WATER_HEAD = 2;
/** Bewohner einer Arkologie essen nur diesen Anteil. */
export const ARCOLOGY_FOOD = 0.75;

// Probekolonie mit Drohnen (swarm.js).

/** Drohnenplätze ohne Stock und je Stock nach Stufe. */
export const SWARM_BASE_ROOM = 4;
export const HIVE_ROOM = [0, 6, 8, 10, 12, 14, 17, 20, 23, 26, 30];
/** So viele Drohnen bindet jeder laufende Bauauftrag. */
export const DRONES_PER_JOB = 2;
/** Bis hierhin brütet jede freie Drohne selbst, darüber zählt die Grundrate. */
export const SWARM_SMALL = 16;
/** Neue Drohnen je Stunde: je freier Drohne unter SWARM_SMALL (eine in 2 Minuten). */
export const HATCH_PER_FREE = 30;
/** Grundrate je Stunde, dazu je freier Drohne. Darunter fällt die Brut nie, auch ganz ohne freie Drohne. */
export const HATCH_BASE = 2;
export const HATCH_PER_FREE_BIG = 0.25;
/** Legierung je neuer Drohne. */
export const DRONE_COST = 15;

// Fundstellen, Stationen und Straßen draußen auf der Karte.

/** Titan, das der Kommandokern zusätzlich kostet. Index = jetzige Stufe (Stufe 5 auf 6: 100). */
export const CORE_TITAN = [0, 0, 0, 0, 0, 100, 200, 350, 550, 800];
/** Lagergrenze für Titan und Helium je Kernstufe. */
export const OUTER_CAP_PER_CORE = 100;
export const STATION_CORE = [3, 5]; // Kernstufe, ab der es eine, zwei Stationen gibt
export const STATION_COST = 200;
export const STATION_UPGRADE_COST = 80;
export const STATION_SECONDS = 300;
export const STATION_MAX_LEVEL = 5;
/** Ertrag je Stunde auf Stufe 1. */
export const STATION_RATE = { titan: 3, helium: 4 };
export const RICH_FACTOR = 2;
/** Energie je Stunde auf Stufe 1, aus dem Hauptlager. */
export const STATION_ENERGY = 8;
/** Straßenstufen 1 bis 3: nötiger Kern, Preis je Kachel als Vielfaches der Straßenkosten (factions.js), Bauzeit je Kachel. */
export const ROAD_CORE = [1, 5, 8];
export const PAVE_COST = [1, 2, 4];
export const PAVE_SECONDS_PER_TILE = [1, 3, 6];
/** So lange dauern Unterbrechung, Heilen und Reparatur je Straßenstufe, verglichen mit Stufe 1. */
export const ROAD_REPAIR = [1, 0.75, 0.5];
export const ROAD_MAX_POINTS = 8;
/** Anmarsch des Bautrupps: etwa 1 s je Kachel. */
export const MARCH_MIN = 10;
export const MARCH_MAX = 90;
export const STATION_SIGHT = 5;
export const ROAD_SIGHT = 2;
/** Nachtbetrieb: so lange läuft die Basis über die 8 Stunden hinaus, solange Helium da ist. */
export const NIGHT_MS = 4 * HOUR_MS;
export const NIGHT_HELIUM_PER_HOUR = 5;
/** Fernsonde: doppelte Reichweite für Helium. */
export const FAR_PROBE_HELIUM = 20;
export const FAR_PROBE_FACTOR = 2;

// Kühlpumpe, Fabrikator und Überladungsspule. Index = Stufe, 0 = im Bau.

/** Kernstufe, ab der ein Typ gebaut werden kann. Fehlt ein Typ: ab Kern 1. */
export const MIN_CORE = { pump: 2, fabricator: 3, coil: 4, arcology: 3, megasmelter: 3, plasmaplant: 4, plasma: 4, guard: 4 };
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
// Stoßbetrieb: auf Tipp eine Zeit lang mehr Ertrag, dann Pause (gezählt ab dem Tipp).
export const BURST_BONUS = 0.35;
export const BURST_MS = 2 * HOUR_MS;
export const BURST_EVERY_MS = 12 * HOUR_MS;
/** Nachglühen: So lange läuft sie höchstens ohne Kristall und Energie weiter, und so viel Glut sammelt sie im Betrieb. */
export const GLOW_MS = 4 * HOUR_MS;
export const GLOW_GAIN = 0.15;
/** Abzweigung: Kristall je überschüssiger Energie bei voller Ladung. */
export const SIPHON = 0.25;
/** Unterschlupf: So viel schneller ziehen Leute zu. */
export const WELCOME_SPEED = 2;
/** Schichtbetrieb: Faktor auf jede Bauzeit. */
export const SHIFT_TIME = 0.9;
/** Angezapfter Strom: So viel ihrer Energie braucht die Großschmelze noch. */
export const TAPPED_USE = 0.5;
/** Überspannung: So viel stärker kämpft die Hauptbasis während einer Zündung. */
export const SURGE = 1.5;

// Sonden fliegen selbst gesteckte Wege und decken auf, was sie dabei sehen. Werte je Art: PROBES in factions.js.
export const PROBE_CORE = [1, 4, 7]; // Kernstufe, ab der es 1, 2, 3 Sonden gibt
export const PROBE_RANGE = 60; // Kacheln je Befehl
export const PROBE_RANGE_PER_CORE = 15;
export const PROBE_MAX_POINTS = 8;
export const BASE_SIGHT = 10;
/** So lange bleibt die Absturzstelle markiert. */
export const LOSS_MS = 24 * HOUR_MS;
/** Schussweiten in Kacheln. */
export const SHOOT_RANGE = { position: 5, boss: 5, ai: 4, patrol: 4 };
/** Sekunden je Kachel, die eine Patrouille der Kreaturen braucht. */
export const PATROL_SECONDS_PER_TILE = 45;
/** Der Boss: Sekunden je Kachel und Rast an jedem seiner Plätze. */
export const BOSS_SECONDS_PER_TILE = 12;
export const BOSS_REST_MS = 4 * 60000;

// Außenposten: kleine Verteidigungsanlagen in neutralen Sektoren.

/** Kernstufe, ab der es einen, zwei, drei Außenposten gibt. */
export const OUTPOST_CORE = [5, 7, 9];
/** Höchste Stufe des Leitstands je Zahl der freigeschalteten Außenposten. */
export const COMMAND_MAX = [3, 3, 4, 5];
/** Gründungskosten für den ersten, zweiten, dritten. */
export const OUTPOST_COST = [
  { alloy: 2500, titan: 150 },
  { alloy: 5000, titan: 300 },
  { alloy: 9000, titan: 600 },
];
export const OUTPOST_SIZE = 8;
export const OUTPOST_SECONDS = 600;
export const OUTPOST_MIN_GROUND = 40;
/** Abstand zu Zielen, Fundstellen und Fremdem in Kacheln. */
export const OUTPOST_GAP = 2;
export const OUTPOST_SIGHT = 8;
/** Verbrauch je Stunde auf Stufe 1, aus dem Hauptlager. Den der Wachen nennt factions.js. */
export const OUTPOST_USE = { turret: { energy: 12 }, plasma: { energy: 18 } };
/** Ohne Wachstube starten die Wachen zu Hause vom Kern, so viele Stufen unter ihm. */
export const CORE_GUARD_LESS = 2;
/** Versorgung in Prozent: so weit sinkt sie, so schnell steigt und fällt sie je Stunde. */
export const SUPPLY_MIN = 25;
export const SUPPLY_UP = 60;
export const SUPPLY_DOWN = 15;

// Überfälle der Streuner und Straßentürme.

export const RAID_CORE = 5; // Kernstufe, ab der Nester angreifen
/** Abstand zwischen zwei Überfällen desselben Nests. */
export const RAID_MS = 6 * HOUR_MS;
/** So lange bleibt ein neu bedrohtes Netz mindestens in Ruhe. */
export const RAID_NOTICE_MS = 30 * 60000;
/** Ruhe nach der Übernahme eines älteren Stands. */
export const RAID_PEACE_MS = 24 * HOUR_MS;
/** So lange vor der Ankunft warnt das Spiel, auch wenn das Nest unbekannt ist. */
export const RAID_WARN_MS = 30 * 60000;
/** So viele Überfälle lassen sich noch einmal abspielen. */
export const RAID_LOG = 6;
/** So lange bleibt ein Rückblick liegen, den man nicht ansieht. */
export const REPLAY_KEEP_MS = 24 * HOUR_MS;
export const RAID_SECONDS_PER_TILE = 4;
export const RAID_STRENGTH_PER_CORE = 10;
/** Angriffe auf die Hauptbasis: Abstand, Ruhe vor dem ersten und Grundstärke mal Kernstufe im Quadrat (Zahl und Stufe der Türme wachsen beide mit). */
export const HOME_RAID_MS = 12 * HOUR_MS;
export const HOME_NOTICE_MS = 24 * HOUR_MS;
export const HOME_STRENGTH = 8;
/** Legierung, die ein Durchbruch der Hauptbasis raubt, mal Kernstufe im Quadrat, Welle und Anteil der Überlebenden. */
export const HOME_THEFT = 24;
/** Nie mehr als dieser Anteil des Lagers. */
export const HOME_THEFT_MAX = 0.25;
/** So viele Gebäude der Hauptbasis beschädigt ein Durchbruch, je Welle, höchstens so weit entfernt. */
export const HOME_HITS = [2, 5, 8];
export const HOME_REACH = 8;
/** So lange ist eine getroffene Straßenkachel oder Station unterbrochen. */
export const CUT_MS = 20 * 60000;
/** So lange bleibt die Spur eines Treffers sichtbar. */
export const SCAR_MS = 24 * HOUR_MS;
/** So viele Punkte Versorgung verliert ein getroffener Außenposten, mal der Wucht der Welle. */
export const RAID_SUPPLY_LOSS = 10;
/**
 * Wellen: share Anteil der Grundstärke, size Streuner, force Wucht der Schäden, hits so viele Bauwerke
 * trifft ein Durchbruch, elite besondere Gegner darunter (Regeln je Art: nests.js), solo Anteil der Welle, den ein einzelner Verteidiger höchstens schafft (1: alles).
 */
export const WAVES = [
  { name: 'Spähtrupp', share: 0.7, size: 6, force: 0.7, hits: 1, solo: 1 },
  { name: 'Rudel', share: 1.1, size: 16, force: 1, hits: 2, solo: 0.6 },
  { name: 'Horde', share: 1.7, size: 30, elite: 4, force: 1.4, hits: 3, solo: 0.4 },
];
/** In dieser Folge schickt jedes Nest seine Wellen (Nummern in WAVES). */
export const WAVE_ORDER = [1, 0, 1, 2];
/** So lange braucht ein Nest, bis es nach einem Aufbruch wieder voll ist. */
export const NEST_FILL_MS = 5 * HOUR_MS;
/** Bricht aus einem eben geleerten Nest das nächste Rudel auf, fehlt ihm bis zu diesem Anteil. */
export const NEST_WEAK = 0.4;
/** So viel mehr nimmt ein Gegenschlag einem leeren Nest ab. */
export const NEST_BARE = 0.5;
/** Je Station und Außenposten kommen mehr Streuner, bis zu dieser Grenze. */
export const RAID_GROWTH = 0.04;
export const RAID_GROWTH_MAX = 0.4;
/** So weit speien Streuner, in Kacheln. Nur in diesem Abstand nehmen Türme Schaden. */
export const SPIT_RANGE = 3;
/** So nah an der Durchbruchstelle muss stehen, was außer dem Ziel getroffen wird. */
export const HIT_REACH = 5;
// Zustand der Bauwerke (condition.js, repairs.js).

/** Unter diesen Prozentwerten ist etwas angeschlagen, beschädigt, schwer beschädigt. */
export const STAGE_FROM = [75, 50, 25];
/** Leistung je Schadensstufe. */
export const STAGE_OUTPUT = [1, 0.9, 0.8, 0.6];
/** Schaden am Ziel eines Durchbruchs: fest, dazu je nach durchgekommenem Anteil der Stärke. */
export const HIT_BASE = 15;
export const HIT_REST = 35;
/** Schaden an jedem Turm, an den sie herankamen: abgewehrt und durchgebrochen. */
export const GUN_HIT = [15, 25];
export const HEAL_PER_HOUR = 5;
/** So viel Versorgung brauchen Türme und Außenposten, um von selbst zu heilen. */
export const HEAL_SUPPLY = 50;
/** Reparatur durch einen Trupp: Sekunden je angefangene 10 fehlende Punkte. */
export const REPAIR_SECONDS = 60;
export const REPAIR_MAX_SECONDS = 600;
/** Unter diesen Prozentwerten sieht man etwas an, dass es schlecht versorgt ist. */
export const SUPPLY_LOW = [75, 50];

export const TOWER_COST = { alloy: 150, titan: 20 };
/** Ausbau auf Stufe 2 bis 5: Kosten mal TOWER_COST, Bauzeit in Sekunden. Index = heutige Stufe. */
export const TOWER_UPGRADE = [1, 2, 4, 7, 12];
export const TOWER_SECONDS = [120, 240, 480, 900, 1800];
export const TOWER_MAX_LEVEL = 5;
/** So weit darf ein Straßenturm neben Straße oder Station stehen. */
export const TOWER_GAP = 2;
/** Kernstufe minus diesen Wert ist die Höchstzahl der Straßentürme. */
export const TOWER_CORE_OFFSET = 3;
export const TOWER_SIGHT = 6;
/** Streife: gedeckte Straßenkacheln ab dem Außenposten auf Stufe 1 und je weiterer Stufe. */
export const PATROL_TILES = 12;
export const PATROL_TILES_PER_LEVEL = 4;
/** Umschalten zwischen Posten und Streife. */
export const DUTY_MS = 5 * 60000;
/** Gegenschlag: So lange braucht die Wache zum Nest und noch einmal zurück, und so oft kann jede los. */
export const SORTIE_MS = 15 * 60000;
export const SORTIE_EVERY_MS = 12 * HOUR_MS;

// Felsen räumen und Wasser zuschütten (clearing.js): Legierung je Kachel mal Kernstufe, Grundzeit in Sekunden.
export const CLEAR_COST = { rock: 30, water: 60 };
export const CLEAR_SECONDS = { rock: 300, water: 600 };
/** So viel bleibt zu Hause immer: Kacheln für Bohrer und Plätze für Pumpen neben einer Schmelze. */
export const RESERVE_ROCK = 8;
export const RESERVE_PUMPS = 2;
/** Kacheln je Ort, die sich verstecken lassen, ab Kernstufe HIDE_TILES_CORE mehr. */
export const HIDE_TILES = [4, 8];
export const HIDE_TILES_CORE = 6;
/** So viel weiter schießt ein Turm, der auf Fels steht. */
export const PERCH_RANGE = 1;
