// Orte, an denen gebaut wird: die Hauptbasis (id 0) und die Außenposten. Beide sind gleich aufgebaut:
// { w, h, tiles, buildings }. Gebäude-ids sind über alle Orte eindeutig (Zähler state.base.nextId).

export const HOME = 0;

export const outpostsOf = (state) => state.outposts ?? [];

/** [Hauptbasis, ...Außenposten] mit id. */
export const places = (state) => [{ ...state.base, id: HOME }, ...outpostsOf(state)];

/** Der Ort mit dieser id (die Hauptbasis ohne id-Feld), sonst undefined. */
export const placeById = (state, id) => (id === HOME ? state.base : outpostsOf(state).find((o) => o.id === id));

/** id des Orts, an dem das Gebäude steht, sonst null. */
export function placeOf(state, buildingId) {
  if (state.base.buildings.some((b) => b.id === buildingId)) return HOME;
  return outpostsOf(state).find((o) => o.buildings.some((b) => b.id === buildingId))?.id ?? null;
}

export const allBuildings = (state) => [state.base, ...outpostsOf(state)].flatMap((place) => place.buildings);

export const findBuilding = (state, id) => allBuildings(state).find((b) => b.id === id);

/** Neuer Stand mit ausgetauschten Gebäuden eines Orts. */
export function withBuildings(state, placeId, buildings) {
  if (placeId === HOME) return { ...state, base: { ...state.base, buildings } };
  return { ...state, outposts: state.outposts.map((o) => (o.id === placeId ? { ...o, buildings } : o)) };
}

/** fn auf jedes Gebäude aller Orte. Unveränderte Orte bleiben dieselben Objekte. */
export function mapBuildings(state, fn) {
  const apply = (place) => {
    const buildings = place.buildings.map(fn);
    return buildings.some((b, i) => b !== place.buildings[i]) ? { ...place, buildings } : place;
  };
  const base = apply(state.base);
  const outposts = outpostsOf(state).map(apply);
  const changed = outposts.some((o, i) => o !== state.outposts[i]);
  return { ...state, base, ...(changed ? { outposts } : {}) };
}
