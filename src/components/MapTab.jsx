import { useState } from 'react';
import { FACTIONS } from '../render/figures/sprites.js';
import { mainAction } from '../game/mainAction.js';
import { outpostBlocker, startOutpost } from '../game/outposts.js';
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
import { PlaceSheet } from './PlaceSheet.jsx';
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

export function MapTab({ state, setState, now, mapRef, world, homes, home, showFps, devMode, figures, onView, convoyNodes }) {
  const [tile, setTile] = useState(null);
  const [tileOpen, setTileOpen] = useState(false);
  const [site, setSite] = useState(null);
  const [siteOpen, setSiteOpen] = useState(false);
  const [panel, setPanel] = useState(null); // 'store' | 'crew'
  const [focus, setFocus] = useState(null);
  const layout = useLayoutMode(state, setState);
  const { mode } = layout;
  const [placeKey, setPlaceKey] = useState(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const overlay = useOverlay(world, state, convoyNodes);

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

  function openPlace(key) {
    setPlaceKey(key);
    setPlaceOpen(true);
  }

  /** Zu einem Auftrag springen: ins Gebäude oder zum Ort draußen. */
  function jumpTo(job) {
    setPanel(null);
    if (job.kind === 'outpost') {
      const { node } = state.outposts.find((o) => o.id === job.id);
      overlay.centre(node);
      setTimeout(() => openPlace(node));
      return;
    }
    const building = state.base.buildings.find((b) => b.id === job.id);
    const { w, h } = BUILDINGS[building.type];
    setFocus({ x: building.x + w / 2, y: building.y + h / 2 });
    // Erst nach dem Schließen öffnen, sonst überlagern sich die Sheets.
    setTimeout(() => selectTile({ x: building.x, y: building.y }));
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
          if (next.kind === 'spot' || next.kind === 'cross') openPlace(next.key);
          else {
            setSite(next);
            setSiteOpen(true);
          }
        }}
        convoyNodes={convoyNodes}
        lines={overlay.shown?.lines}
        fit={overlay.fit}
        showFps={showFps}
        devMode={devMode}
        state={state}
        figures={figures}
      />
      {mode ? (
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
            {overlay.shown.confirm && (
              <button
                type="button"
                className="main-action"
                disabled={outpostBlocker(state, world, 'barrier', overlay.shown.key) !== null}
                onClick={() => {
                  setState((s) => startOutpost(s, world, 'barrier', overlay.shown.key, Date.now()));
                  overlay.close();
                }}
              >
                Sperre bauen
              </button>
            )}
            <button type="button" className={overlay.shown.confirm ? '' : 'main-action'} onClick={overlay.close}>
              {overlay.shown.confirm ? 'Abbrechen' : 'Schließen'}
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
        home={home}
        site={siteOpen ? site : null}
        now={now}
        state={state}
        onView={onView}
        onRoute={(target, name) => {
          setSiteOpen(false);
          overlay.showRoute(target.x, target.y, name);
        }}
        onClose={() => setSiteOpen(false)}
      />
      <PlaceSheet
        world={world}
        state={state}
        setState={setState}
        now={now}
        placeKey={placeOpen ? placeKey : null}
        onPreview={(key) => {
          setPlaceOpen(false);
          overlay.showBarrier(key);
        }}
        onRoute={(place, name) => {
          setPlaceOpen(false);
          overlay.showRoute(place.x, place.y, name);
        }}
        onClose={() => setPlaceOpen(false)}
      />
    </section>
  );
}
