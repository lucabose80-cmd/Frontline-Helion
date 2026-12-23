import { useState } from 'react';

/**
 * Einen Weg auf der Karte planen: Punkte antippen, ziehen, zurücknehmen. Allgemein gehalten, denn
 * auch Straßen, Mauern und Patrouillen werden so gesteckt. route: { target, points } oder null.
 * clip(target, points, previous) kürzt auf das, was erlaubt ist.
 */
export function useRouteMode(clip) {
  const [route, setRoute] = useState(null);
  const change = (edit) => setRoute((r) => r && { ...r, points: clip(r.target, edit(r.points), r.points) });
  return {
    route,
    open: (target, first) => setRoute({ target, points: first ? clip(target, [first]) : [] }),
    add: (point) => change((points) => [...points, point]),
    drag: (index, point) => change((points) => points.map((p, i) => (i === index ? point : p))),
    /** Alle Punkte auf einmal setzen (Straßen sortieren selbst ein). */
    set: (points) => change(() => points),
    undo: () => change((points) => points.slice(0, -1)),
    close: () => setRoute(null),
  };
}
