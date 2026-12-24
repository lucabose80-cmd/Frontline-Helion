import { useEffect, useRef, useState } from 'react';
import { TEST_LIST } from '../testList.js';
import { APP_VERSION } from '../version.js';
import { Sheet } from './Sheet.jsx';
import { testReport } from './testReport.js';
import { atTarget, isDue, jumpTo, pressDev, useAim, useGlow } from './testGuide.js';
import { POINTS } from './useTestList.js';

function Note({ list, point, rows = '2' }) {
  return (
    <textarea
      rows={rows}
      aria-label={`Notiz zu Punkt ${point.nr}`}
      placeholder="Was ist dir aufgefallen?"
      value={list.marks[point.id]?.note ?? ''}
      onChange={(e) => list.note(point.id, e.target.value)}
    />
  );
}

function PointText({ point }) {
  return (
    <>
      <b>{point.nr}.</b> {point.text}
      {point.warn && <span className="test-warn"> Achtung: {point.warn}</span>}
    </>
  );
}

/** Aktueller Punkt, damit er auch bei offenem Test-Modus zu lesen ist. */
export function CurrentPoint({ list }) {
  return (
    <p className="test-current">
      <PointText point={list.current} />
    </p>
  );
}

function CopyResult({ list }) {
  const [result, setResult] = useState(null);
  const text = testReport(POINTS, list, APP_VERSION);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('manual');
    }
  }

  return (
    <div className="test-copy">
      {result === 'manual' && (
        <>
          <p>Kopieren ging nicht von selbst. Tippe in das Feld und kopiere den Text von Hand.</p>
          <textarea rows="4" readOnly aria-label="Ergebnis" value={text} onFocus={(e) => e.target.select()} />
        </>
      )}
      <button type="button" className="wide" onClick={copy}>
        Ergebnis kopieren
      </button>
      <p role="status">{result === 'copied' && 'Kopiert. Jetzt im Chat einfügen.'}</p>
    </div>
  );
}

function Points({ list }) {
  // Beim Öffnen gleich beim aktuellen Punkt sein.
  useEffect(() => {
    if (list.checked || list.pinned) document.getElementById(`punkt-${list.current.id}`)?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <>
      <p className="muted">
        {list.checked} von {POINTS.length} geprüft. Alles, was noch nicht abgenommen ist.
      </p>
      <button type="button" className="wide" aria-pressed={list.pinned} onClick={() => (list.pin(!list.pinned), list.setOpen(false))}>
        {list.pinned ? 'Leiste beim Spielen ausblenden' : 'Punkt für Punkt beim Spielen zeigen'}
      </button>
      {TEST_LIST.map(({ version, title, points }) => (
        <section key={version + title}>
          <h2 className="dev-head">
            {title} <small>{version}</small>
          </h2>
          <ul className="test-points">
            {points.map(({ id }) => {
              const point = POINTS.find((p) => p.id === id);
              const { status, note } = list.marks[id] ?? {};
              return (
                <li key={id} id={`punkt-${id}`}>
                  <p>
                    <PointText point={point} />
                  </p>
                  <div className="sheet-row">
                    <button type="button" className="test-ok" aria-pressed={status === 'ok'} onClick={() => list.mark(id, 'ok')}>
                      Passt
                    </button>
                    <button type="button" className="test-bad" aria-pressed={status === 'bad'} onClick={() => list.mark(id, 'bad')}>
                      Passt nicht
                    </button>
                    <button
                      type="button"
                      aria-label={`Punkt ${point.nr} im Spiel testen`}
                      onClick={() => {
                        list.pin(true, id);
                        list.setOpen(false);
                      }}
                    >
                      Testen
                    </button>
                  </div>
                  {(status || note) && <Note list={list} point={point} />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <h2 className="dev-head">Sonst noch etwas?</h2>
      <textarea rows="3" aria-label="Allgemeine Notiz" placeholder="Wünsche, Fehler, Ideen" value={list.general} onChange={(e) => list.setGeneral(e.target.value)} />
      <CopyResult list={list} />
    </>
  );
}

/** Chip mit der ganzen Liste, nur im Test-Modus. Mit Leiste steht der Knopf dort. */
export function TestList({ list }) {
  return (
    <>
      {!list.pinned && (
        <button type="button" className="chip chip--dev" onClick={() => list.setOpen(true)}>
          Testliste {list.checked}/{POINTS.length}
        </button>
      )}
      <Sheet open={list.open} onClose={() => list.setOpen(false)} title="Testliste">
        {list.open && <Points list={list} />}
      </Sheet>
    </>
  );
}

/** Schritte des Punkts als Knöpfe. Der nächste leuchtet, was danach kommt, leuchtet im Spiel. */
function Steps({ point, state, world, home, onMap, onView, onSpot }) {
  const [done, setDone] = useState([]);
  const [asking, setAsking] = useState(null);
  const [missing, setMissing] = useState(false);
  const [aim, setAim] = useState(null);
  const row = useRef(null);
  const steps = (point.steps ?? []).map((step, i) => ({ ...step, i })).filter((step) => isDue(state, step));
  const next = steps.find(({ i }) => !done.includes(i));
  useGlow(next?.dev, !steps.length || done.length > 0 ? point.tap : null, point.tap);
  const marker = useAim(aim, home);

  useEffect(() => {
    const button = row.current?.querySelector('.test-glow');
    if (button) row.current.scrollTo({ left: button.offsetLeft - row.current.offsetLeft - 8, behavior: 'smooth' });
  }, [next?.i]);

  function run(step) {
    if (step.risky && asking !== step.i) return setAsking(step.i);
    setAsking(null);
    setAim(null);
    if (step.dev) {
      pressDev(step.dev, step.off);
      onMap();
    } else {
      const target = atTarget(state, world, home, step.go);
      setMissing(!target);
      if (!target) return undefined;
      jumpTo(target, { onView, onSpot });
      if (!target.nest) setAim({ ...target, until: Date.now() + 5000 });
    }
    return setDone((list) => (list.includes(step.i) ? list : [...list, step.i]));
  }

  if (!steps.length) return null;
  return (
    <>
      {missing && <p role="status">Das gibt es bei dir noch nicht.</p>}
      <div className="test-steps" ref={row}>
        {steps.map((step) => {
          const name = step.label ?? step.dev;
          return (
            <button type="button" key={step.i} className={step === next ? 'test-glow' : undefined} onClick={() => run(step)}>
              {done.includes(step.i) && '✓ '}
              {asking === step.i ? `Wirklich? ${name}` : name}
            </button>
          );
        })}
      </div>
      {marker && <i className="test-aim" style={{ left: marker.x, top: marker.y }} />}
    </>
  );
}

/** Leiste über den Tabs: ein Punkt nach dem anderen, das Spiel bleibt bedienbar. */
export function TestStrip({ list, ...game }) {
  const { current } = list;
  const { status, note } = list.marks[current.id] ?? {};
  const [folded, setFolded] = useState(false);
  const finished = list.checked === POINTS.length;
  return (
    <section className="test-strip" aria-label="Aktueller Testpunkt">
      <div className="test-strip__head">
        <p className={folded ? 'test-strip__short' : undefined}>
          <PointText point={current} />
        </p>
        <button type="button" aria-expanded={!folded} aria-label={folded ? 'Testpunkt ausklappen' : 'Testpunkt einklappen'} onClick={() => setFolded(!folded)}>
          {folded ? '▴' : '▾'}
        </button>
      </div>
      {!folded && finished && <p className="good">Alles geprüft. In der Liste kannst du das Ergebnis kopieren.</p>}
      <div className="test-strip__body" hidden={folded}>
        <Steps key={current.id} point={current} {...game} />
        {(status === 'bad' || note) && <Note key={current.id} list={list} point={current} rows="1" />}
        <div className="test-strip__row">
          <button type="button" aria-label="Voriger Punkt" onClick={() => list.step(-1)}>
            ‹
          </button>
          <button type="button" className="test-ok" aria-pressed={status === 'ok'} onClick={() => list.pass(current.id)}>
            Passt
          </button>
          <button type="button" className="test-bad" aria-pressed={status === 'bad'} onClick={() => list.mark(current.id, 'bad')}>
            Passt nicht
          </button>
          <button type="button" onClick={() => list.setOpen(true)}>
            Liste
          </button>
          <button type="button" aria-label="Nächster Punkt" onClick={() => list.step(1)}>
            ›
          </button>
        </div>
      </div>
    </section>
  );
}
