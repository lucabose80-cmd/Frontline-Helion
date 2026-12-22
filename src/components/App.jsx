import { useState } from 'react';
import { createState } from '../game/state.js';
import { DevPanel } from './DevPanel.jsx';
import { ResourceBar } from './ResourceBar.jsx';
import { TabBar } from './TabBar.jsx';
import { TabContent } from './TabContent.jsx';
import { TABS } from './tabs.js';

const DEV_MODE = new URLSearchParams(window.location.search).get('dev') === '1';

export function App() {
  const [state, setState] = useState(createState);
  const [activeTab, setActiveTab] = useState(TABS[0].id);

  return (
    <div className="app">
      <header className="top">
        <ResourceBar res={state.res} />
      </header>
      <main className="stage">
        {DEV_MODE && <DevPanel setState={setState} />}
        <TabContent tab={TABS.find(({ id }) => id === activeTab)} />
      </main>
      <TabBar active={activeTab} onSelect={setActiveTab} />
    </div>
  );
}
