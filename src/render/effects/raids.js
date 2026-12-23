import { RAID_SECONDS_PER_TILE } from '../../game/balance.js';
import { raidOutlook, raidPlan, raidsActive } from '../../game/raiders.js';
import { tilePoints } from '../../game/roads.js';
import { pointAlong } from '../../game/route.js';
import { worldFor } from '../../game/sight.js';

// Wo die Streuner gerade laufen, als reine Funktion der Zeit. Das Ergebnis rechnet game/raiders.js.

/** So lange lösen sich Besiegte in Licht auf. */
export const FADE_MS = 2500;

const outlooks = new WeakMap();
/** raidOutlook, je Spielstand nur einmal gerechnet. */
export function outlookOf(state, raid) {
  let known = outlooks.get(state);
  if (!known) outlooks.set(state, (known = new Map()));
  if (!known.has(raid.nest)) known.set(raid.nest, raidOutlook(state, raid));
  return known.get(raid.nest);
}

/**
 * Alle Trupps unterwegs: [{ raid, points, walked (Kacheln), step (Wegkachel), left (Anteil Stärke),
 * fading (0 bis 1, sonst null), outlook }].
 */
export function raidersAt(state, now) {
  if (!raidsActive(state)) return [];
  return raidPlan(state).flatMap((raid) => {
    const age = now - state.raids[raid.nest];
    if (!(age >= 0)) return [];
    const outlook = outlookOf(state, raid);
    const tile = RAID_SECONDS_PER_TILE * 1000;
    const last = raid.tiles.length - 1;
    const end = outlook.holds ? outlook.fallsAt : last;
    const walked = Math.min(end, age / tile);
    const over = age - end * tile;
    // Bis der nächste Rechenschritt sie abrechnet, stehen Durchgekommene am Ziel.
    if (outlook.holds && over >= FADE_MS) return [];
    const step = Math.floor(walked);
    const before = step ? outlook.damage[step - 1] : 0;
    const dealt = before + (outlook.damage[step] - before) * (walked === end ? 1 : walked - step);
    return [
      {
        raid,
        points: tilePoints(worldFor(state.seed), raid.tiles),
        walked,
        step,
        left: Math.max(0, 1 - dealt / outlook.strength),
        fading: outlook.holds && over >= 0 ? over / FADE_MS : null,
        outlook,
      },
    ];
  });
}

export const raiderPoint = ({ points, walked }, behind = 0) => pointAlong(points, Math.max(0, walked - behind));
