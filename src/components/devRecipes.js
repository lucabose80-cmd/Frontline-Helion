import { countLimit, countOf, dequeue, fits } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';

/** Wo die Teile innerhalb des Rechtecks stehen, die großen zuerst, Reihe für Reihe. */
function layout(type) {
  const { w, h, of } = BUILDINGS[type];
  const taken = new Set();
  const spots = [];
  for (const [part, n] of Object.entries(of)) {
    const size = BUILDINGS[part];
    let placed = 0;
    for (let y = 0; y + size.h <= h && placed < n; y++) {
      for (let x = 0; x + size.w <= w && placed < n; x++) {
        const cells = Array.from({ length: size.w * size.h }, (_, i) => `${x + (i % size.w)},${y + Math.floor(i / size.w)}`);
        if (cells.some((cell) => taken.has(cell))) continue;
        cells.forEach((cell) => taken.add(cell));
        spots.push({ type: part, dx: x, dy: y });
        placed++;
      }
    }
  }
  return spots;
}

/**
 * Nur Test-Modus: stellt die Teile eines Rezepts fertig auf Stufe 1 auf freie Fläche. Was dadurch über
 * der Höchstzahl läge, verschwindet vorher. Ohne Platz bleibt alles, wie es ist.
 */
export function placeRecipe(state, type) {
  let next = state;
  for (const [part, n] of Object.entries(BUILDINGS[type].of)) {
    while (countOf(next.base, part) + n > countLimit(part, next.base, next)) {
      // Erst einzelne Gebäude, sonst das verschmolzene, in dem der Typ steckt.
      const old =
        next.base.buildings.find((b) => b.type === part) ?? next.base.buildings.find((b) => BUILDINGS[b.type].of?.[part]);
      if (!old) break;
      next = dequeue(next, old.id);
      next = { ...next, base: { ...next.base, buildings: next.base.buildings.filter((b) => b.id !== old.id) } };
    }
  }
  const { base } = next;
  const { w, h } = BUILDINGS[type];
  // Vom Kern aus nach außen, damit man es gleich sieht.
  const spots = [];
  for (let y = 0; y + h <= base.h; y++) for (let x = 0; x + w <= base.w; x++) spots.push({ x, y });
  const distance = ({ x, y }) => (x + w / 2 - 6) ** 2 + (y + h / 2 - 8) ** 2;
  const at = spots.sort((a, b) => distance(a) - distance(b)).find(({ x, y }) => fits(base, type, x, y));
  if (!at) return state;
  const parts = layout(type).map((part, i) => ({
    id: base.nextId + i,
    type: part.type,
    x: at.x + part.dx,
    y: at.y + part.dy,
    lvl: 1,
    buildEnd: null,
    crew: null,
  }));
  return { ...next, base: { ...base, nextId: base.nextId + parts.length, buildings: [...base.buildings, ...parts] } };
}
