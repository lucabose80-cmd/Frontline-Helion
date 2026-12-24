// Was die Fraktionen draußen anders machen. Alle Unterschiede stehen hier, der Rest des Spiels fragt nur
// diese Werte ab und nie nach dem Namen einer Fraktion (ein Test prüft das). Plan: FRAKTIONEN-PLAN.md.

/**
 * gun: So kämpfen Straßen- und Geschütztürme (guns.js), range in Kacheln.
 * solo: So viel mehr als üblich (WAVES) schafft ein einzelner Turm oder Trupp von einer Welle.
 * guard: So kämpfen die Wachen. from: 'guard' (Wachstube) oder 'command' (ohne Wachstube, vom Leitstand aus),
 *   stretch: Länge der Streife als Vielfaches, 0 = die ganze Straße. use: Verbrauch je Stunde auf Stufe 1.
 * towers: Höchstzahl der Türme als Vielfaches, towerCost je Rohstoff ebenso, towerEnergy je Stunde und Turm.
 * road: Legierung je Kachel, Sekunden je Kachel, guard = Stärke, die sie Angreifern abzieht, reach = so weit
 *   dürfen Nester entfernt sein, cut = Dauer einer Unterbrechung, haul = Lieferung, speed = Tempo eigener Leute,
 *   energy je Stunde und Kachel, crew: braucht sie einen Bautrupp?
 * repair: crew = Reparatur belegt einen Trupp, heal = Tempo, mit dem Schäden von selbst heilen.
 * militia: Kämpfen die Bewohner der Arkologie mit, wenn die Hauptbasis angegriffen wird?
 * lure: So große Rudel lockt die Hauptbasis an, passend zur Kraft der Türme zu Hause.
 * stations: Stationen mehr, outpostCost: Gründungskosten als Vielfaches, loot: Beute je abgewehrtem Überfall
 *   und Kernstufe.
 */
const RULES = {
  // Militär: wenige starke Türme, die Wachen greifen selbst an, schnelle Wege und Beute nach jedem Sieg.
  aurora: {
    solo: 1.5,
    gun: { kind: 'beam', range: 6 },
    guard: { kind: 'charge', range: 6, from: 'guard', stretch: 1, use: { food: 10 } },
    towers: 0.5,
    towerCost: { alloy: 5 / 3, titan: 1.75 },
    towerEnergy: 4,
    road: { cost: { ground: 5, ruin: 5, rock: 10, crystal: 10, water: 20 }, seconds: 1, guard: 5, reach: 20, cut: 1, haul: 1, speed: 2, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    militia: false,
    lure: 1.5,
    stations: 0,
    outpostCost: 1,
    loot: { alloy: 20, titan: 0.4 },
  },
  // Rohstoffe und Ausbreitung: billig und schnell überall hin, dafür verwundbar.
  ferron: {
    solo: 1,
    gun: { kind: 'swarm', range: 8 },
    guard: { kind: 'drones', range: 4, from: 'command', stretch: 0, use: { energy: 6 } },
    towers: 1.5,
    towerCost: { alloy: 2 / 3, titan: 0.5 },
    towerEnergy: 0,
    road: { cost: { ground: 3, ruin: 3, rock: 3, crystal: 3, water: 3 }, seconds: 0.5, guard: 0, reach: 20, cut: 0.5, haul: 1, speed: 1, energy: 0.1, crew: false },
    repair: { crew: false, heal: 2 },
    militia: false,
    lure: 1,
    stations: 1,
    outpostCost: 0.75,
    loot: null,
  },
  // Verstecken: Nester finden die Straßen schlechter, Türme schlagen einmal aus dem Hinterhalt zu.
  vanta: {
    solo: 1,
    gun: { kind: 'ambush', range: 4 },
    guard: { kind: 'ambush', range: 2, from: 'guard', stretch: 2, use: { food: 10 } },
    towers: 1,
    towerCost: { alloy: 1, titan: 1 },
    towerEnergy: 0,
    road: { cost: { ground: 4, ruin: 4, rock: 6, crystal: 6, water: 16 }, seconds: 1, guard: 0, reach: 14, cut: 1.5, haul: 0.9, speed: 1, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    militia: false,
    lure: 0.6,
    stations: 0,
    outpostCost: 1,
    loot: null,
  },
  // Einbunkern: viele schwere Bunker, Schildträger schützen sie, die Straße ist teuer und am sichersten.
  kael: {
    solo: 1,
    gun: { kind: 'shell', range: 6 },
    guard: { kind: 'shield', range: 6, from: 'guard', stretch: 1, use: { food: 10 } },
    towers: 1.5,
    towerCost: { alloy: 4 / 3, titan: 1.5 },
    towerEnergy: 0,
    road: { cost: { ground: 7, ruin: 7, rock: 14, crystal: 14, water: 28 }, seconds: 1.5, guard: 10, reach: 20, cut: 1, haul: 1, speed: 1, energy: 0, crew: true },
    repair: { crew: true, heal: 1 },
    militia: true,
    lure: 1.8,
    stations: 0,
    outpostCost: 1,
    loot: null,
  },
};

export const FACTION_IDS = Object.keys(RULES);

/** Die Regeln der eigenen Fraktion. */
export const rulesOf = (state) => RULES[state.faction];
