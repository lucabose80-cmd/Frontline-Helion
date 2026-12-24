import { useRef, useState } from 'react';
import { revealRect } from '../game/sight.js';
import { raidWarning } from '../game/raiders.js';
import { useRaidAlarm } from './useRaidAlarm.js';
import { isDamaged } from '../render/effects/damage.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { DevPanel } from './DevPanel.jsx';
import { LookContext } from './look.js';
import { MapTab } from './MapTab.jsx';
import { ResourceBar } from './ResourceBar.jsx';
import { RingTab } from './RingTab.jsx';
import { TabBar } from './TabBar.jsx';
import { TabContent } from './TabContent.jsx';
import { TABS } from './tabs.js';
import { useFigureSettings } from './useFigureSettings.js';
import { useGame } from './useGame.js';
import { useWorld } from './useWorld.js';

/** Für "Schussfelder zeigen": so tun, als kenne man alles. */
const everything = (world, homes) => ({
  all: revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h }),
  homes: Object.fromEntries(homes.filter((h) => !h.own).map((h) => [h.index, 0])),
});

const DEV_MODE = new URLSearchParams(window.location.search).get('dev') === '1';

export function App() {
  const { state, setState, now } = useGame();
  const [docked, setDocked] = useState(false);
  const { world, homes, home } = useWorld(state.seed, state.base, docked);
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const [showFps, setShowFps] = useState(false);
  // Test-Modus, nur Anzeige: alle Schussfelder und alles in Sicht.
  const [view, setView] = useState({ fields: false, sight: false });
  const devView = view.fields ? { ...view, ...everything(world, homes) } : view;
  const [jumps, setJumps] = useState(0);
  const figureSettings = useFigureSettings(state.faction);
  const { figures } = figureSettings;
  const alarm = useRaidAlarm(state, now);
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
    <LookContext value={figures.faction}>
      <div className="app">
        <header className="top">
          <ResourceBar state={state} setState={setState} accent={FACTIONS[figures.faction].accent} />
        </header>
        <main className={full ? 'stage stage--full' : 'stage'}>
          {DEV_MODE && (
            <DevPanel
              world={world}
              state={state}
              figureSettings={figureSettings}
              onDemo={() => {
                figureSettings.startDemo();
                showOnMap(null);
              }}
              setState={setState}
              devView={view}
              onDevView={(key) => setView((v) => ({ ...v, [key]: !v[key] }))}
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
              devView={devView}
            />
          ) : activeTab === 'ring' ? (
            <RingTab world={world} homes={homes} home={home} state={state} now={now} allSight={view.sight} look={figures.faction} onJump={showOnMap} />
          ) : (
            <TabContent
              tab={TABS.find(({ id }) => id === activeTab)}
              figures={figures.shown}
              onFigures={figureSettings.toggle}
              alarm={alarm}
            />
          )}
        </main>
        <TabBar active={activeTab} alerts={{ ring: isDamaged(state) && 'Schäden draußen', map: activeTab !== 'map' && raidWarning(state, now) && 'Überfall droht' }} onSelect={selectTab} />
      </div>
    </LookContext>
  );
}
