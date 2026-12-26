// Was die Fraktionen draußen anders machen. Alle Unterschiede stehen hier, der Rest des Spiels fragt nur
// diese Werte ab und nie nach dem Namen einer Fraktion (ein Test prüft das). Plan: FRAKTIONEN-PLAN.md.

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

/**
 * Arten von Sonden. seconds je Kachel und Schritt, sight in Kacheln, drones nebeneinander mit gap Kacheln
 * Abstand, endurance: so viele Treffer hält jede aus. shot: Schussweite der Gegner als [Faktor, Zuschlag].
 * stay: so lange bleibt sie stehen. start und tile: Energie, rebuild: Ersatz je verlorener Drohne in ms.
 * leap: Sprung in Kacheln, einmal je Flug. fall: Sie fliegt nicht, sondern fällt so viele ms lang auf schon
 * gesehenes Land, gräbt sich ein (Patrouillen bemerken sie nicht) und kommt nie zurück.
 */
const PROBE = { drones: 1, gap: 0, endurance: 6, shot: [1, 0], tile: 2, leap: 0, fall: 0 };
export const PROBES = {
  // Vor den eigenen Sonden je Fraktion gestartet (Spielstand 16).
  scout: { ...PROBE, seconds: 3, sight: 6, stay: 8 * HOUR, start: 40, rebuild: 10 * MINUTE },
  light: { ...PROBE, seconds: 2, sight: 6, shot: [1, 1], stay: 2 * HOUR, start: 50, rebuild: 10 * MINUTE, leap: 12 },
  pair: { ...PROBE, seconds: 3, sight: 4, drones: 2, gap: 8, endurance: 3, stay: 8 * HOUR, start: 40, rebuild: 3 * MINUTE },
  shadow: { ...PROBE, seconds: 4, sight: 5, endurance: 4, shot: [0.5, 0], stay: 24 * HOUR, start: 40, rebuild: 20 * MINUTE },
  drop: { ...PROBE, seconds: 3, sight: 10, endurance: 12, stay: 12 * HOUR, start: 100, tile: 0, rebuild: 20 * MINUTE, fall: 10000 },
};

/**
 * gun: So kämpfen Straßen- und Geschütztürme (guns.js), range in Kacheln.
 * solo: So viel mehr als üblich (WAVES) schafft ein einzelner Turm oder Trupp von einer Welle.
 * guard: So kämpfen die Wachen. from: 'guard' (Wachstube) oder 'command' (ohne Wachstube, vom Leitstand aus),
 *   stretch: Länge der Streife als Vielfaches, 0 = die ganze Straße. use: Verbrauch je Stunde auf Stufe 1.
 * towers: Höchstzahl der Türme als Vielfaches, towerCost je Rohstoff ebenso, towerEnergy je Stunde und Turm.
 * road: Legierung je Kachel, Sekunden je Kachel, guard = Stärke, die sie Angreifern abzieht, reach = so weit
 *   dürfen Nester entfernt sein, pause = Abstand der Überfälle als Vielfaches (auch an der Hauptbasis), cut = Dauer einer Unterbrechung, haul = Lieferung, speed = Tempo eigener Leute,
 *   energy je Stunde und Kachel, crew: braucht sie einen Bautrupp?
 * repair: crew = Reparatur belegt einen Trupp, heal = Tempo, mit dem Schäden von selbst heilen.
 * probe: Art der Sonden (PROBES).
 * merge: Eigene Wirkung der Kombi-Gebäude, jede gibt es nur bei einer Fraktion (MERGES in balance.js, economy.js, people.js, homeguard.js).
 * sortie: Kann die Wache ein Nest angreifen, bevor es losschlägt (sortie.js)?
 * lure: So große Rudel lockt die Hauptbasis an, passend zur Kraft der Türme zu Hause.
 * terrain: Wie Fels und Wasser in Basis und Außenposten verschwinden (clearing.js): 'slice' Feld von 2 × 2,
 *   'harvest' Drohnen ohne Trupp bringen Ertrag, 'hide' Versteck auf geräumtem Grund, 'perch' Türme auf Fels.
 * stations: Stationen mehr, outpostCost: Gründungskosten als Vielfaches.
 */
const RULES = {
  // Militär: wenige starke Türme, die Wachen greifen selbst an, schnelle Wege.
  aurora: {
    solo: 1.5,
    gun: { kind: 'beam', range: 6 },
    guard: { kind: 'charge', range: 6, from: 'guard', stretch: 1, use: { food: 10 } },
    towers: 0.5,
    towerCost: { alloy: 5 / 3, titan: 1.75 },
    towerEnergy: 4,
    road: { cost: { ground: 5, ruin: 5, rock: 10, crystal: 10, water: 20 }, seconds: 1, guard: 5, reach: 20, pause: 1, cut: 1, haul: 1, speed: 2, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    probe: 'light',
    merge: { arcology: 'thrift', megasmelter: 'burst', plasmaplant: 'surge' },
    sortie: true,
    lure: 1.5,
    stations: 0,
    outpostCost: 1,
    terrain: { kind: 'slice', price: 1, energy: 40 },
  },
  // Rohstoffe und Ausbreitung: billig und schnell überall hin, dafür verwundbar.
  ferron: {
    solo: 1,
    gun: { kind: 'swarm', range: 8 },
    guard: { kind: 'drones', range: 4, from: 'command', stretch: 0, use: { energy: 6 } },
    towers: 1.5,
    towerCost: { alloy: 2 / 3, titan: 0.5 },
    towerEnergy: 0,
    road: { cost: { ground: 3, ruin: 3, rock: 3, crystal: 3, water: 3 }, seconds: 0.5, guard: 0, reach: 20, pause: 1, cut: 0.5, haul: 1, speed: 1, energy: 0.1, crew: false },
    repair: { crew: false, heal: 2 },
    probe: 'pair',
    merge: { arcology: 'shifts', megasmelter: 'afterglow', plasmaplant: 'auto' },
    sortie: false,
    lure: 1,
    stations: 1,
    outpostCost: 0.75,
    terrain: { kind: 'harvest', price: 0.5, column: 4, yield: { rock: ['crystal', 15], water: ['water', 30] } },
  },
  // Verstecken: Nester finden die Straßen schlechter, Türme schlagen aus dem Hinterhalt zu und noch einmal schwach von hinten.
  vanta: {
    solo: 1,
    gun: { kind: 'backstab', range: 4 },
    guard: { kind: 'ambush', range: 2, from: 'guard', stretch: 2, use: { food: 10 } },
    towers: 1,
    towerCost: { alloy: 1, titan: 1 },
    towerEnergy: 0,
    road: { cost: { ground: 4, ruin: 4, rock: 6, crystal: 6, water: 16 }, seconds: 1, guard: 0, reach: 14, pause: 4 / 3, cut: 1.5, haul: 0.9, speed: 1, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    probe: 'shadow',
    merge: { arcology: 'welcome', megasmelter: 'tapped', plasmaplant: 'siphon' },
    sortie: false,
    lure: 0.6,
    stations: 0,
    outpostCost: 1,
    terrain: { kind: 'hide', price: 1 },
  },
  // Einbunkern: viele schwere Bunker, Schildträger schützen sie, die Straße ist teuer und am sichersten.
  kael: {
    solo: 1,
    gun: { kind: 'shell', range: 6 },
    guard: { kind: 'shield', range: 6, from: 'guard', stretch: 1, use: { food: 10 } },
    towers: 1.5,
    towerCost: { alloy: 4 / 3, titan: 1.5 },
    towerEnergy: 0,
    road: { cost: { ground: 7, ruin: 7, rock: 14, crystal: 14, water: 28 }, seconds: 1.5, guard: 10, reach: 20, pause: 1, cut: 1, haul: 1, speed: 1, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    probe: 'drop',
    merge: { arcology: 'militia', megasmelter: 'streak', plasmaplant: 'double' },
    sortie: false,
    lure: 1.8,
    stations: 0,
    outpostCost: 1,
    terrain: { kind: 'perch', price: 1 },
  },
};

/**
 * Wirtschaft. Gemeinsam für alle, solange man die eigene Basis spielt. In der Probekolonie (state.trial,
 * nur Test-Modus) hat eine Fraktion ihre eigene, siehe FRAKTIONEN-PLAN.md Abschnitte 9 und 13.
 * without: Gebäude, die es nicht gibt. own: eigene. limits: Höchstzahl als Vielfaches. energyUse: Verbrauch
 * der Betriebe als Vielfaches. buildTime: fester Faktor auf alle Bauzeiten (sonst nach Truppgröße).
 * staff: 'people' oder 'drones' (swarm.js). lacks: Ressourcen, die es nicht gibt. coreMax: höchster Kern.
 * touch: Neubauten müssen ein Gebäude berühren, außer touchFree. start: Vorrat und Bestand zu Beginn.
 */
const SHARED_ECONOMY = { without: [], own: [], limits: {}, energyUse: 1, buildTime: null, staff: 'people', lacks: [], coreMax: null, touch: false, touchFree: [], start: null };
const TRIAL_ECONOMY = {
  ferron: {
    ...SHARED_ECONOMY,
    without: ['habitat', 'hydro', 'recycler', 'fabricator'],
    own: ['hive'],
    limits: { reactor: 2 },
    energyUse: 2,
    buildTime: 1.3,
    staff: 'drones',
    lacks: ['food', 'water'],
    coreMax: 5,
    touch: true,
    touchFree: ['drill'],
    start: { alloy: 240, staff: 4, buildings: ['hive'] },
  },
};
/** Die Fraktion, für die es die Probekolonie gibt. */
export const TRIAL_FACTION = Object.keys(TRIAL_ECONOMY)[0];
export const economyOf = (state) => (state?.trial && TRIAL_ECONOMY[state.faction]) || SHARED_ECONOMY;

export const FACTION_IDS = Object.keys(RULES);

/** Die Regeln der eigenen Fraktion. */
export const rulesOf = (state) => RULES[state.faction];
/** Die Art der Sonden, die man jetzt startet. */
export const probeType = (state) => PROBES[rulesOf(state).probe];
