import { SCAR_MS } from '../../game/balance.js';
import { stageAt } from '../../game/condition.js';
import { outpostsOf } from '../../game/places.js';
import { cutPoint } from '../../game/raiders.js';
import { healedAt, repairWork, structureAt } from '../../game/repairs.js';
import { activeCuts, isLinked, stationRect } from '../../game/roads.js';
import { homePlot, worldFor } from '../../game/sight.js';
import { wetness } from '../../game/dry.js';
import { tilePath } from '../../game/paths.js';
import { pathLength, pointAlong } from '../../game/route.js';

// Was von Schäden zu sehen ist, als Funktion von Stand und Zeit. Die Bilder selbst macht decay.js.

const ALARM = 20000; // ms, bis das Team losläuft
const RUN = 2; // Kacheln je Sekunde
const CHEER = 4000;
const TEAMS = 4; // so viele Reparaturteams zugleich

/** Alles sichtbar Beschädigte: [{ key, x, y, kind, stage }]. */
export const damageAt = (state) =>
  Object.keys(state.wear).flatMap((key) => {
    const stage = stageAt(state, key);
    const it = stage && structureAt(state, key);
    return it ? [{ key, x: it.x, y: it.y, kind: it.kind, stage }] : [];
  });

/** Ist draußen etwas unterbrochen oder deutlich beschädigt? Für den Punkt am Ring-Tab. */
export const isDamaged = (state) => activeCuts(state).length > 0 || damageAt(state).some((d) => d.kind !== 'base' && d.stage > 1);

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
      .map(({ home, rect }) => ({ home, ...tilePath(world, rect, x, y, wetness(state, world)) }))
      .reduce((a, b) => (b.length < a.length ? b : a));
    if (ways.size >= 64) ways.delete(ways.keys().next().value);
    ways.set(key, way);
  }
  return way;
}

/**
 * Die zwei Leute, die an einem Treffer arbeiten: { x, y, pose, home } oder null. Fertig sind sie, wenn
 * nichts mehr zu sehen ist. Schickt man einen Bautrupp, übernimmt der.
 */
export function repairTeam(state, cut, now) {
  if (cut.kind === 'outpost' || cut.fixed || !cutPoint(state, cut) || repairWork(state, cut.key)) return null;
  const healed = healedAt(state, cut.key);
  if (healed === null) return null;
  const until = Math.max(cut.until, healed);
  const work = until - cut.at;
  if (work <= 2 * ALARM) return null;
  const way = teamWay(state, cut);
  const total = pathLength(way.points);
  // Weite Wege rennen sie schneller, damit die halbe Zeit für die Arbeit bleibt.
  const run = Math.min((total / RUN) * 1000, work / 2 - ALARM);
  const age = now - cut.at - ALARM;
  const home = way.home;
  if (age < 0) return null;
  if (age < run) return { ...pointAlong(way.points, (total * age) / run), pose: 'walk', home };
  const end = way.points.at(-1);
  if (now < until) return { ...end, pose: 'build', home };
  if (now < until + CHEER) return { ...end, pose: 'cheer', home };
  const back = now - until - CHEER;
  return back < run ? { ...pointAlong(way.points, total * (1 - back / run)), pose: 'walk', home } : null;
}

/** Alle Teams unterwegs: [{ cut, team }]. KI-Basen haben keine cuts. */
export const repairTeams = (state, now) =>
  (state.cuts ?? [])
    .filter((cut) => now < cut.at + SCAR_MS)
    .slice(-TEAMS)
    .flatMap((cut) => {
      const team = repairTeam(state, cut, now);
      return team ? [{ cut, team }] : [];
    });

/** So viele Bewohner der Hauptbasis sind gerade als Reparaturteam unterwegs. */
export const repairersAway = (state, now) => 2 * repairTeams(state, now).filter(({ team }) => team.home).length;
