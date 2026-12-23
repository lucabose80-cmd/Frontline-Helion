import { FERRON } from './factions/ferron.js';
import { KAEL } from './factions/kael.js';
import { sheet } from './factions/sheet.js';
import { VANTA } from './factions/vanta.js';

// Gebäudebilder für Ferron, Vanta und Kael, je Ausbaustufe (stage ab 0). Jede Fraktion hat einen eigenen
// Umriss: Ferron Sechsecke und Körbe auf Beinen, Vanta niedrig und schräg, Kael eckig und gestapelt.
// Die Farbe der Aufgabe bleibt überall gleich (orange Glut für Legierung, gelb für Energie, violett für
// Kristall, grün für Nahrung, blau für Wasser). Aurora steht in buildingArt.js.

const FACTION_ART = { ferron: FERRON, vanta: VANTA, kael: KAEL };

/** Zellen (Farbe oder null) eines Gebäudebilds, null ohne eigenes Bild. w, h in Grafik-Pixeln. */
export function factionPixels(look, type, stage, w, h) {
  const draw = FACTION_ART[look]?.[type];
  if (!draw) return null;
  const g = sheet(w, h);
  draw(g, stage);
  return g.cells;
}
