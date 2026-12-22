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
