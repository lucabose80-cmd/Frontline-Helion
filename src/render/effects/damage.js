import { SCAR_MS } from '../../game/balance.js';
import { outpostsOf } from '../../game/places.js';
import { cutPoint, repairWork } from '../../game/raiders.js';
import { activeCuts, isLinked, roadTiles, stationRect, worldTile } from '../../game/roads.js';
import { homePlot, worldFor } from '../../game/sight.js';
import { tilePath } from '../../game/paths.js';
import { pathLength, pointAlong } from '../../game/route.js';

// Was von Überfällen zu sehen bleibt. Reine Funktionen der Zeit: Der Zustand folgt aus state.cuts,
// egal wann man hinschaut. Schaden sieht man genau so lange, wie etwas ausfällt.

const ALARM = 20000; // ms, bis das Team losläuft
const RUN = 2; // Kacheln je Sekunde
const CHEER = 4000;
/** So lange raucht ein getroffener Außenposten, obwohl nichts ausfällt. */
export const SMOKE_MS = 600000;

/** Steht das Getroffene noch? */
function stands(state, world, cut) {
  if (cut.kind === 'road') return roadTiles(world, state.roads).includes(worldTile(world, cut));
  return cutPoint(state, cut) !== null;
}

/**
 * Alle sichtbaren Spuren: [{ cut, x, y, phase, progress }]. phase: 'damaged' (fällt aus), 'smoke'
 * (Außenposten, nur Rauch) oder 'scar' (geflickt). progress: Anteil der Reparatur, 0 bis 1.
 */
export function damageAt(state, now) {
  const world = worldFor(state.seed);
  return state.cuts.flatMap((cut) => {
    if (now < cut.at || now >= cut.at + SCAR_MS || !stands(state, world, cut)) return [];
    const at = { cut, ...cutPoint(state, cut) };
    if (cut.kind === 'outpost') return now < cut.at + SMOKE_MS ? [{ ...at, phase: 'smoke', progress: 0 }] : [];
    if (now >= cut.until || cut.fixed) return [{ ...at, phase: 'scar', progress: 1 }];
    return [{ ...at, phase: 'damaged', progress: (now - cut.at) / (cut.until - cut.at) }];
  });
}

/** Beschädigt etwas Eigenes gerade die Versorgung? Für den Punkt am Ring-Tab. */
export const isDamaged = (state) => activeCuts(state).length > 0;

const ways = new Map();

/** Weg des Reparaturteams vom nächsten angebundenen eigenen Ort. home: kommt es aus der Hauptbasis? */
function teamWay(state, cut) {
  const key = `${state.seed}/${cut.key}/${cut.at}`;
  let way = ways.get(key);
  if (!way) {
    const world = worldFor(state.seed);
    const { x, y } = cutPoint(state, cut);
    const places = [...outpostsOf(state), ...state.stations.filter((s) => s.lvl > 0)].filter(
      (p) => p.id !== cut.id && isLinked(state, p),
    );
    way = [{ home: true, rect: homePlot(state, world) }, ...places.map((p) => ({ home: false, rect: stationRect(p) }))]
      .map(({ home, rect }) => ({ home, ...tilePath(world, rect, x, y) }))
      .reduce((a, b) => (b.length < a.length ? b : a));
    if (ways.size >= 64) ways.delete(ways.keys().next().value);
    ways.set(key, way);
  }
  return way;
}

/**
 * Die zwei Leute, die eine Unterbrechung flicken: { x, y, pose, home } oder null. Fertig sind sie genau
 * bei until. Schickt man einen Bautrupp, übernimmt der.
 */
export function repairTeam(state, cut, now) {
  if (cut.kind === 'outpost' || !cutPoint(state, cut)) return null;
  if (cut.fixed || repairWork(state, cut)) return null;
  const way = teamWay(state, cut);
  const total = pathLength(way.points);
  const work = cut.until - cut.at;
  // Weite Wege rennen sie schneller, damit die halbe Zeit für die Arbeit bleibt.
  const run = Math.min((total / RUN) * 1000, work / 2 - ALARM);
  const age = now - cut.at - ALARM;
  const home = way.home;
  if (age < 0) return null;
  if (age < run) return { ...pointAlong(way.points, (total * age) / run), pose: 'walk', home };
  const end = way.points.at(-1);
  if (now < cut.until) return { ...end, pose: 'build', home };
  if (now < cut.until + CHEER) return { ...end, pose: 'cheer', home };
  const back = now - cut.until - CHEER;
  return back < run ? { ...pointAlong(way.points, total * (1 - back / run)), pose: 'walk', home } : null;
}

/** So viele Bewohner der Hauptbasis sind gerade als Reparaturteam unterwegs. KI-Basen haben keine cuts. */
export const repairersAway = (state, now) =>
  2 * (state.cuts ?? []).filter((cut) => now < cut.at + SCAR_MS && repairTeam(state, cut, now)?.home).length;
