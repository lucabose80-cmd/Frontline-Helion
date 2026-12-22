import { APP_VERSION, CHANGELOG } from '../version.js';
import { PixelIcon } from './PixelIcon.jsx';
import { ChipSheet } from './Sheet.jsx';

function MoreTab() {
  return (
    <>
      <p>Version {APP_VERSION}</p>
      <ChipSheet label="Neuigkeiten" title="Neuigkeiten">
        {CHANGELOG.map(({ version, date, changes }) => (
          <section key={version}>
            <h2>
              {version} <small>{date}</small>
            </h2>
            <ul>
              {changes.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        ))}
      </ChipSheet>
    </>
  );
}

export function TabContent({ tab }) {
  return (
    <section className="tab-content" aria-labelledby="tab-title">
      <PixelIcon id={tab.id} size={64} />
      <h1 id="tab-title">{tab.name}</h1>
      {tab.id === 'more' ? (
        <MoreTab />
      ) : (
        <>
          <p>{tab.hint}</p>
          <p className="muted">Kommt in Etappe {tab.stage}</p>
        </>
      )}
    </section>
  );
}
