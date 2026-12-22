import { createResources } from './resources.js';

export const SAVE_VERSION = 1;

// Der Spielstand wächst mit den Etappen. Zielbild: "Datenmodell" im Projektplan.
export function createState() {
  return { v: SAVE_VERSION, res: createResources() };
}
