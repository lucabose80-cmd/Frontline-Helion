import { RAID_SECONDS_PER_TILE } from '../../game/balance.js';
import { knownWay, raidOutlook, raidPlan, raidsActive } from '../../game/raiders.js';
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
 * over, fading (0 bis 1, sonst null), outlook }].
 */
export function raidersAt(state, now) {
  if (!raidsActive(state)) return [];
  return raidPlan(state).flatMap((raid) => {
    const age = now - state.raids[raid.nest];
    if (!(age >= 0)) return [];
    const outlook = outlookOf(state, raid);
    const group = groupAt(state, raid, outlook, age, RAID_SECONDS_PER_TILE * 1000);
    // Bis der nächste Rechenschritt sie abrechnet, stehen Durchgekommene am Ziel.
    return outlook.holds && group.over >= FADE_MS ? [] : [group];
  });
}

/** Ein Trupp age ms nach dem Aufbruch, wenn er tile ms je Kachel braucht. */
function groupAt(state, raid, outlook, age, tile) {
  const last = raid.tiles.length - 1;
  const end = outlook.holds ? outlook.fallsAt : last;
  const walked = Math.min(end, age / tile);
  const over = age - end * tile;
  const step = Math.floor(walked);
  const before = step ? outlook.damage[step - 1] : 0;
  const dealt = before + (outlook.damage[step] - before) * (walked === end ? 1 : walked - step);
  return {
    raid,
    points: tilePoints(worldFor(state.seed), raid.tiles),
    walked,
    step,
    left: Math.max(0, 1 - dealt / outlook.strength),
    // Zeit seit dem Ende des Wegs, negativ, solange sie laufen.
    over,
    fading: outlook.holds && over >= 0 ? over / FADE_MS : null,
    outlook,
  };
}

const REPLAY_TILE = 450; // ms je Kachel beim Abspielen
const REPLAY_START = 600; // ms, bis es losgeht
const REPLAY_END = 4000; // ms Nachspiel: Auflösen oder Einschlag

/** Kacheln am Anfang des Wegs, die man nicht kennt. Dort beginnt das Abspielen erst später. */
export const replayFrom = (state, entry) => Math.max(0, entry.tiles.length - knownWay(state, entry).length);

const replayEnd = (entry) => (entry.holds ? entry.fallsAt : entry.tiles.length - 1);

/** Dauer in ms. */
export const replayMs = (state, entry) =>
  REPLAY_START + Math.max(0, replayEnd(entry) - replayFrom(state, entry)) * REPLAY_TILE + REPLAY_END;

/** Ein vergangener Überfall, elapsed ms nach Beginn des Abspielens, wie ein Eintrag von raidersAt. */
export function replayAt(state, entry, elapsed) {
  const shooters = entry.fire.map((here) => here.map((n) => ({ supply: 1, rects: entry.guns[n] })));
  const from = Math.min(replayFrom(state, entry), replayEnd(entry));
  return groupAt(state, entry, { ...entry, shooters }, from * REPLAY_TILE + Math.max(0, elapsed - REPLAY_START), REPLAY_TILE);
}

export const raiderPoint = ({ points, walked }, behind = 0) => pointAlong(points, Math.max(0, walked - behind));
