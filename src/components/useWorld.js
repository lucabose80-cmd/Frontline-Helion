import { useMemo } from 'react';
import { createWorld, homeIndex, plotOrigin, SOLO_SEGMENTS } from '../game/ring.js';

/** Die Welt wird nicht gespeichert, sondern einmal je Seed erzeugt. */
export function useWorld(seed, base) {
  const world = useMemo(() => createWorld(seed, SOLO_SEGMENTS), [seed]);
  const homes = useMemo(() => {
    const own = homeIndex(seed, world.homes.length);
    return world.homes.map((home, i) => ({ node: home.node, origin: plotOrigin(world, home, base), own: i === own }));
  }, [world, seed, base.w, base.h]);
  return { world, homes, home: homes.find((h) => h.own) };
}
