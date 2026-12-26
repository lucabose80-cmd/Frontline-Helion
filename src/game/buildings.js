import { HIGH, LOW } from './balance.js';
import { factionName } from './names.js';
import { teamMs } from './people.js';

export const MAX_LEVEL = 10;

/** Bauzeit in Sekunden für Stufe 1 bis 10. */
export const BUILD_SECONDS = [30, 90, 240, 600, 1500, 3600, 7200, 14400, 21600, 28800];

// "terrain": Geländearten, auf denen jede belegte Kachel liegen darf.
// "cost": Grundkosten in Legierung. "max": Höchstzahl-Faktor (Höchstzahl = max × (1 + Kern / 3)).
// "group": Reiter im Baumenü ('supply', 'industry', 'defense', 'army'), höchstens 9 Karten je Reiter.
// 'special' ist, was man nicht selbst setzt.
// "what": Wirkung in einem Satz fürs Baumenü.
// "how": Lage der Teile in Kurzform. "shy": Name mit Trennstelle für schmale Karten.
// "out"/"rate"/"use"/"factor": Erzeugung und Verbrauch je Stunde bei Stufe 1.
export const BUILDINGS = {
  core: { group: 'special', name: 'Kommandokern', letter: 'K', w: 2, h: 2, terrain: ['ground'], unique: true, cost: 60 },
  habitat: {
    what: 'Hier ziehen neue Leute ein. Mehr Leute bauen schneller, essen aber auch mit.',
    group: 'supply', name: 'Wohnturm', letter: 'W', w: 1, h: 1, terrain: ['ground'], cost: 20, max: 2,
  },
  // only: Gibt es nur, wo die Wirtschaft es führt (factions.js, economyOf).
  hive: {
    what: 'Platz für Drohnen. Freie Drohnen brüten neue aus.',
    group: 'supply', name: 'Drohnenstock', letter: 'D', w: 2, h: 2, terrain: ['ground'], cost: 20, max: 2, only: true,
  },
  hydro: {
    what: 'Macht Nahrung aus Wasser und Energie.',
    group: 'supply',
    name: 'Hydrokultur', letter: 'H', w: 2, h: 2, terrain: ['ground'], cost: 30, max: 1,
    out: 'food', rate: 36, use: { water: 30, energy: 6 }, factor: LOW,
  },
  recycler: {
    what: 'Gewinnt laufend Wasser für Hydrokultur und Leute.',
    group: 'supply',
    name: 'Wasserrecycler', letter: 'R', w: 1, h: 1, terrain: ['ground'], cost: 20, max: 1,
    out: 'water', rate: 60, use: { energy: 6 }, factor: LOW,
  },
  drill: {
    what: 'Fördert Kristall für die Schmelze. Auf einer Kristallader die Hälfte mehr.',
    group: 'industry',
    name: 'Kristallbohrer', letter: 'B', w: 1, h: 1, terrain: ['rock', 'crystal'], cost: 25, max: 2,
    out: 'crystal', rate: 30, use: { energy: 8 }, factor: HIGH,
  },
  smelter: {
    what: 'Macht aus Kristall Legierung für jeden Bau.',
    group: 'industry',
    name: 'Nanoschmelze', letter: 'N', w: 2, h: 2, terrain: ['ground'], cost: 40, max: 1,
    out: 'alloy', rate: 30, use: { crystal: 60, energy: 40 }, factor: HIGH,
  },
  reactor: {
    what: 'Liefert Energie für alle anderen Gebäude.',
    group: 'industry',
    name: 'Fusionsreaktor', letter: 'F', w: 2, h: 2, terrain: ['ground'], cost: 40, max: 1,
    out: 'energy', rate: 90, use: {}, factor: HIGH,
  },
  pump: {
    what: 'Kühlt Schmelzen direkt daneben. Sie machen mehr Legierung aus demselben Kristall.',
    group: 'supply', name: 'Kühlpumpe', letter: 'P', w: 1, h: 1, terrain: ['water'], cost: 25,
  },
  fabricator: {
    what: 'Der nächste Ausbau startet von selbst, auch wenn du weg bist.',
    group: 'industry', name: 'Fabrikator', letter: 'A', w: 2, h: 3, terrain: ['ground'], cost: 60,
  },
  coil: {
    what: 'Sammelt überschüssige Energie. Gezündet läuft die Produktion eine Weile dreifach.',
    group: 'industry', name: 'Überladungsspule', shy: 'Überladungs\u00adspule', letter: 'U', w: 1, h: 2, terrain: ['ground'], cost: 40, charges: true,
  },
  depot: {
    what: 'Mehr Lagerplatz für alle Rohstoffe.',
    group: 'industry', name: 'Speicherdepot', letter: 'S', w: 2, h: 3, terrain: ['ground'], cost: 50,
  },

  plasma: {
    what: 'Verteidigt die Hauptbasis. Am besten am Rand, wo der Weg der Streuner ankommt.',
    // power: so viele frühere 1 × 1-Türme steckt in einem. Die Höchstzahl ist entsprechend kleiner.
    group: 'defense', name: 'Plasmaturm', letter: 'X', w: 2, h: 2, terrain: ['ground'], cost: 120, max: 2, power: 3,
  },

  // where: 'outpost' gibt es nur in Außenposten, 'both' auch zu Hause. Der Leitstand begrenzt dort die Stufen der anderen.
  command: { group: 'special', name: 'Leitstand', letter: 'L', w: 2, h: 2, terrain: ['ground'], unique: true, cost: 100, where: 'outpost' },
  turret: {
    what: 'Schützt den Außenposten und deckt das Land ringsum.',
    group: 'defense', name: 'Geschützturm', letter: 'T', w: 2, h: 2, terrain: ['ground'], cost: 120, where: 'outpost', power: 2,
  },
  guard: {
    what: 'Wachen verteidigen den Ort, an dem sie wohnen.',
    group: 'defense', name: 'Wachstube', letter: 'V', w: 2, h: 2, terrain: ['ground'], cost: 60, where: 'both',
  },

  // Verschmolzene Gebäude. "of": aus welchen Teilen sie entstehen (Reihenfolge = Vorrang der Rezepte).
  // Man baut sie nicht, Kosten sind die Summe der Teile, Erzeugung und Verbrauch auch.
  arcology: {
    group: 'supply', name: 'Arkologie', letter: 'Y', w: 2, h: 2, terrain: ['ground'],
    of: { habitat: 4 },
    how: '4 im Quadrat',
    recipe: '4 Wohntürme im Quadrat werden zur Arkologie',
    action: 'Zur Arkologie verschmelzen',
  },
  megasmelter: {
    group: 'industry', name: 'Großschmelze', letter: 'G', w: 4, h: 2, terrain: ['ground'],
    of: { smelter: 2 }, role: 'smelter',
    out: 'alloy', rate: 60, use: { crystal: 120, energy: 80 }, factor: HIGH,
    how: '2 nebeneinander',
    recipe: '2 Nanoschmelzen nebeneinander werden zur Großschmelze',
    action: 'Zur Großschmelze verschmelzen',
  },
  plasmaplant: {
    group: 'industry', name: 'Plasmakraftwerk', letter: 'Z', w: 3, h: 2, terrain: ['ground'],
    of: { reactor: 1, coil: 1 }, role: 'reactor', charges: true,
    out: 'energy', rate: 90, use: {}, factor: HIGH,
    how: 'Nebeneinander',
    recipe: 'Reaktor und Spule nebeneinander werden zum Plasmakraftwerk',
    action: 'Zum Plasmakraftwerk verschmelzen',
  },
};

/** Verschmelzen dauert halb so lang wie der Ausbau, der die Teile auf ihre Stufe gebracht hat. */
export function mergeSeconds(lvl) {
  return BUILD_SECONDS[lvl - 1] / 2;
}

/** Ganze Dauer des laufenden Auftrags an einem Gebäude, draußen samt Anmarsch des Trupps (march). */
export function jobSeconds(building) {
  // buildMs hält die beim Start festgelegte Dauer (Truppgröße, Anmarsch).
  if (building.buildMs) return building.buildMs / 1000;
  return (building.march ?? 0) + (building.merging ? mergeSeconds(building.lvl) : buildSeconds(building.lvl));
}

/** Name eines Gebäudes, mit look so, wie es bei dieser Fraktion heißt. Immer hierüber abfragen. */
export function buildingName(type, look) {
  return factionName(look, type) ?? BUILDINGS[type].name;
}

/** Woraus ein Kombi-Gebäude entsteht, in einem Satz ohne Punkt. */
export function recipeText(type, look) {
  const { of, how, recipe } = BUILDINGS[type];
  if (![type, ...Object.keys(of)].some((id) => factionName(look, id))) return recipe;
  const parts = Object.entries(of).map(([id, n]) => (n > 1 ? `${n} × ` : '') + buildingName(id, look));
  return `${buildingName(type, look)}: ${parts.join(' und ')}, ${how.replace(/^\d+ /, '').replace('Neben', 'neben')}`;
}

/** Als was ein Gebäude in der Wirtschaft zählt: Die Großschmelze ist eine Schmelze. */
export function roleOf(type) {
  return BUILDINGS[type].role ?? type;
}

/** Die verschmolzenen Typen in der Reihenfolge der Rezepte. */
export const RECIPES = Object.keys(BUILDINGS).filter((type) => BUILDINGS[type].of);

/** Bauzeit in Sekunden für den Schritt von Stufe lvl auf lvl + 1. Immer hierüber abfragen. */
export function buildSeconds(lvl) {
  return BUILD_SECONDS[lvl];
}

/** Wann ein Ausbau fertig ist, der bei time beginnt. Immer hierüber abfragen. */
export function upgradeEnd(state, building, time) {
  return time + teamMs(state, buildSeconds(building.lvl));
}

/** Die Gebäude, die man selbst setzen kann. Der Kommandokern steht von Anfang an. */
export const BUILDABLE = Object.keys(BUILDINGS).filter(
  (type) => !BUILDINGS[type].unique && !BUILDINGS[type].of && !BUILDINGS[type].only && BUILDINGS[type].where !== 'outpost',
);
/** Was man in einem Außenposten setzen kann. */
export const OUTPOST_BUILDABLE = Object.keys(BUILDINGS).filter(
  (type) => BUILDINGS[type].where && !BUILDINGS[type].unique,
);
