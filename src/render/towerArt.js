import { stagedKind } from './siteArt.js';
import { outsideStage } from './stages.js';

/** Bild eines Straßenturms in siteArt.js, je Fraktion (look) und Ausbaustufe. Ohne Turm das erste. */
export const towerArt = (look, tower) => stagedKind(`tower-${look}`, outsideStage(tower?.lvl ?? 1));
