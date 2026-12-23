import { useEffect, useState } from 'react';
import { barrierEffect } from '../game/convoys.js';
import { places, startNodes } from '../game/outposts.js';
import { pathToPoint, TRAVEL_SECONDS_PER_TILE } from '../game/routes.js';
import { linePoints } from '../render/drawWorld.js';
import { formatTravel } from './format.js';

const OLD = '#ff6b5a';
const NEW = '#4fe3ff';

function barrierHint({ routes, extra, forced }) {
  const passing = routes === 1 ? '1 KI-Route läuft hier durch' : `${routes} KI-Routen laufen hier durch`;
  const head = routes ? passing : 'Keine KI-Route läuft hier durch';
  if (forced) return `${head}. Kein freier Weg: Fremde brechen durch und verlieren Zeit.`;
  if (!extra) return `${head}. Rundherum ist es gleich weit.`;
  return `${head}. Rot wird zu, gestrichelt der Umweg: +${extra} Kacheln.`;
}

/** Eingezeichnete Wege auf der Karte: "Weg zeigen" und die Vorschau einer Sperre. */
export function useOverlay(world, state, convoyNodes) {
  const [shown, setShown] = useState(null);
  const [fit, setFit] = useState(null);

  // Neue Kolonie: Die Wege gehören zur alten Welt.
  useEffect(() => setShown(null), [world]);

  function show(next) {
    setShown(next);
    // Alle Linien ins Bild, jede von ihrer ersten Stelle aus gezählt.
    setFit({ points: next.lines.flatMap((line) => linePoints(world, line)) });
  }

  return {
    shown,
    fit,
    close: () => setShown(null),
    centre(key) {
      setFit({ points: [places(world).get(key)] });
    },
    showRoute(x, y, name) {
      const path = pathToPoint(world, startNodes(state, world), x, y);
      show({
        hint: `Weg zu: ${name}. ${path.length} Kacheln, ${formatTravel(path.length * TRAVEL_SECONDS_PER_TILE)}.`,
        lines: [{ nodes: path.nodes, to: { x, y }, color: NEW }],
      });
    },
    showBarrier(key) {
      const existing = new Set(state.outposts.filter((o) => o.kind === 'barrier').map((o) => o.node));
      const effect = barrierEffect(world, convoyNodes, existing, key);
      show({
        key,
        confirm: true,
        hint: barrierHint(effect),
        lines: [
          { nodes: effect.before, color: OLD },
          { nodes: effect.after, color: NEW, dash: [8, 6] },
        ],
      });
    },
  };
}
