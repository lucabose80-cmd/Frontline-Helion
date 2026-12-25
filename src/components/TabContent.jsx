import { APP_VERSION, CHANGELOG } from '../version.js';
import { PixelIcon } from './PixelIcon.jsx';
import { ChipSheet } from './Sheet.jsx';

function MoreTab({ figures, onFigures, light, onLight, alarm }) {
  return (
    <>
      <p>Version {APP_VERSION}</p>
      <button type="button" className="chip" aria-pressed={figures} onClick={onFigures}>
        Figuren: {figures ? 'an' : 'aus'}
      </button>
      <button type="button" className="chip" aria-pressed={light} onClick={onLight}>
        Licht: {light ? 'an' : 'aus'}
      </button>
      {alarm.possible && (
        <>
          <button type="button" className="chip" aria-pressed={alarm.on} onClick={alarm.toggle}>
            Meldung vor Überfällen: {alarm.on ? 'an' : 'aus'}
          </button>
          <p className="muted">
            {alarm.blocked ? 'Dein Browser blockiert Benachrichtigungen für diese Seite.' : 'Kommt, solange das Spiel im Browser offen ist, auch im Hintergrund.'}
          </p>
        </>
      )}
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

export function TabContent({ tab, figures, onFigures, light, onLight, alarm }) {
  return (
    <section className="tab-content" aria-labelledby="tab-title">
      <PixelIcon id={tab.id} size={64} />
      <h1 id="tab-title">{tab.name}</h1>
      {tab.id === 'more' ? (
        <MoreTab figures={figures} onFigures={onFigures} light={light} onLight={onLight} alarm={alarm} />
      ) : (
        <>
          <p>{tab.hint}</p>
          <p className="muted">Kommt in Etappe {tab.stage}</p>
        </>
      )}
    </section>
  );
}
