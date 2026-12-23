import { BUILDINGS } from '../game/buildings.js';

// Ab welcher Ausbaustufe sich das Aussehen ändert. Gilt für alles, was Stufen hat, auch für
// Kombi-Gebäude: In der Basis (Stufe 1 bis 10) gibt es vier Bilder, draußen (Stufe 1 bis 5) drei.
const BASE = [4, 7, 10];
const OUTSIDE = [3, 5];

const count = (steps, lvl) => steps.filter((step) => lvl >= step).length;

/** Welche Stufen draußen gelten: Außenposten, Straßentürme und Stationen. */
const stepsOf = (type) => (BUILDINGS[type].where === 'outpost' ? OUTSIDE : BASE);

/** Nummer des Bildes ab 0. Baustellen (Stufe 0) zeigen schon das erste. */
export const buildingStage = (type, lvl) => count(stepsOf(type), lvl);
export const outsideStage = (lvl) => count(OUTSIDE, lvl);
/** Wie viele Bilder ein Gebäude hat. */
export const stageCount = (type) => stepsOf(type).length + 1;
/** Ab welcher Stufe das nächste neue Bild kommt, null auf der letzten. */
export const nextLook = (type, lvl) => stepsOf(type).find((step) => step > lvl) ?? null;
