import { useEffect, useState } from 'react';
import { tilePath, TRAVEL_SECONDS_PER_TILE } from '../game/paths.js';
import { formatTravel } from './format.js';

const COLOR = '#4fe3ff';

/** Eingezeichnete Wege auf der Karte ("Weg zeigen"), vom Baufeld plot aus. */
export function useOverlay(world, plot) {
  const [shown, setShown] = useState(null);
  const [fit, setFit] = useState(null);

  // Neue Kolonie: Die Wege gehören zur alten Welt.
  useEffect(() => setShown(null), [world]);

  return {
    shown,
    fit,
    close: () => setShown(null),
    /** Die Karte so stellen, dass alle Punkte zu sehen sind. */
    fitTo: (points) => setFit({ points }),
    /** Beliebige Wege mit Hinweis zeigen: [{ points, color }]. */
    showLines(hint, lines, more = {}) {
      setShown({ hint, lines, ...more });
      setFit({ points: lines.flatMap(({ points }) => points) });
    },
    /** Etwas am Gezeigten ändern, ohne die Karte zu bewegen. */
    update: (more) => setShown((before) => before && { ...before, ...more }),
    showRoute(x, y, name) {
      const { length, points } = tilePath(world, plot, x, y);
      setShown({
        hint: `Weg zu: ${name}. ${length} Kacheln, ${formatTravel(length * TRAVEL_SECONDS_PER_TILE)}.`,
        lines: [{ points, color: COLOR }],
      });
      setFit({ points });
    },
  };
}
