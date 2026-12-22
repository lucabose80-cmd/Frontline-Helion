import { useState } from 'react';
import { FACTIONS } from '../render/figures/sprites.js';
import { mainAction } from '../game/mainAction.js';
import { secondsLeft } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';
import { crewJobs, crewSlots } from '../game/crews.js';
import { buildingStatuses, collect } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { CrewSheet } from './CrewSheet.jsx';
import { formatAmount, formatCountdown } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';
import { SiteSheet } from './SiteSheet.jsx';
import { isStalled } from './status.js';
import { StoreSheet } from './StoreSheet.jsx';
import { TileSheet } from './TileSheet.jsx';
import { useLayoutMode } from './useLayoutMode.js';
import { WorldMap } from './WorldMap.jsx';

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

/** Der zweizeilige Haupt-Knopf: oben die Aktion, unten klein die Trupps. */
function MainButton({ state, now, onCollect, onCrew }) {
  const action = mainAction(state);
  const jobs = crewJobs(state);
  const slots = crewSlots(state);
  const next = jobs[0];
  const building = next && state.base.buildings.find((b) => b.id === next.id);
  const left = building && formatCountdown(secondsLeft(building, now));

  let title;
  let detail = building ? `Trupps ${jobs.length}/${slots} · nächster in ${left}` : slots > 1 ? `Trupps 0/${slots}` : 'Trupp frei';
  if (action.type === 'collect') {
    title = `Einsammeln: ${action.amounts.map(({ id, amount }) => `${formatAmount(amount)} ${NAMES[id]}`).join(', ')}`;
  } else if (jobs.length < slots) {
    title = slots > 1 ? 'Bautrupp frei' : 'Bautrupp frei: Kachel antippen';
    if (slots === 1) detail = '';
  } else if (slots === 1) {
    title = `${BUILDINGS[building.type].name}: noch ${left}`;
    detail = '';
  } else title = 'Bautrupps ansehen';

  return (
    <button
      type="button"
      className="main-action"
      data-testid="main-action"
      disabled={action.type === 'crew' && slots === 1 && !building}
      onClick={() => (action.type === 'collect' ? onCollect() : onCrew(slots, building))}
    >
      <span>{title}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
}

export function MapTab({ state, setState, now, mapRef, world, homes, home, showFps, devMode, figures, onView }) {
  const [tile, setTile] = useState(null);
  const [tileOpen, setTileOpen] = useState(false);
  const [site, setSite] = useState(null);
  const [siteOpen, setSiteOpen] = useState(false);
  const [panel, setPanel] = useState(null); // 'store' | 'crew'
  const [focus, setFocus] = useState(null);
  const layout = useLayoutMode(state, setState);
  const { mode } = layout;

  const stalled = new Set(
    [...buildingStatuses(state)]
      .filter(([id, status]) => isStalled(status, state.base.buildings.find((b) => b.id === id).type))
      .map(([id]) => id),
  );

  function selectTile(next) {
    if (mode) return layout.tap(next);
    setTile(next);
    setTileOpen(true);
    return undefined;
  }

  function jumpTo(building) {
    const { w, h } = BUILDINGS[building.type];
    setPanel(null);
    setFocus({ x: building.x + w / 2, y: building.y + h / 2 });
    // Erst nach dem Schließen öffnen, sonst überlagern sich die Sheets.
    setTimeout(() => selectTile({ x: building.x, y: building.y }));
  }

  const movingName = layout.selected && BUILDINGS[layout.selected.type].name;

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
        ghost={layout.ghost}
        onGhost={layout.aim}
        focus={focus}
        onTile={selectTile}
        onSite={(next) => {
          if (mode) return;
          setSite(next);
          setSiteOpen(true);
        }}
        showFps={showFps}
        devMode={devMode}
        state={state}
        figures={figures}
      />
      {mode ? (
        <div className="map__edit">
          <p className="map__hint" role="status">
            {mode.kind === 'place'
              ? `${BUILDINGS[mode.type].name}: antippen oder ziehen`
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
      ) : (
        <div className="map__row">
          <MainButton
            state={state}
            now={now}
            onCollect={() => setState(collect)}
            onCrew={(slots, building) => (slots > 1 ? setPanel('crew') : jumpTo(building))}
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
      <CrewSheet open={panel === 'crew'} onClose={() => setPanel(null)} state={state} now={now} onJump={jumpTo} />
      <SiteSheet
        world={world}
        home={home}
        site={siteOpen ? site : null}
        now={now}
        onView={onView}
        onClose={() => setSiteOpen(false)}
      />
    </section>
  );
}
