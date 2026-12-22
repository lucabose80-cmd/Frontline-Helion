import { useMemo } from 'react';
import { AI_COLORS } from '../render/drawWorld.js';
import { aiLayout, aiSlots } from '../game/ai.js';
import { createWorld, homeIndex, plotOrigin, SOLO_SEGMENTS } from '../game/ring.js';

// Passend zu AI_COLORS: rot, violett, grün, gelb.
const AI_FACTIONS = ['kael', 'vanta', 'aurora', 'ferron'];

/** Die Welt wird nicht gespeichert, sondern einmal je Seed erzeugt. */
export function useWorld(seed, base) {
  const world = useMemo(() => createWorld(seed, SOLO_SEGMENTS), [seed]);
  // Nur die eigene und die KI-Basen; die übrigen Heimatplätze bleiben frei.
  const homes = useMemo(() => {
    const own = homeIndex(seed, world.homes.length);
    const place = (i) => ({ node: world.homes[i].node, origin: plotOrigin(world, world.homes[i], base) });
    return [
      ...aiSlots(own, world.homes.length).map((i, n) => ({
        ...place(i),
        own: false,
        color: AI_COLORS[n % AI_COLORS.length],
        faction: AI_FACTIONS[n % AI_FACTIONS.length],
        index: i,
        ai: aiLayout(seed, i),
      })),
      // Die eigene zuletzt, damit ihr Name oben liegt.
      { ...place(own), own: true },
    ];
  }, [world, seed, base.w, base.h]);
  return { world, homes, home: homes.find((h) => h.own) };
}
