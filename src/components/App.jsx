import { useState } from 'react';
import { ColonyTab } from './ColonyTab.jsx';
import { DevPanel } from './DevPanel.jsx';
import { ResourceBar } from './ResourceBar.jsx';
import { TabBar } from './TabBar.jsx';
import { TabContent } from './TabContent.jsx';
import { TABS } from './tabs.js';
import { useGame } from './useGame.js';

const DEV_MODE = new URLSearchParams(window.location.search).get('dev') === '1';

export function App() {
  const { state, setState, now } = useGame();
  const [activeTab, setActiveTab] = useState(TABS[0].id);

  return (
    <div className="app">
      <header className="top">
        <ResourceBar res={state.res} />
      </header>
      <main className="stage">
        {DEV_MODE && <DevPanel setState={setState} />}
        {activeTab === 'colony' ? (
          <ColonyTab state={state} setState={setState} now={now} />
        ) : (
          <TabContent tab={TABS.find(({ id }) => id === activeTab)} />
        )}
      </main>
      <TabBar active={activeTab} onSelect={setActiveTab} />
    </div>
  );
}
