import { PROBES } from './factions.js';
import { SEGMENT } from './ring.js';
import { pathLength, pointAlong } from './route.js';

// Wo eine Sonde gerade ist, je Art verschieden (PROBES in factions.js). Gerechnet wird in Schritten von einer
// Kachel Flug. Eine Sonde besteht aus einer oder mehreren Drohnen, hits zählt die Treffer je Drohne.

export const typeOf = (probe) => PROBES[probe.kind];
/** Dauer eines Schritts in ms. */
export const stepMs = (probe) => typeOf(probe).seconds * 1000;

/** Mitte der Sonde zur Zeit time. */
export const probeAt = (probe, time) => pointAlong(probe.points, (time - probe.start) / stepMs(probe));

export const isAlive = (probe, drone) => probe.hits[drone] < typeOf(probe).endurance;

/** So viele Kacheln brauchen Drohnen, um nach einem Befehl ihre Abstände einzunehmen. */
export const SPREAD = 4;

/**
 * Quer zur Flugrichtung, Länge 1, in Kurven kürzer: So schwenkt ein Paar weich herum, statt zu springen.
 * Ohne Weg null.
 */
function across(points, k) {
  const length = pathLength(points);
  const at = Math.min(k, length);
  const [from, to] = [Math.max(0, at - 2), Math.min(length, at + 2)];
  if (to - from < 0.5) return null;
  const [a, b] = [pointAlong(points, from), pointAlong(points, to)];
  return { x: -(b.y - a.y) / (to - from), y: (b.x - a.x) / (to - from) };
}

/** Richtung von der Mitte zur ersten Drohne nach k Schritten. probe.side ist die beim letzten Befehl. */
export function sideAt(probe, k) {
  const { side, points } = probe;
  const goal = across(points, k);
  if (!goal) return side;
  // Beim Umkehren bleibt jede Drohne auf ihrer Seite.
  const first = across(points, 0);
  const flip = first && first.x * side.x + first.y * side.y < 0 ? -1 : 1;
  const share = Math.min(1, Math.max(0, k) / SPREAD);
  return { x: side.x + (goal.x * flip - side.x) * share, y: side.y + (goal.y * flip - side.y) * share };
}

/** Alle Drohnen nach k Schritten, auch abgeschossene: [{ x, y }]. */
export function dronesAt(probe, k) {
  const centre = pointAlong(probe.points, k);
  const { drones, gap } = typeOf(probe);
  if (drones === 1) return [centre];
  const side = sideAt(probe, k);
  return Array.from({ length: drones }, (_, i) => {
    const far = (gap * (drones - 1 - 2 * i)) / 2;
    return { x: Math.min(SEGMENT.w - 0.25, Math.max(0.25, centre.x + side.x * far)), y: centre.y + side.y * far };
  });
}

/** Drohnen, die zur Zeit time noch fliegen. Eine Abwurfsonde ist erst nach dem Aufschlag da. */
export function livingAt(probe, time) {
  if (time < probe.start) return [];
  return dronesAt(probe, (time - probe.start) / stepMs(probe)).filter((_, i) => isAlive(probe, i));
}
