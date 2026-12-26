import { useMemo, useState } from 'react';
import { lodeByKey, lodesOf } from '../game/lodes.js';
import { insertPoint, isConnected, roadLegs, roadTarget, stationRect, tilePoints } from '../game/roads.js';
import { roadOffer, startRoad, STATION_KINDS, targetName } from '../game/stations.js';
import { FAR_PROBE_HELIUM, ROAD_MAX_POINTS } from '../game/balance.js';
import { deltaY } from '../game/ring.js';
import { costText } from './format.js';
import { useLook } from './look.js';
import { LodeSheet, RoadSheet } from './LodeSheet.jsx';
import { lacking } from '../game/resources.js';
import {
  dangerFields,
  freeProbes,
  homeCentre,
  launchCost,
  orderRoute,
  probeAt,
  probeBlocker,
  probeRange,
  redirectProbe,
  refundOf,
  routeDanger,
  routeTiles,
  startProbe,
} from '../game/probes.js';
import { PROBES, rulesOf } from '../game/factions.js';
import { planRoute } from '../game/route.js';
import { probeName } from './factionText.js';
import { wrapY } from '../game/ring.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { mainAction } from '../game/mainAction.js';
import { buildingAt, moveBuilding, queueSlots, secondsLeft, reachCells } from '../game/build.js';
import { BUILDINGS, buildingName } from '../game/buildings.js';
import { crewJobs, crewSlots } from '../game/crews.js';
import { mergeHints } from '../game/merge.js';
import {
  activeCoil,
  boostSeconds,
  buildingStatuses,
  coilCapacity,
  collect,
  coolingPartners,
  ignite,
  isBoosting,
} from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { CrewSheet, jobTarget } from './CrewSheet.jsx';
import { flightLeft, ProbeSheet } from './ProbeSheet.jsx';
import { useRouteMode } from './useRouteMode.js';
import { ReplayBar } from './ReplayBar.jsx';
import { useOverlay } from './useOverlay.js';
import { formatAmount, formatCountdown } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { SiteSheet } from './SiteSheet.jsx';
import { isStalled } from './status.js';
import { SwarmSheet } from './SwarmSheet.jsx';
import { economyOf } from '../game/factions.js';
import { isSwarm, freeDrones, siteRoom } from '../game/swarm.js';
import { PeopleSheet } from './PeopleSheet.jsx';
import { StoreSheet } from './StoreSheet.jsx';
import { SupplySheet } from './Supply.jsx';
import { isTrouble, supplyOverview } from '../game/supplyInfo.js';
import { towerSpot } from '../game/towers.js';
import { TileSheet } from './TileSheet.jsx';
import { useLayoutMode } from './useLayoutMode.js';
import { WorldMap } from './WorldMap.jsx';
import { beforeRaid } from '../render/effects/raids.js';
import { AwaySheet, awayText } from './AwaySheet.jsx';
import { raidAlert, raidNewsText, RaidSheet, replayText, warningText, TowerBar, TowerSheet } from './Raids.jsx';
import { WAVES } from '../game/balance.js';
import { bestTowerSpot, defenders, knownWay, markSeen, raidOutlook, raidPlan, raidWarning, readWarning, replays, towerHits } from '../game/raiders.js';
import { towerCore, towerSpotBlocker } from '../game/towers.js';
import { FoundBar, GroundSheet } from './Outposts.jsx';
import { foundBlocker, outpostAnchor, outpostCore, towerRange } from '../game/outposts.js';
import { findBuilding, HOME, placeOf, placeById } from '../game/places.js';
import { coreLevel } from '../game/build.js';
import { distance, isKnown } from '../game/sight.js';

const RAID_COLOR = '#ff5a5a';

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

const SHOOTERS = { position: 'einer Stellung', boss: 'einem Boss', ai: 'einer KI-Basis', patrol: 'einer Patrouille' };

const minutes = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

/** Was zum geplanten Weg in der Zeile steht, und ob er losfliegen darf. */
function planSummary(state, world, now, route, far) {
  const probe = state.probes.find((p) => p.id === route.target);
  const kind = probe?.kind ?? rulesOf(state).probe;
  const { tile, seconds, fall, sight } = PROBES[kind];
  const from = probe ? probeAt(probe, now) : homeCentre(state, world);
  const points = fall ? [...route.points, ...route.points] : orderRoute(state, world, from, route.points, far);
  const tiles = route.points.length ? routeTiles(points) : 0;
  const danger = dangerFields(state, world, now, kind);
  const crossed = points.length ? routeDanger(world, points, danger, kind) : 0;
  const cost = probe ? tile * tiles - refundOf(probe, now) : launchCost(state, tiles);
  let blocker = null;
  if (!probe) blocker = probeBlocker(state, world, route.points, now, far);
  else if (!route.points.length) blocker = 'points';
  else if (cost > state.res.energy) blocker = 'cost';
  else if (far && state.res.helium < FAR_PROBE_HELIUM) blocker = 'helium';
  const wait = Math.min(...state.probeReady) - now;
  const problem = {
    none: 'Keine Sonde frei.',
    rebuild: `Ersatz in ${formatCountdown(wait / 1000)}.`,
    cost: 'Zu wenig Energie.',
    helium: 'Zu wenig Helium-3.',
    dark: 'Sie fällt nur auf Land, das du schon gesehen hast.',
    points: fall ? 'Tippe an, wo die Sonde landen soll, am besten am Rand des Nebels.' : 'Tippe an, wohin die Sonde fliegen soll.',
  }[blocker];
  const energy = cost < 0 ? `+${formatAmount(-cost)}` : formatAmount(cost);
  const helium = far ? ` · ${FAR_PROBE_HELIUM} Helium-3` : '';
  const landing = `${energy} Energie · sieht ${sight} Kacheln weit`;
  const line = fall ? landing : `${tiles} von ${probeRange(state, far)} Kacheln · ${energy} Energie${helium} · ${minutes(tiles * seconds)}`;
  const warning = crossed ? `Führt durch ${crossed} ${crossed === 1 ? 'Schussfeld' : 'Schussfelder'}.` : null;
  return { points, danger, blocker, fall: fall > 0, hint: [route.points.length ? line : null, problem, warning].filter(Boolean).join(' · ') };
}

/** Zeile und Vorschau beim Straßenziehen. */
function roadSummary(world, offer, res, points) {
  const { plan, cost, seconds, blocker } = offer;
  const problem = {
    path: 'Dorthin kommt keine Straße. Erkunde das Land oder setze den Punkt anders.',
    connected: 'Ist schon verbunden.',
    pending: 'Diese Straße wird schon gebaut.',
    busy: 'Alle Bautrupps sind beschäftigt.',
    cost: `Es fehlen ${costText(lacking(res, cost))}.`,
  }[blocker];
  const tiles = plan ? tilePoints(world, plan.tiles) : [];
  const line = plan?.fresh.length ? `${plan.fresh.length} Kacheln · ${costText(cost)} · ${minutes(seconds)}` : null;
  return {
    road: plan?.fresh ?? [],
    points: [tiles[0] ?? { x: 0, y: 0 }, ...points],
    blocker,
    hint: [
      line,
      problem ??
        (points.length
          ? 'Punkt ziehen verschiebt, Punkt antippen löscht.'
          : 'Das ist der günstigste Weg. Zum Ändern die Straße wegziehen oder aufs Land tippen.'),
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** Was die Karte zusätzlich zu den Gebäuden der eigenen Basis zeigt. */
function mapExtras(state, tile, ghost) {
  const { base } = state;
  const coil = activeCoil(base);
  // Beim Platzieren und Antippen leuchten die Partner der Kühlung.
  let cooled = [];
  if (ghost) cooled = coolingPartners(base, ghost.type, ghost.x, ghost.y);
  else if (tile) {
    const hit = buildingAt(base, tile.x, tile.y);
    if (hit) cooled = coolingPartners(base, hit.type, hit.x, hit.y);
    else if (base.tiles[tile.y * base.w + tile.x].t === 'water') cooled = coolingPartners(base, 'pump', tile.x, tile.y);
  }
  // Beim Versetzen zeigen die Rahmen schon, was die neue Stelle ergäbe.
  let merges = mergeHints(state);
  // Passt die Stelle nicht, gibt moveBuilding den Stand unverändert zurück.
  if (ghost?.id !== undefined) {
    merges = mergeHints({ ...state, base: moveBuilding(state, ghost.id, ghost.x, ghost.y).base });
  }
  const charge = coil ? state.charge / coilCapacity(state, coil) : 0;
  // Im Schwarm sind die Stellen am Bestand immer markiert: Nur dort lässt sich anbauen.
  const reach = isSwarm(state) ? reachCells(base) : undefined;
  return { queue: state.queue, charge, cooled, merges, reach };
}

/** Der zweizeilige Haupt-Knopf: oben die Aktion, unten klein die Trupps. */
function MainButton({ state, now, onCollect, onIgnite, onCrew }) {
  const look = useLook();
  const action = mainAction(state);
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  const places = queueSlots(state.base);
  // Mit mehreren Trupps oder einer Warteschlange gibt es mehr zu sehen als eine Baustelle.
  const swarm = isSwarm(state);
  const sheet = swarm || slots > 1 || places > 0;
  const next = jobs[0];
  const target = next && jobTarget(state, next, now, look);
  const left = target && formatCountdown(target.seconds);

  let title;
  let detail = target ? `Trupps ${jobs.length}/${slots} · nächster in ${left}` : slots > 1 ? `Trupps 0/${slots}` : 'Trupp frei';
  if (action.type === 'ignite') {
    title = 'Spule zünden';
  } else if (action.type === 'collect') {
    title = `Einsammeln: ${action.amounts.map(({ id, amount }) => `${formatAmount(amount)} ${NAMES[id]}`).join(', ')}`;
  } else if (swarm) {
    const room = siteRoom(state).all;
    const more = room === 0 ? 'keine Drohnen für Neubauten' : `noch ${room} ${room === 1 ? 'Neubau' : 'Neubauten'} zugleich`;
    title = target ? `${target.name}: noch ${left}` : `${freeDrones(state)} Drohnen frei: Kachel antippen`;
    detail = target ? `${jobs.length} ${jobs.length === 1 ? 'Baustelle' : 'Baustellen'} · ${more}` : `${more[0].toUpperCase()}${more.slice(1)}`;
  } else if (jobs.length < slots) {
    title = slots > 1 ? 'Bautrupp frei' : 'Bautrupp frei: Kachel antippen';
    if (slots === 1) detail = '';
  } else if (slots === 1) {
    title = `${target.name}: noch ${left}`;
    detail = places ? `Warteschlange ${state.queue.length}/${places}` : '';
  } else title = 'Bautrupps ansehen';
  if (isBoosting(state)) detail = `Zündung: noch ${formatCountdown(boostSeconds(state, now))}`;
  // Die Sonden sind oft außer Sicht, deshalb stehen sie auch hier.
  if (state.probes.length) {
    const left = Math.max(...state.probes.map((probe) => flightLeft(probe, now)));
    const flying = left > 0 ? `Sonde: noch ${formatCountdown(left)}` : 'Sonde beobachtet';
    detail = detail ? `${detail} · ${flying}` : flying;
  }

  return (
    <button
      type="button"
      className="main-action"
      data-testid="main-action"
      disabled={action.type === 'crew' && !sheet && !target}
      onClick={() => {
        if (action.type === 'ignite') onIgnite();
        else if (action.type === 'collect') onCollect();
        else onCrew(sheet, next);
      }}
    >
      <span>{title}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
}

export function MapTab({ state, setState, now, mapRef, world, homes, home, showFps, devMode, figures, onView, devView }) {
  const [tile, setTile] = useState(null);
  const [tileOpen, setTileOpen] = useState(false);
  const [site, setSite] = useState(null);
  const [siteOpen, setSiteOpen] = useState(false);
  const [panel, setPanel] = useState(null); // 'store' | 'crew' | 'people'
  const [focus, setFocus] = useState(null);
  const layout = useLayoutMode(state, setState);
  const { mode } = layout;
  const [probeId, setProbeId] = useState(null);
  const [follow, setFollow] = useState(null);
  const [farProbe, setFarProbe] = useState(false);
  const [lodeKey, setLodeKey] = useState(null);
  const [roadAt, setRoadAt] = useState(null);
  const [ground, setGround] = useState(null);
  const [founding, setFounding] = useState(null); // linke obere Ecke { x, y }
  const [placing, setPlacing] = useState(null); // Weltkachel des neuen Straßenturms
  const [towerId, setTowerId] = useState(null);
  const [roadNote, setRoadNote] = useState(false);
  const planner = useRouteMode((target, points, previous) => {
    if (target?.road !== undefined) {
      // Nur übernehmen, wenn dorthin auch eine Straße geht, sonst bleibt der alte Vorschlag.
      const next = points.slice(0, ROAD_MAX_POINTS);
      const ok = Boolean(roadOffer(state, target.road, next, target.from).plan);
      setRoadNote(!ok);
      return ok ? next : (previous ?? []);
    }
    const probe = state.probes.find((p) => p.id === target);
    // Eine Abwurfsonde hat keinen Weg, der letzte Tipp zählt.
    if (!probe && PROBES[rulesOf(state).probe].fall) return points.length ? planRoute(world, points.slice(-1)) : [];
    const from = probe ? probeAt(probe, Date.now()) : homeCentre(state, world);
    return orderRoute(state, world, from, points, farProbe).slice(1);
  });
  const { route } = planner;
  const building = route?.target?.road;
  const roadFrom = route?.target?.from ?? null;
  // Die Wegsuche nur neu, wenn sich Punkte, Straßen, Stationen oder Gesehenes ändern.
  const offer = useMemo(
    () => (building === undefined ? null : roadOffer(state, building, route.points, roadFrom)),
    [building, roadFrom, route?.points, state.roads, state.stations, state.known, state.works, Math.floor(state.res.alloy)],
  );
  const plan = route && (offer ? roadSummary(world, offer, state.res, route.points) : planSummary(state, world, now, route, farProbe));
  // Test-Modus: alle Schussfelder zeigen.
  const danger = devView.fields ? dangerFields({ ...state, known: devView.all, seen: devView.homes }, world, now) : (plan?.danger ?? []);
  const foundOk = founding && foundBlocker(state, founding.x, founding.y) === null;
  // Von hier aus zählen Entfernungen und Wege.
  const plot = { ...home.origin, w: state.base.w, h: state.base.h };
  const overlay = useOverlay(world, plot);
  const spot = placing === null ? null : { x: placing % world.w, y: Math.floor(placing / world.w) };
  // Beim Turmsetzen: gesehene Wege der Streuner und alle festen Schussfelder.
  const siege = useMemo(
    () =>
      placing === null
        ? null
        : {
            lines: raidPlan(state).map((raid) => ({ points: tilePoints(world, knownWay(state, raid)), color: RAID_COLOR })).filter((l) => l.points.length > 1),
            ranges: defenders(state).filter((d) => d.kind !== 'patrol').flatMap((d) => d.rects.map((rect) => ({ ...rect, r: d.range }))),
          },
    [placing === null, state.roads, state.stations, state.outposts, state.roadTowers, state.known],
  );
  const ranges = siege && [...siege.ranges, { ...spot, w: 1, h: 1, r: towerRange(state), own: true }].map((rect) => ({ ...rect, color: rect.own ? '#ffe45c' : '#4fe3ff' }));
  // Welche Wegkacheln der neue Turm trifft, aus derselben Rechnung wie der Überfall.
  const hits = useMemo(() => (placing === null ? null : towerHits(state, placing)), [placing, state.roads, state.stations, state.outposts, state.known, state.faction]);

  const statuses = [...buildingStatuses(state)];
  const hungryOutside = useMemo(
    () => supplyOverview(state).some(({ info }) => isTrouble(info)),
    [state.simTime, state.roads, state.stations, state.outposts, state.roadTowers, state.cuts],
  );

  const stalled = new Set(statuses.filter(([id, status]) => isStalled(status, state.base.buildings.find((b) => b.id === id).type)).map(([id]) => id));
  // Wem Energie, Wasser oder Kristall fehlt, dem gehen die Lichter aus. Ein volles Lager ist kein Mangel.
  const starved = new Set(statuses.filter(([id, status]) => status !== 'full' && stalled.has(id)).map(([id]) => id));

  function selectTile(next) {
    if (founding || placing !== null) return undefined;
    if (mode) return layout.tap(next);
    overlay.close();
    setTile(next);
    setTileOpen(true);
    return undefined;
  }

  /** Zu einem Auftrag springen: ins Gebäude. */
  function jumpTo(job) {
    setPanel(null);
    if (job.kind === 'clearing') {
      const { place: at, tiles } = state.clearing.find((c) => c.id === job.id);
      const place = placeById(state, at);
      const spot = { x: tiles[0].i % place.w, y: Math.floor(tiles[0].i / place.w) };
      const offset = at === HOME ? { x: 0, y: 0 } : { x: place.x - home.origin.x, y: deltaY(world, home.origin.y, place.y) };
      setFocus({ x: offset.x + spot.x + 0.5, y: offset.y + spot.y + 0.5 });
      return setTimeout(() => selectTile({ ...spot, place: at }));
    }
    if (job.kind === 'work') {
      const work = state.works.find((w) => w.id === job.id);
      if (work.kind === 'pave') return onView({ x: (work.tiles[0] % world.w) + 0.5, y: Math.floor(work.tiles[0] / world.w) + 0.5, tile: 24 });
      if (work.kind === 'tower' || work.kind === 'repair') return onView({ x: work.x, y: work.y, tile: 24 });
      if (work.kind === 'found') return onView({ x: work.x + 4, y: work.y + 4, tile: 24 });
      const station = state.stations.find((s) => s.id === work.station);
      if (station) return openLode(station.lode);
      const post = roadTarget(state, work.station);
      return post && onView({ x: post.x + 4, y: post.y + 4, tile: 24 });
    }
    const building = findBuilding(state, job.id);
    const at = placeOf(state, job.id);
    const post = at === HOME ? null : placeById(state, at);
    const { w, h } = BUILDINGS[building.type];
    const offset = post ? { x: post.x - home.origin.x, y: deltaY(world, home.origin.y, post.y) } : { x: 0, y: 0 };
    setFocus({ x: offset.x + building.x + w / 2, y: offset.y + building.y + h / 2 });
    // Erst nach dem Schließen öffnen, sonst überlagern sich die Sheets.
    setTimeout(() => selectTile({ x: building.x, y: building.y, place: at }));
  }

  /** Schließen meldet sich erst danach: Ein inzwischen geöffnetes anderes Sheet bleibt offen. */
  const leave = (name) => () => setPanel((open) => (open === name ? null : open));

  /** Aus der Versorgungsübersicht zu einem Ort springen und sein Sheet öffnen. */
  function showSupply(kind, item) {
    setPanel(null);
    if (kind === 'station') return openLode(item.lode);
    if (kind === 'outpost') return jumpTo({ kind: 'build', id: item.buildings.find((b) => b.type === 'command').id });
    const { x, y } = towerSpot(state, item);
    setFocus({ x: x + 0.5 - home.origin.x, y: deltaY(world, home.origin.y, y + 0.5) });
    // Erst nach dem Schließen öffnen, sonst überlagern sich die Sheets.
    return setTimeout(() => setTowerId({ tower: item.id }));
  }

  /** Auf die Fundstelle springen und ihr Sheet öffnen. */
  function openLode(key) {
    const lode = lodeByKey(world, state.seed, key);
    setFocus({ x: lode.x + 1.5 - home.origin.x, y: deltaY(world, home.origin.y, lode.y + 1.5) });
    // Gesehen: Die Meldung ist damit für alle erledigt, die Fundstellen stehen ja auf der Karte.
    setState((s) =>
      Object.values(s.found).some(Boolean)
        ? { ...s, found: Object.fromEntries(Object.keys(s.found).map((k) => [k, false])) }
        : s,
    );
    setTimeout(() => setLodeKey(key));
  }

  const worldIndex = (point) =>
    wrapY(world, Math.floor(point.y)) * world.w + Math.min(world.w - 1, Math.max(0, Math.floor(point.x)));

  /** Turm setzen, vorgeschlagen wird die beste Stelle. */
  function placeTower() {
    const best = bestTowerSpot(state);
    const at = best ?? worldIndex(state.stations[0] ?? { x: home.origin.x, y: home.origin.y });
    setPanel(null);
    setRoadAt(null);
    setFollow(null);
    overlay.close();
    setPlacing(at);
    const [x, y] = [at % world.w, Math.floor(at / world.w)];
    overlay.fitTo([
      { x: x - 9, y: y - 9 },
      { x: x + 9, y: y + 9 },
    ]);
  }

  /** Den gesehenen Teil eines Überfalls einzeichnen. */
  function showRaid(raid) {
    setPanel(null);
    const { strength, power, holds, wave } = raidOutlook(state, raid);
    const way = tilePoints(world, knownWay(state, raid));
    const text = `${WAVES[wave].name}: Stärke ${strength}, Abwehr ${power}: ${holds ? 'hält' : 'kommt durch'}.`;
    // Nur das letzte Stück gesehen: Der Rest liegt im Dunkeln.
    const hidden = way.length < raid.tiles.length ? ' Der Rest des Wegs ist unerforscht.' : '';
    overlay.showLines(text + hidden, [{ points: way.length > 1 ? way : [way[0], way[0]], color: RAID_COLOR }]);
  }

  // Im Rückblick ist zu Beginn noch alles heil, der Schaden entsteht vor den Augen.
  const replaying = overlay.shown?.replay?.entry;
  const shownState = useMemo(() => (replaying ? beforeRaid(state, replaying) : state), [replaying, state]);

  /** Vergangenen Überfall list[index] auf der Karte abspielen. */
  function playRaid(list, index) {
    setPanel(null);
    setFollow(null);
    const entry = list[index];
    const way = tilePoints(world, knownWay(state, entry));
    overlay.showLines(replayText(state, entry, index, list.length, now), [{ points: way.length > 1 ? way : [way[0], way[0]], color: RAID_COLOR }], {
      replay: { id: `${entry.id}/${Date.now()}`, entry, start: Date.now(), at: 0, speed: overlay.shown?.replay?.speed ?? 1, list, index },
    });
  }

  /** Straße zu einem Ziel planen, mit from von diesem Außenposten aus. */
  function planRoad(stationId, from = null) {
    setLodeKey(null);
    setTileOpen(false);
    setFollow(null);
    setRoadNote(false);
    planner.open({ road: stationId, from });
    // Anfang, Ziel und Vorschlag zusammen ins Bild holen.
    const { plan: way } = roadOffer(state, stationId, [], from);
    if (!way) return;
    const target = stationRect(roadTarget(state, stationId));
    const points = tilePoints(world, way.tiles);
    // Beginnt der Weg am Baufeld oder an einem Außenposten, gehört auch dessen Mitte ins Bild.
    const start = from === null ? { ...home.origin, w: state.base.w, h: state.base.h } : roadTarget(state, from);
    const atStart = from !== null || distance(world, { x: points[0].x - 0.5, y: points[0].y - 0.5 }, start) < start.w + start.h;
    const near = (x, y, at) => ({ x, y: at.y + deltaY(world, at.y, y) });
    overlay.fitTo([
      ...points,
      ...(atStart ? [near(start.x + start.w / 2, start.y + start.h / 2, points[0])] : []),
      near(target.x + target.w / 2, target.y + target.h / 2, points.at(-1)),
    ]);
  }

  /** Den Versorgungsweg zu einem Ort einzeichnen, eine Linie je Teilstrecke. */
  function showWay(id) {
    setLodeKey(null);
    setTileOpen(false);
    setFollow(null);
    const target = roadTarget(state, id);
    const legs = roadLegs(state, target);
    const names = [null, ...legs.map((leg) => leg.to)].map((at) => targetName(state, at, figures.faction)).join(' › ');
    const tiles = legs.reduce((sum, leg) => sum + leg.tiles.length, 0);
    const ok = isConnected(state, target);
    const lines = legs.map((leg) => {
      const points = tilePoints(world, leg.tiles);
      return { points: points.length > 1 ? points : [points[0], points[0]], color: ok ? '#7ddc6f' : RAID_COLOR };
    });
    overlay.showLines(`${names} · ${tiles} Kacheln${ok ? '' : ' · unterbrochen, hier kommt gerade nichts an'}`, lines);
  }

  /** Neuer Zwischenpunkt; gibt seine Nummer zurück, damit er gleich weitergezogen werden kann. */
  function addRoadPoint(point) {
    if (route.points.length >= ROAD_MAX_POINTS || !offer.plan) return -1;
    const target = stationRect(roadTarget(state, building));
    // Der Weg beginnt nicht immer an der Basis, sondern oft an einem Außenposten.
    const [from] = tilePoints(world, offer.plan.tiles);
    const next = insertPoint(world, from, route.points, { x: target.x + target.w / 2, y: target.y + target.h / 2 }, point);
    if (!roadOffer(state, building, next.points, roadFrom).plan) {
      setRoadNote(true);
      return -1;
    }
    planner.set(next.points);
    return next.index;
  }

  /** Fehlt Titan: zur nächsten bekannten Fundstelle ohne Station, sonst eine Sonde planen. */
  function findTitan() {
    const taken = new Set(state.stations.map((s) => s.lode));
    const titan = lodesOf(world, state.seed)
      .filter((l) => l.kind === 'titan' && l.key in state.found && !taken.has(l.key))
      .sort((a, b) => fromHome(a) - fromHome(b))[0];
    setTileOpen(false);
    const own = state.stations.find((s) => lodeByKey(world, state.seed, s.lode).kind === 'titan');
    if (titan && !own) openLode(titan.key);
    else if (own) openLode(own.lode);
    else setTimeout(() => planRouteFrom());
  }

  /** Tipp auf freies Land: Sobald es Außenposten gibt, erst fragen. */
  function tapGround(point) {
    if (mode || overlay.shown) return;
    if (coreLevel(state.base) < outpostCore(state) || !isKnown(state, world, point.x, point.y)) planRouteFrom(point);
    else setGround(point);
  }

  /** Planen: für eine neue Sonde, sonst für die erste in der Luft. */
  function planRouteFrom(point) {
    if (mode || overlay.shown) return;
    // Eine Abwurfsonde lässt sich nicht umlenken.
    const target = freeProbes(state, Date.now()) ? null : (state.probes.find((p) => !PROBES[p.kind].fall)?.id ?? null);
    setFollow(null);
    planner.open(target, point);
  }

  function launch() {
    const { target, points } = route;
    setState((s) => {
      if (offer) return startRoad(s, target.road, points, Date.now(), target.from);
      return target === null
        ? startProbe(s, world, points, Date.now(), farProbe)
        : redirectProbe(s, world, target, points, Date.now(), farProbe);
    });
    setFarProbe(false);
    setRoadNote(false);
    planner.close();
  }

  /** Grobe Entfernung einer Fundstelle zur Basis. */
  const fromHome = (l) => Math.abs(l.x - home.origin.x) + Math.abs(deltaY(world, home.origin.y, l.y));
  // Gemeldet wird die nächste neue Fundstelle.
  const news = lodesOf(world, state.seed)
    .filter((l) => state.found[l.key])
    .sort((a, b) => fromHome(a) - fromHome(b))[0]?.key;

  const lost = state.probeLosses.find((loss) => loss.unread);

  /** Zur Absturzstelle springen; die Meldung ist damit gelesen. */
  function showLoss({ x, y }) {
    setState((s) => ({ ...s, probeLosses: s.probeLosses.map((l) => ({ ...l, unread: false })) }));
    onView({ x, y: wrapY(world, y), tile: 14 });
  }

  // Während etwas geplant oder abgespielt wird, stört keine Meldung.
  const busy = Boolean(route || mode || founding || overlay.shown || placing !== null);
  const warning = busy ? null : raidWarning(state, now);
  const movingName = layout.selected && buildingName(layout.selected.type, figures.faction);

  return (
    <section className="map" aria-labelledby="tab-title">
      <h1 id="tab-title" className="visually-hidden">
        Karte
      </h1>
      <WorldMap
        mapRef={mapRef}
        seed={state.seed}
        world={world}
        homes={homes}
        home={home}
        base={state.base}
        now={now}
        selected={tileOpen ? tile : null}
        stalled={stalled}
        extras={{ ...mapExtras(state, tileOpen && !tile?.place ? tile : null, layout.ghost?.place ? null : layout.ghost), starved }}
        ghost={layout.ghost}
        onGhost={layout.aim}
        focus={focus}
        onTile={selectTile}
        onSite={(next) => {
          if (mode || overlay.shown) return;
          setSite(next);
          setSiteOpen(true);
        }}
        onGround={tapGround}
        founding={founding && { ...founding, ok: foundOk }}
        onFounding={(point) => (placing === null ? setFounding(outpostAnchor(world, point)) : setPlacing(worldIndex(point)))}
        towerGhost={spot && { ...spot, ok: towerSpotBlocker(state, placing) === null }}
        ranges={ranges ?? undefined}
        hits={hits ?? undefined}
        onTower={(id) => !mode && !overlay.shown && setTowerId(id)}
        defence={
          coreLevel(state.base) >= towerCore(state) && (
            <button
              type="button"
              className={raidAlert(state) ? 'map__icon--alert' : undefined}
              aria-label={`Überfälle und Abwehr${raidAlert(state) ? ', braucht Aufmerksamkeit' : ''}`}
              title="Überfälle und Abwehr"
              disabled={Boolean(mode || route || founding || overlay.shown || placing !== null)}
              onClick={() => setPanel('raids')}
            >
              <PixelIcon id="shield" size={24} />
            </button>
          )
        }
        onProbe={(id) => !mode && !overlay.shown && setProbeId(id)}
        plan={plan?.points}
        road={plan?.road}
        onRoadInsert={addRoadPoint}
        onRoadRemove={(index) => planner.set(route.points.filter((p, i) => i !== index))}
        onLode={(key) => !mode && !overlay.shown && setLodeKey(key)}
        onRoad={(at) => !mode && !overlay.shown && setRoadAt(at)}
        onRoutePoint={offer ? addRoadPoint : planner.add}
        onRouteDrag={planner.drag}
        danger={danger}
        follow={follow}
        onUnfollow={() => setFollow(null)}
        allSight={devView.sight}
        replay={overlay.shown?.replay}
        lines={siege?.lines ?? overlay.shown?.lines}
        fit={overlay.fit}
        showFps={showFps}
        devMode={devMode}
        state={shownState}
        figures={figures}
      />
      {placing !== null ? (
        <TowerBar state={state} setState={setState} i={placing} onClose={() => setPlacing(null)} />
      ) : founding ? (
        <FoundBar state={state} setState={setState} at={founding} onClose={() => setFounding(null)} />
      ) : plan ? (
        <div className="map__edit">
          <p className="map__hint" role="status">
            {offer && roadNote ? 'Da geht keine Straße lang (Ungesehenes oder belegt). ' : ''}
            {plan.hint}
          </p>
          <div className="map__row">
            <button type="button" className="main-action" disabled={plan.blocker !== null} onClick={launch}>
              {offer ? 'Bauen' : plan.fall ? 'Abwerfen' : 'Losfliegen'}
            </button>
            {!offer && !plan.fall && (farProbe || state.res.helium >= FAR_PROBE_HELIUM) && (
              <button type="button" aria-pressed={farProbe} onClick={() => setFarProbe((v) => !v)}>
                Fern
              </button>
            )}
            <button type="button" disabled={!route.points.length} onClick={planner.undo}>
              Rückgängig
            </button>
            <button type="button" onClick={planner.close}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : mode ? (
        <div className="map__edit">
          <p className="map__hint" role="status">
            {!layout.valid && layout.alone && 'Hier fehlt der Anschluss. '}
            {isSwarm(state) && layout.ghost && !economyOf(state).touchFree.includes(layout.ghost.type) && 'Nur orange Felder: direkt an einem Gebäude. '}
            {mode.kind === 'place'
              ? `${buildingName(mode.type, figures.faction)}: antippen oder ziehen`
              : movingName
                ? `${movingName}: neue Stelle antippen oder ziehen`
                : 'Umbauen: Gebäude antippen'}
          </p>
          <div className="map__row">
            <button type="button" className="main-action" disabled={!layout.valid} onClick={layout.confirm}>
              {mode.kind === 'place' ? 'Hier bauen' : 'Hierhin'}
            </button>
            {mode.kind === 'move' && (
              <button type="button" disabled={mode.history.length === 0} onClick={layout.undo}>
                Rückgängig
              </button>
            )}
            <button type="button" onClick={layout.close}>
              {mode.kind === 'place' ? 'Abbrechen' : 'Fertig'}
            </button>
          </div>
        </div>
      ) : overlay.shown ? (
        <div className="map__edit">
          <p className="map__hint" role="status">
            {overlay.shown.hint}
          </p>
          {overlay.shown.replay && (
            <ReplayBar
              state={state}
              look={figures.faction}
              replay={overlay.shown.replay}
              onChange={(replay) => overlay.update({ replay })}
              onSeen={(id) => setState((s) => markSeen(s, id))}
              onClose={overlay.close}
            />
          )}
          <div className="map__row">
            {overlay.shown.replay && (
              <>
                <button type="button" onClick={() => playRaid(overlay.shown.replay.list, overlay.shown.replay.index)}>
                  Nochmal
                </button>
                {overlay.shown.replay.index + 1 < overlay.shown.replay.list.length && (
                  <button
                    type="button"
                    onClick={() => {
                      const { entry, list, index } = overlay.shown.replay;
                      setState((s) => markSeen(s, entry.id));
                      playRaid(list, index + 1);
                    }}
                  >
                    Nächster
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              className="main-action"
              onClick={() => {
                const { replay } = overlay.shown;
                if (replay) setState((s) => markSeen(s, replay.entry.id));
                overlay.close();
              }}
            >
              Schließen
            </button>
          </div>
        </div>
      ) : (
        <div className="map__row">
          <MainButton
            state={state}
            now={now}
            onCollect={() => setState(collect)}
            onIgnite={() => setState(ignite)}
            onCrew={(sheet, job) => (sheet ? setPanel('crew') : jumpTo(job))}
          />
          <button
            type="button"
            className="map__icon"
            aria-label="Sonde"
            title="Sonde"
            onClick={() => (freeProbes(state, now) || !state.probes.length ? planRouteFrom() : setProbeId(state.probes[0].id))}
          >
            <PixelIcon id="probe" size={24} />
          </button>
          <button type="button" className={`map__icon${hungryOutside ? ' map__icon--alert' : ''}`} aria-label={hungryOutside ? 'Lager, draußen fehlt Versorgung' : 'Lager'} title="Lager" onClick={() => setPanel('store')}>
            <PixelIcon id="store" size={24} />
          </button>
          {isSwarm(state) ? (
            <button type="button" className="map__icon" aria-label={`Drohnen: ${state.people.staff}`} title="Schwarm" onClick={() => setPanel('people')}>
              <PixelIcon id="people" size={24} />
              <small>{state.people.staff}</small>
            </button>
          ) : (
            <button
              type="button"
              className={`map__icon${state.people.hungry ? ' map__icon--alert' : ''}`}
              aria-label={`Leute: ${state.people.staff}${state.people.hungry ? ', sie hungern' : ''}`}
              title="Leute"
              onClick={() => setPanel('people')}
            >
              <PixelIcon id="people" size={24} />
              <small>{state.people.staff}{state.people.hungry && ' !'}</small>
            </button>
          )}
        </div>
      )}
      <TileSheet
        state={state}
        setState={setState}
        now={now}
        accent={FACTIONS[figures.faction].accent}
        tile={tileOpen ? tile : null}
        onClose={() => setTileOpen(false)}
        onTitan={findTitan}
        onPlace={(type, at) => layout.place(type, at)}
        onMove={(building, at) => layout.rearrange(building, at)}
        onRoad={planRoad}
        onWay={showWay}
      />
      <RaidSheet
        open={panel === 'raids'}
        onClose={() => setPanel(null)}
        state={state}
        setState={setState}
        now={now}
        onTower={placeTower}
        onReplay={() => playRaid(replays(state), 0)}
        onShow={showRaid}
      />
      <TowerSheet id={towerId} state={state} setState={setState} now={now} onClose={() => setTowerId(null)} />
      <StoreSheet open={panel === 'store'} onClose={leave('store')} state={state} setState={setState} onSupply={() => setPanel('supply')} />
      <SupplySheet open={panel === 'supply'} onClose={leave('supply')} state={state} now={now} onJump={showSupply} />
      <AwaySheet open={panel === 'away'} onClose={() => { leave('away')(); setState((s) => ({ ...s, away: null })); }} state={state} />
      {isSwarm(state) ? (
        <SwarmSheet open={panel === 'people'} onClose={() => setPanel(null)} state={state} setState={setState} now={now} />
      ) : (
        <PeopleSheet open={panel === 'people'} onClose={() => setPanel(null)} state={state} now={now} />
      )}
      <CrewSheet
        open={panel === 'crew'}
        onClose={() => setPanel(null)}
        state={state}
        setState={setState}
        now={now}
        onJump={jumpTo}
      />
      <SiteSheet
        world={world}
        state={state}
        allSight={devView.sight}
        plot={plot}
        setState={setState}
        site={siteOpen ? site : null}
        now={now}
        onView={onView}
        onRoute={(target, name) => {
          setSiteOpen(false);
          overlay.showRoute(target.x, target.y, name);
        }}
        onClose={() => setSiteOpen(false)}
      />
      <LodeSheet
        lodeKey={lodeKey}
        state={state}
        setState={setState}
        now={now}
        onClose={() => setLodeKey(null)}
        onRoad={planRoad}
        onWay={showWay}
      />
      <GroundSheet
        at={ground}
        state={state}
        onClose={() => setGround(null)}
        onProbe={(point) => {
          setGround(null);
          setTimeout(() => planRouteFrom(point));
        }}
        onFound={(point) => {
          setGround(null);
          setFounding(outpostAnchor(world, point));
        }}
      />
      <RoadSheet at={roadAt} state={state} setState={setState} now={now} onClose={() => setRoadAt(null)} />
      <ProbeSheet
        id={probeId}
        world={world}
        state={state}
        setState={setState}
        now={now}
        onClose={() => setProbeId(null)}
        onRoute={(id) => {
          setProbeId(null);
          setFollow(null);
          planner.open(id);
        }}
        onFollow={(id) => {
          setProbeId(null);
          setFollow(id);
        }}
      />
      {warning && (
        <button
          type="button"
          className="map__notice map__notice--alarm"
          onClick={() => {
            setState((s) => readWarning(s, warning));
            setPanel('raids');
          }}
        >
          {warningText(state, warning, now)} <strong>Ansehen</strong>
        </button>
      )}
      {!warning && !state.notice && !lost && state.raidNews && !busy && (
        <button
          type="button"
          className="map__notice"
          onClick={() => {
            const { won, lost: through } = state.raidNews;
            setState((s) => ({ ...s, raidNews: null }));
            const list = replays(state).slice(0, won + through);
            if (list.length) playRaid(list, 0);
            else setPanel('raids');
          }}
        >
          {raidNewsText(state.raidNews)} <strong>Abspielen</strong>
        </button>
      )}
      {!warning && !state.notice && !lost && !state.raidNews && !state.away && news && !busy && (
        <button type="button" className="map__notice" onClick={() => openLode(news)}>
          {STATION_KINDS[lodeByKey(world, state.seed, news).kind].resource === 'titan' ? 'Titan' : 'Helium-3'} gefunden.{' '}
          <strong>Ansehen</strong>
        </button>
      )}
      {!warning && !state.notice && !lost && !state.raidNews && state.away && !busy && panel !== 'away' && (
        <button type="button" className="map__notice" onClick={() => setPanel('away')}>
          {awayText(state.away)} <strong>Ansehen</strong>
        </button>
      )}
      {!warning && !state.notice && lost && !overlay.shown && (
        <button type="button" className="map__notice" onClick={() => showLoss(lost)}>
          {probeName(lost.kind)}: abgeschossen von {SHOOTERS[lost.by]}. <strong>Ansehen</strong>
        </button>
      )}
      {!warning && state.notice && (
        <button type="button" className="map__notice" onClick={() => setState((s) => ({ ...s, notice: null }))}>
          {state.notice.raids && 'Neu: Ab Kern 5 überfallen Streuner deine Straßen, frühestens in 24 Stunden. Stelle Türme auf (Knopf mit dem Schild). '}
          {state.notice.faction && 'Neu: Türme, Wachen und Straßen haben jetzt eigene Regeln je Fraktion. Du brauchst weniger Türme, sie sind viel stärker, brauchen aber Energie. '}
          {state.notice.home && 'Neu: Ab Kern 5 greift regelmäßig ein Nest deine Hauptbasis an, frühestens in 24 Stunden. Baue Plasmatürme und eine Wachstube (Baumenü, Verteidigung). '}
          {state.notice.probes && 'Neu: Sonden, Arkologie, Großschmelze und Plasmakraftwerk können jetzt je Fraktion etwas Eigenes. Tippe sie an. '}
          {state.notice.people && 'Neu: Deine Leute bauen jetzt selbst und essen mit. '}
          {state.notice.towers &&
            `Neu: Aus je drei Plasmatürmen ist ein großer geworden (2 × 2), mit dreifacher Kraft. Versetzen kostet nichts, stell sie an den Weg der Streuner. ${
              state.notice.towers.refund > 0 ? `${formatAmount(state.notice.towers.refund)} Legierung erstattet. ` : ''
            }`}
          {state.notice.guns &&
            `Neu: Auch in den Außenposten stehen jetzt große Türme (2 × 2). Aus je zwei Geschütztürmen ist einer geworden, mit doppelter Kraft. ${
              state.notice.guns.refund > 0 ? `${formatAmount(state.notice.guns.refund)} Legierung erstattet. ` : ''
            }`}
          {state.notice.refund !== undefined &&
            'Neu: Sonden fliegen den Weg, den du antippst. Außer Sicht bleibt alles auf dem letzten Stand.'}
          {state.notice.energy > 0 && ` Deine Sektorsonde ist zurück, ${formatAmount(state.notice.energy)} Energie erstattet.`}
          {state.notice.refund > 0 &&
            ` Außenposten und Sperren sind abgebaut, du hast ${formatAmount(state.notice.refund)} Legierung zurück.`}{' '}
          <strong>OK</strong>
        </button>
      )}
    </section>
  );
}
