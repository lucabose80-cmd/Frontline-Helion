import { useRef, useState } from 'react';
import { bossAt, bossesOf } from '../game/boss.js';
import { wrapY } from '../game/ring.js';
import { distance, revealRect } from '../game/sight.js';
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
import { CurrentPoint, TestList, TestStrip } from './TestList.jsx';
import { useFigureSettings } from './useFigureSettings.js';
import { useGame } from './useGame.js';
import { useTestList } from './useTestList.js';
import { useWorld } from './useWorld.js';

/** Für "Schussfelder zeigen": so tun, als kenne man alles. */
const everything = (world, homes) => ({
  all: revealRect({}, world, { x: 0, y: 0, w: world.w, h: world.h }),
  homes: Object.fromEntries(homes.filter((h) => !h.own).map((h) => [h.index, 0])),
});

const DEV_MODE = new URLSearchParams(window.location.search).get('dev') === '1';

export function App() {
  const { state, setState, now, trial } = useGame(DEV_MODE);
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
  const testList = useTestList();
  // Die Kamera bleibt beim Wechsel zwischen den Tabs erhalten, wird aber nicht gespeichert.
  const mapRef = useRef({ camera: null, seed: null });

  // camera null = zurück zur eigenen Basis.
  function showOnMap(camera) {
    if (camera) mapRef.current.camera = camera;
    else mapRef.current.seed = null;
    setActiveTab('map');
    setJumps((n) => n + 1);
  }

  /** Test-Modus: zum nächsten Boss oder Nest von der eigenen Basis aus, oder zu dem mit diesem Schlüssel. */
  /** Zum nächsten Boss oder Nest von der eigenen Basis aus. change(state, world, from, now) ändert vorher etwas. */
  function goToSpot(kind, wanted, change = (s) => s) {
    const now = Date.now();
    const from = { x: home.origin.x + state.base.w / 2, y: home.origin.y + state.base.h / 2 };
    const changed = change(state, world, from, now);
    // Hat change eine Sonde dazugestellt, geht es zu ihr.
    const near = changed.probes.length > state.probes.length ? changed.probes.at(-1).points[0] : from;
    const spots =
      kind === 'boss'
        ? bossesOf(world).map((boss) => ({ key: boss.key, ...bossAt(changed, world, boss, now) }))
        : world.sites.filter((s) => s.kind === 'nest').map((s) => ({ key: s.key, x: s.x + 1, y: s.y + 1 }));
    // wanted: ein Schlüssel oder welche überhaupt in Frage kommen.
    const fitting = typeof wanted === 'function' ? spots.filter(wanted) : spots;
    const { key, x, y } = spots.find((s) => s.key === wanted) ?? (fitting.length ? fitting : spots).reduce((a, b) => (distance(world, near, b) < distance(world, near, a) ? b : a));
    // Aufgedeckt und in Sicht, sonst wäre dort nur Schleier. Der Boss gilt als eben gesehen.
    setState((s) => ({
      ...change(s, world, from, now),
      known: revealRect(s.known, world, { x: Math.floor(x) - 14, y: Math.floor(y) - 14, w: 28, h: 28 }),
      seen: kind === 'boss' ? { ...s.seen, [key]: now } : s.seen,
    }));
    setView((v) => ({ ...v, sight: true }));
    showOnMap({ x, y: wrapY(world, y), tile: 24 });
  }

  /** Basis gewechselt: Karte neu aufbauen und zur eigenen Basis. */
  const switchTo = (change) => () => {
    change();
    showOnMap(null);
  };
  const colony = { start: switchTo(() => trial.start()), leave: switchTo(() => trial.leave()), drop: switchTo(() => trial.drop()) };

  function selectTab(id) {
    figureSettings.endDemo();
    setActiveTab(id);
  }

  const full = activeTab === 'map' || activeTab === 'ring';

  return (
    <LookContext value={figures.faction}>
      <div className="app">
        <header className="top">
          {state.trial && <p className="trial-banner">Probekolonie</p>}
          <ResourceBar state={state} setState={setState} accent={FACTIONS[figures.faction].accent} />
        </header>
        <main className={full ? 'stage stage--full' : 'stage'}>
          {DEV_MODE && (
            <div className="dev-chips">
              <DevPanel
                world={world}
                state={state}
                figureSettings={figureSettings}
                hint={testList.pinned && <CurrentPoint list={testList} />}
                onDemo={() => {
                  figureSettings.startDemo();
                  showOnMap(null);
                }}
                setState={setState}
                colony={colony}
                devView={view}
                onDevView={(key) => setView((v) => ({ ...v, [key]: !v[key] }))}
                showFps={showFps}
                docked={docked}
                onDock={() => setDocked((v) => !v)}
                onFps={() => setShowFps((v) => !v)}
                onSpot={goToSpot}
                onRandomSpot={() =>
                  showOnMap({ x: Math.random() * world.w, y: Math.random() * world.h, tile: 14 })
                }
              />
              <TestList list={testList} />
            </div>
          )}
          {activeTab === 'map' ? (
            <MapTab
              key={`${jumps}/${state.trial}`}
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
              light={!figures.lightOff}
              onLight={figureSettings.toggleLight}
              alarm={alarm}
            />
          )}
        </main>
        {DEV_MODE && testList.pinned && <TestStrip list={testList} state={state} world={world} home={home} onMap={() => setActiveTab('map')} onView={showOnMap} onSpot={goToSpot} />}
        <TabBar active={activeTab} alerts={{ ring: isDamaged(state) && 'Schäden draußen', map: activeTab !== 'map' && raidWarning(state, now) && 'Überfall droht' }} onSelect={selectTab} />
      </div>
    </LookContext>
  );
}
