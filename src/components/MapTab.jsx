import { useState } from 'react';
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
  flightSeconds,
} from '../game/probes.js';
import { PROBE_TILE_COST } from '../game/balance.js';
import { wrapY } from '../game/ring.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { mainAction } from '../game/mainAction.js';
import { buildingAt, moveBuilding, queueSlots, secondsLeft } from '../game/build.js';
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
import { useOverlay } from './useOverlay.js';
import { formatAmount, formatCountdown } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { SiteSheet } from './SiteSheet.jsx';
import { isStalled } from './status.js';
import { StoreSheet } from './StoreSheet.jsx';
import { TileSheet } from './TileSheet.jsx';
import { useLayoutMode } from './useLayoutMode.js';
import { WorldMap } from './WorldMap.jsx';

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

const SHOOTERS = { position: 'einer Stellung', boss: 'einem Boss', ai: 'einer KI-Basis', patrol: 'einer Patrouille' };

const minutes = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`);

/** Was zum geplanten Weg in der Zeile steht, und ob er losfliegen darf. */
function planSummary(state, world, now, route) {
  const probe = state.probes.find((p) => p.id === route.target);
  const from = probe ? probeAt(probe, now) : homeCentre(state, world);
  const points = orderRoute(state, world, from, route.points);
  const tiles = route.points.length ? routeTiles(points) : 0;
  const danger = dangerFields(state, world, now);
  const crossed = routeDanger(world, points, danger);
  const cost = probe ? PROBE_TILE_COST * tiles - refundOf(probe, now) : launchCost(tiles);
  let blocker = null;
  if (!probe) blocker = probeBlocker(state, world, route.points, now);
  else if (!route.points.length) blocker = 'points';
  else if (cost > state.res.energy) blocker = 'cost';
  const wait = Math.min(...state.probeReady) - now;
  const problem = {
    none: 'Keine Sonde frei.',
    rebuild: `Ersatz in ${formatCountdown(wait / 1000)}.`,
    cost: 'Zu wenig Energie.',
    points: 'Tippe an, wohin die Sonde fliegen soll.',
  }[blocker];
  const energy = cost < 0 ? `+${formatAmount(-cost)}` : formatAmount(cost);
  const line = `${tiles} von ${probeRange(state)} Kacheln · ${energy} Energie · ${minutes(flightSeconds(tiles))}`;
  const warning = crossed ? `Führt durch ${crossed} ${crossed === 1 ? 'Schussfeld' : 'Schussfelder'}.` : null;
  return { points, danger, blocker, hint: [route.points.length ? line : null, problem, warning].filter(Boolean).join(' · ') };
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
  const charge = coil ? state.charge / coilCapacity(coil) : 0;
  return { queue: state.queue, charge, boost: isBoosting(state), cooled, merges };
}

/** Der zweizeilige Haupt-Knopf: oben die Aktion, unten klein die Trupps. */
function MainButton({ state, now, onCollect, onIgnite, onCrew }) {
  const action = mainAction(state);
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  const places = queueSlots(state.base);
  // Mit mehreren Trupps oder einer Warteschlange gibt es mehr zu sehen als eine Baustelle.
  const sheet = slots > 1 || places > 0;
  const next = jobs[0];
  const target = next && jobTarget(state, next, now);
  const left = target && formatCountdown(target.seconds);

  let title;
  let detail = target ? `Trupps ${jobs.length}/${slots} · nächster in ${left}` : slots > 1 ? `Trupps 0/${slots}` : 'Trupp frei';
  if (action.type === 'ignite') {
    title = 'Spule zünden';
  } else if (action.type === 'collect') {
    title = `Einsammeln: ${action.amounts.map(({ id, amount }) => `${formatAmount(amount)} ${NAMES[id]}`).join(', ')}`;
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
  const [panel, setPanel] = useState(null); // 'store' | 'crew'
  const [focus, setFocus] = useState(null);
  const layout = useLayoutMode(state, setState);
  const { mode } = layout;
  const [probeId, setProbeId] = useState(null);
  const [follow, setFollow] = useState(null);
  const planner = useRouteMode((target, points) => {
    const probe = state.probes.find((p) => p.id === target);
    const from = probe ? probeAt(probe, Date.now()) : homeCentre(state, world);
    return orderRoute(state, world, from, points).slice(1);
  });
  const { route } = planner;
  const plan = route && planSummary(state, world, now, route);
  // Test-Modus: alle Schussfelder zeigen.
  const danger = devView.fields ? dangerFields({ ...state, known: devView.all, seen: devView.homes }, world, now) : (plan?.danger ?? []);
  // Von hier aus zählen Entfernungen und Wege.
  const plot = { ...home.origin, w: state.base.w, h: state.base.h };
  const overlay = useOverlay(world, plot);

  const stalled = new Set(
    [...buildingStatuses(state)]
      .filter(([id, status]) => isStalled(status, state.base.buildings.find((b) => b.id === id).type))
      .map(([id]) => id),
  );

  function selectTile(next) {
    if (mode) return layout.tap(next);
    overlay.close();
    setTile(next);
    setTileOpen(true);
    return undefined;
  }

  /** Zu einem Auftrag springen: ins Gebäude. */
  function jumpTo(job) {
    setPanel(null);
    const building = state.base.buildings.find((b) => b.id === job.id);
    const { w, h } = BUILDINGS[building.type];
    setFocus({ x: building.x + w / 2, y: building.y + h / 2 });
    // Erst nach dem Schließen öffnen, sonst überlagern sich die Sheets.
    setTimeout(() => selectTile({ x: building.x, y: building.y }));
  }

  /** Planen: für eine neue Sonde, sonst für die erste in der Luft. */
  function planRouteFrom(point) {
    if (mode || overlay.shown) return;
    const target = freeProbes(state, Date.now()) ? null : (state.probes[0]?.id ?? null);
    setFollow(null);
    planner.open(target, point);
  }

  function launch() {
    const { target, points } = route;
    setState((s) =>
      target === null ? startProbe(s, world, points, Date.now()) : redirectProbe(s, world, target, points, Date.now()),
    );
    planner.close();
  }

  const lost = state.probeLosses.find((loss) => loss.unread);

  /** Zur Absturzstelle springen; die Meldung ist damit gelesen. */
  function showLoss({ x, y }) {
    setState((s) => ({ ...s, probeLosses: s.probeLosses.map((l) => ({ ...l, unread: false })) }));
    onView({ x, y: wrapY(world, y), tile: 14 });
  }

  const movingName = layout.selected && buildingName(layout.selected.type);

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
        extras={mapExtras(state, tileOpen ? tile : null, layout.ghost)}
        ghost={layout.ghost}
        onGhost={layout.aim}
        focus={focus}
        onTile={selectTile}
        onSite={(next) => {
          if (mode || overlay.shown) return;
          setSite(next);
          setSiteOpen(true);
        }}
        onGround={planRouteFrom}
        onProbe={(id) => !mode && !overlay.shown && setProbeId(id)}
        plan={plan?.points}
        onRoutePoint={planner.add}
        onRouteDrag={planner.drag}
        danger={danger}
        follow={follow}
        onUnfollow={() => setFollow(null)}
        allSight={devView.sight}
        lines={overlay.shown?.lines}
        fit={overlay.fit}
        showFps={showFps}
        devMode={devMode}
        state={state}
        figures={figures}
      />
      {plan ? (
        <div className="map__edit">
          <p className="map__hint" role="status">
            {plan.hint}
          </p>
          <div className="map__row">
            <button type="button" className="main-action" disabled={plan.blocker !== null} onClick={launch}>
              Losfliegen
            </button>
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
            {mode.kind === 'place'
              ? `${buildingName(mode.type)}: antippen oder ziehen`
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
          <div className="map__row">
            <button type="button" className="main-action" onClick={overlay.close}>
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
          <button type="button" className="map__icon" aria-label="Lager" title="Lager" onClick={() => setPanel('store')}>
            <PixelIcon id="store" size={24} />
          </button>
        </div>
      )}
      <TileSheet
        state={state}
        setState={setState}
        now={now}
        accent={FACTIONS[figures.faction].accent}
        tile={tileOpen ? tile : null}
        onClose={() => setTileOpen(false)}
        onPlace={(type, at) => layout.place(type, at)}
        onMove={(building) => layout.rearrange(building)}
      />
      <StoreSheet open={panel === 'store'} onClose={() => setPanel(null)} state={state} setState={setState} />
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
        site={siteOpen ? site : null}
        now={now}
        onView={onView}
        onRoute={(target, name) => {
          setSiteOpen(false);
          overlay.showRoute(target.x, target.y, name);
        }}
        onClose={() => setSiteOpen(false)}
      />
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
      {!state.notice && lost && (
        <button type="button" className="map__notice" onClick={() => showLoss(lost)}>
          Sonde abgeschossen von {SHOOTERS[lost.by]}. <strong>Ansehen</strong>
        </button>
      )}
      {state.notice && (
        <button type="button" className="map__notice" onClick={() => setState((s) => ({ ...s, notice: null }))}>
          Neu: Sonden fliegen den Weg, den du antippst. Außer Sicht bleibt alles auf dem letzten Stand.
          {state.notice.energy > 0 && ` Deine Sektorsonde ist zurück, ${formatAmount(state.notice.energy)} Energie erstattet.`}
          {state.notice.refund > 0 &&
            ` Außenposten und Sperren sind abgebaut, du hast ${formatAmount(state.notice.refund)} Legierung zurück.`}{' '}
          <strong>OK</strong>
        </button>
      )}
    </section>
  );
}
