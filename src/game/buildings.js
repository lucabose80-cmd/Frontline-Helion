export const MAX_LEVEL = 10;

/** Bauzeit in Sekunden für Stufe 1 bis 10. */
export const BUILD_SECONDS = [30, 90, 240, 600, 1500, 3600, 7200, 14400, 21600, 28800];

// "terrain": Geländearten, auf denen jede belegte Kachel liegen darf.
export const BUILDINGS = {
  core: { name: 'Kommandokern', letter: 'K', w: 2, h: 2, terrain: ['ground'], unique: true },
  habitat: { name: 'Wohnturm', letter: 'W', w: 1, h: 1, terrain: ['ground'] },
  hydro: { name: 'Hydrokultur', letter: 'H', w: 2, h: 2, terrain: ['ground'] },
  recycler: { name: 'Wasserrecycler', letter: 'R', w: 1, h: 1, terrain: ['ground'] },
  drill: { name: 'Kristallbohrer', letter: 'B', w: 1, h: 1, terrain: ['rock', 'crystal'] },
  smelter: { name: 'Nanoschmelze', letter: 'N', w: 2, h: 2, terrain: ['ground'] },
  reactor: { name: 'Fusionsreaktor', letter: 'F', w: 2, h: 2, terrain: ['ground'] },
};

/** Die Gebäude, die man selbst setzen kann. Der Kommandokern steht von Anfang an. */
export const BUILDABLE = Object.keys(BUILDINGS).filter((type) => !BUILDINGS[type].unique);
