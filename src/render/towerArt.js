import { stagedKind } from './siteArt.js';
import { outsideStage } from './stages.js';

/** Bild einer Station (type: titanmine, collector) je Fraktion und Ausbaustufe. */
export const stationArt = (look, type, lvl) => stagedKind(look === 'aurora' ? type : `${type}-${look}`, outsideStage(lvl));

/**
 * Bild eines Straßenturms in siteArt.js, je Fraktion (look) und Ausbaustufe. Ohne Turm das erste.
 * Im Kampf öffnet er sich.
 */
export const towerArt = (look, tower, fighting = false) =>
  stagedKind(`tower-${look}${fighting ? '-open' : ''}`, outsideStage(tower?.lvl ?? 1));
