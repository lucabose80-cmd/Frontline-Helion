import { useState } from 'react';
import { activeBuild, secondsLeft } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';
import { formatCountdown } from './format.js';
import { SiteSheet } from './SiteSheet.jsx';
import { TileSheet } from './TileSheet.jsx';
import { WorldMap } from './WorldMap.jsx';

export function MapTab({ state, setState, now, mapRef, world, homes, home, showFps, devMode, figures, onView }) {
  const [tile, setTile] = useState(null);
  const [tileOpen, setTileOpen] = useState(false);
  const [site, setSite] = useState(null);
  const [siteOpen, setSiteOpen] = useState(false);
  const active = activeBuild(state.base);

  function selectTile(next) {
    setTile(next);
    setTileOpen(true);
  }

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
        onTile={selectTile}
        onSite={(next) => {
          setSite(next);
          setSiteOpen(true);
        }}
        showFps={showFps}
        devMode={devMode}
        state={state}
        figures={figures}
      />
      <div className="map__row">
        <button
          type="button"
          className="crew"
          data-testid="crew"
          disabled={!active}
          onClick={() => selectTile({ x: active.x, y: active.y })}
        >
          {active
            ? `${BUILDINGS[active.type].name}: noch ${formatCountdown(secondsLeft(active, now))}`
            : 'Bautrupp frei: Kachel antippen'}
        </button>
      </div>
      <TileSheet
        state={state}
        setState={setState}
        now={now}
        tile={tileOpen ? tile : null}
        onClose={() => setTileOpen(false)}
      />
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
