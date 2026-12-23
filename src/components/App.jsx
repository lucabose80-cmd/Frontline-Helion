import { useMemo, useRef, useState } from 'react';
import { FACTIONS } from '../render/figures/sprites.js';
import { DevPanel } from './DevPanel.jsx';
import { MapTab } from './MapTab.jsx';
import { ResourceBar } from './ResourceBar.jsx';
import { RingTab } from './RingTab.jsx';
import { TabBar } from './TabBar.jsx';
import { TabContent } from './TabContent.jsx';
import { TABS } from './tabs.js';
import { useFigureSettings } from './useFigureSettings.js';
import { useGame } from './useGame.js';
import { useWorld } from './useWorld.js';

const DEV_MODE = new URLSearchParams(window.location.search).get('dev') === '1';

export function App() {
  const { state, setState, now } = useGame();
  const [docked, setDocked] = useState(false);
  const { world, homes, home } = useWorld(state.seed, state.base, docked);
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const [showFps, setShowFps] = useState(false);
  const [jumps, setJumps] = useState(0);
  const figureSettings = useFigureSettings();
  const { figures } = figureSettings;
  const convoyNodes = useMemo(() => homes.filter((h) => !h.own).map((h) => h.node), [homes]);
  // Die Kamera bleibt beim Wechsel zwischen den Tabs erhalten, wird aber nicht gespeichert.
  const mapRef = useRef({ camera: null, seed: null });

  // camera null = zurück zur eigenen Basis.
  function showOnMap(camera) {
    if (camera) mapRef.current.camera = camera;
    else mapRef.current.seed = null;
    setActiveTab('map');
    setJumps((n) => n + 1);
  }

  function selectTab(id) {
    figureSettings.endDemo();
    setActiveTab(id);
  }

  const full = activeTab === 'map' || activeTab === 'ring';

  return (
    <div className="app">
      <header className="top">
        <ResourceBar state={state} accent={FACTIONS[figures.faction].accent} />
      </header>
      <main className={full ? 'stage stage--full' : 'stage'}>
        {DEV_MODE && (
          <DevPanel
            figureSettings={figureSettings}
            onDemo={() => {
              figureSettings.startDemo();
              showOnMap(null);
            }}
            setState={setState}
            showFps={showFps}
            docked={docked}
            onDock={() => setDocked((v) => !v)}
            onFps={() => setShowFps((v) => !v)}
            onRandomSpot={() =>
              showOnMap({ x: Math.random() * world.w, y: Math.random() * world.h, tile: 14 })
            }
          />
        )}
        {activeTab === 'map' ? (
          <MapTab
            key={jumps}
            state={state}
            setState={setState}
            now={now}
            mapRef={mapRef}
            world={world}
            homes={homes}
            home={home}
            showFps={showFps}
            devMode={DEV_MODE}
            figures={figures}
            onView={showOnMap}
            convoyNodes={convoyNodes}
          />
        ) : activeTab === 'ring' ? (
          <RingTab world={world} homes={homes} home={home} base={state.base} outposts={state.outposts} onJump={showOnMap} />
        ) : (
          <TabContent
            tab={TABS.find(({ id }) => id === activeTab)}
            figures={figures.shown}
            onFigures={figureSettings.toggle}
          />
        )}
      </main>
      <TabBar active={activeTab} onSelect={selectTab} />
    </div>
  );
}
