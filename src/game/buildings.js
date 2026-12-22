import { HIGH, LOW } from './balance.js';

export const MAX_LEVEL = 10;

/** Bauzeit in Sekunden für Stufe 1 bis 10. */
export const BUILD_SECONDS = [30, 90, 240, 600, 1500, 3600, 7200, 14400, 21600, 28800];

// "terrain": Geländearten, auf denen jede belegte Kachel liegen darf.
// "cost": Grundkosten in Legierung. "max": Höchstzahl-Faktor (Höchstzahl = max × (1 + Kern / 3)).
// "group": Reiter im Bau-Sheet, sobald es mehr als 9 Karten werden.
// "out"/"rate"/"use"/"factor": Erzeugung und Verbrauch je Stunde bei Stufe 1.
export const BUILDINGS = {
  core: { group: 'special', name: 'Kommandokern', letter: 'K', w: 2, h: 2, terrain: ['ground'], unique: true, cost: 60 },
  habitat: { group: 'supply', name: 'Wohnturm', letter: 'W', w: 1, h: 1, terrain: ['ground'], cost: 20, max: 2 },
  hydro: {
group: 'supply',
    name: 'Hydrokultur', letter: 'H', w: 2, h: 2, terrain: ['ground'], cost: 30, max: 1,
    out: 'food', rate: 36, use: { water: 30, energy: 6 }, factor: LOW,
  },
  recycler: {
group: 'supply',
    name: 'Wasserrecycler', letter: 'R', w: 1, h: 1, terrain: ['ground'], cost: 20, max: 1,
    out: 'water', rate: 60, use: { energy: 6 }, factor: LOW,
  },
  drill: {
group: 'industry',
    name: 'Kristallbohrer', letter: 'B', w: 1, h: 1, terrain: ['rock', 'crystal'], cost: 25, max: 2,
    out: 'crystal', rate: 30, use: { energy: 8 }, factor: HIGH,
  },
  smelter: {
group: 'industry',
    name: 'Nanoschmelze', letter: 'N', w: 2, h: 2, terrain: ['ground'], cost: 40, max: 1,
    out: 'alloy', rate: 30, use: { crystal: 60, energy: 40 }, factor: HIGH,
  },
  reactor: {
group: 'industry',
    name: 'Fusionsreaktor', letter: 'F', w: 2, h: 2, terrain: ['ground'], cost: 40, max: 1,
    out: 'energy', rate: 90, use: {}, factor: HIGH,
  },
  pump: { group: 'supply', name: 'Kühlpumpe', letter: 'P', w: 1, h: 1, terrain: ['water'], cost: 25 },
  fabricator: { group: 'industry', name: 'Fabrikator', letter: 'A', w: 2, h: 3, terrain: ['ground'], cost: 60 },
  coil: { group: 'industry', name: 'Überladungsspule', letter: 'U', w: 1, h: 2, terrain: ['ground'], cost: 40 },
  depot: { group: 'industry', name: 'Speicherdepot', letter: 'S', w: 2, h: 3, terrain: ['ground'], cost: 50 },
};

/** Bauzeit in Sekunden für den Schritt von Stufe lvl auf lvl + 1. Immer hierüber abfragen. */
export function buildSeconds(lvl) {
  return BUILD_SECONDS[lvl];
}

/** Die Gebäude, die man selbst setzen kann. Der Kommandokern steht von Anfang an. */
export const BUILDABLE = Object.keys(BUILDINGS).filter((type) => !BUILDINGS[type].unique);
