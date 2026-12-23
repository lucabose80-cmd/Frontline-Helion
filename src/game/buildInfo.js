import { buildingAt, cellFits } from './build.js';
import { BUILDINGS, RECIPES } from './buildings.js';

/** Das Rezept, in dem ein Typ vorkommt, sonst null. */
export function recipeOf(type) {
  return RECIPES.find((id) => Object.hasOwn(BUILDINGS[id].of, type)) ?? null;
}

/**
 * Stünde type mit linker oberer Ecke (x, y): Wie viele Teile des Rezepts lägen dann schon richtig?
 * { type, have, need } für die beste Lage, sonst null. Der Rest des Rechtecks muss frei bebaubar sein.
 */
export function recipeAt(base, type, x, y) {
  const recipe = recipeOf(type);
  if (!recipe) return null;
  const { w, h, of } = BUILDINGS[recipe];
  const size = BUILDINGS[type];
  const need = Object.values(of).reduce((a, b) => a + b, 0);
  let best = null;
  for (let ry = y + size.h - h; ry <= y; ry++) {
    for (let rx = x + size.w - w; rx <= x; rx++) {
      const count = { [type]: 1 };
      const seen = new Set();
      let ok = true;
      for (let i = 0; ok && i < w * h; i++) {
        const cx = rx + (i % w);
        const cy = ry + Math.floor(i / w);
        if (cx >= x && cx < x + size.w && cy >= y && cy < y + size.h) continue;
        const b = buildingAt(base, cx, cy);
        if (!b) ok = cellFits(base, recipe, cx, cy);
        else if (!seen.has(b)) {
          seen.add(b);
          const s = BUILDINGS[b.type];
          ok = Object.hasOwn(of, b.type) && b.x >= rx && b.y >= ry && b.x + s.w <= rx + w && b.y + s.h <= ry + h;
          count[b.type] = (count[b.type] ?? 0) + 1;
        }
      }
      if (!ok || Object.entries(count).some(([part, n]) => n > of[part])) continue;
      const have = Object.values(count).reduce((a, b) => a + b, 0);
      if (!best || have > best.have) best = { type: recipe, have, need };
    }
  }
  return best;
}
