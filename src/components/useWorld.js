import { useMemo } from 'react';
import { AI_COLORS } from '../render/drawWorld.js';
import { aiLayout, aiSlots } from '../game/ai.js';
import { createWorld, ownHomeIndex, plotOrigin, SOLO_SEGMENTS } from '../game/ring.js';

// Passend zu AI_COLORS: rot, violett, grün, gelb.
const AI_FACTIONS = ['kael', 'vanta', 'aurora', 'ferron'];

/** Die Welt wird nicht gespeichert, sondern einmal je Seed erzeugt. */
export function useWorld(seed, base, docked = false) {
  // "docked" ist nur zur Ansicht im Test-Modus: ein sechstes Segment an der Naht.
  const world = useMemo(
    () => createWorld(seed, docked ? [...SOLO_SEGMENTS, SOLO_SEGMENTS.length] : SOLO_SEGMENTS),
    [seed, docked],
  );
  // Nur die eigene und die KI-Basen; die übrigen Heimatplätze bleiben frei.
  const homes = useMemo(() => {
    const own = ownHomeIndex(seed);
    const count = SOLO_SEGMENTS.length * 4;
    const place = (i) => ({ sector: world.homes[i].sector, origin: plotOrigin(world, world.homes[i], base) });
    return [
      ...aiSlots(own, count).map((i, n) => ({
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
