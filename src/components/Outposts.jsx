import { useState } from 'react';
import {
  defense,
  foundBlocker,
  guarded,
  leaveOutpostRefund,
  outpostCore,
  outpostCost,
  outpostLimit,
  outpostUse,
  startFounding,
  supplyOf,
} from '../game/outposts.js';
import { OUTPOST_SECONDS, SUPPLY_DOWN } from '../game/balance.js';
import { deltaY } from '../game/ring.js';
import { isConnected, isLinked } from '../game/roads.js';
import { lacking } from '../game/resources.js';
import { teamMs } from '../game/people.js';
import { homePlot, worldFor } from '../game/sight.js';
import { marchSeconds, workFor } from '../game/stations.js';
import { costText, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

const NOTES = {
  core: (state) => `Außenposten gibt es ab Kern ${outpostCore(state)}.`,
  limit: () => 'Höchstzahl erreicht: Der Kern schaltet mehr frei.',
  dark: () => 'Erst die ganze Fläche erkunden.',
  sector: () => 'Nur in neutralen Sektoren, nicht in Heimatsektoren.',
  site: () => 'Zu nah an einem Ziel oder einer fremden Basis.',
  lode: () => 'Zu nah an einer Fundstelle.',
  taken: () => 'Hier steht schon etwas oder liegt eine Straße.',
  ground: () => 'Zu wenig Boden, vor allem in der Mitte.',
  busy: () => 'Alle Bautrupps sind beschäftigt.',
  cost: (state) => `Es fehlen ${costText(lacking(state.res, outpostCost(state)))}.`,
};

/** Zeile unter der Karte beim Gründen. at: linke obere Ecke. */
export function FoundBar({ state, setState, at, onClose }) {
  const world = worldFor(state.seed);
  const blocker = foundBlocker(state, at.x, at.y);
  const { stations, road } = guarded(state, at.x, at.y);
  const home = homePlot(state, world);
  const distance = Math.round(Math.hypot(at.x + 4 - home.x - home.w / 2, deltaY(world, home.y + home.h / 2, at.y + 4)));
  const seconds = marchSeconds(state, at.x + 4, at.y + 4) + teamMs(state, OUTPOST_SECONDS) / 1000;
  const line = `Deckt ${stations} ${stations === 1 ? 'Station' : 'Stationen'} und ${road} Straßenkacheln · ${distance} Kacheln entfernt`;
  return (
    <div className="map__edit">
      <p className="map__hint" role="status">
        {blocker ? NOTES[blocker](state) : `${line} · ${costText(outpostCost(state))} · ${formatDuration(seconds)}`}
      </p>
      <div className="map__row">
        <button
          type="button"
          className="main-action"
          disabled={blocker !== null}
          onClick={() => {
            setState((s) => startFounding(s, at.x, at.y, Date.now()));
            onClose();
          }}
        >
          Gründen
        </button>
        <button type="button" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </div>
  );
}

/** Sheet zu freiem, gesehenem Land. */
export function GroundSheet({ at, state, onClose, onProbe, onFound }) {
  const limit = at ? outpostLimit(state) : 0;
  return (
    <Sheet open={at !== null} onClose={onClose} title="Freies Gelände">
      {at && (
        <>
          <button type="button" className="wide" onClick={() => onProbe(at)}>
            Sonde hierher
          </button>
          <button type="button" className="wide" onClick={() => onFound(at)}>
            Außenposten gründen
          </button>
          <p className="muted">
            Außenposten: {state.outposts.length} von {limit}. Nur in neutralen Sektoren, Kosten{' '}
            {costText(outpostCost(state))}.
          </p>
        </>
      )}
    </Sheet>
  );
}

/** Teil des Leitstand-Sheets: Abwehr, Versorgung, Verbrauch, Weg und Aufgeben. */
export function OutpostInfo({ state, outpost, onRoad, onLeave }) {
  const [leaving, setLeaving] = useState(false);
  const connected = isConnected(state, outpost);
  const linked = isLinked(state, outpost);
  const supply = supplyOf(state, outpost);
  const use = outpostUse(state, outpost);
  const pending = workFor(state, 'road', outpost.id);
  return (
    <>
      <p className="fact">
        <span>Abwehr</span> <strong data-testid="defense">{defense(state, outpost)}</strong>
      </p>
      <p className="fact">
        <span>Versorgung</span> <strong>{Math.round(supply)} %</strong>
      </p>
      <p className="fact">
        <span>Verbrauch je Stunde</span>{' '}
        <span>
          {Math.round(use.energy)} Energie, {Math.round(use.food)} Nahrung
        </span>
      </p>
      {!connected && (
        <p className="muted">{linked ? 'Straße unterbrochen' : 'Kein Versorgungsweg'}: Abwehr sinkt um {SUPPLY_DOWN} Punkte Versorgung je Stunde.</p>
      )}
      {!linked && !pending && (
        <button type="button" className="wide" onClick={() => onRoad(outpost.id)}>
          Straße ziehen
        </button>
      )}
      {pending && <p className="muted">Die Straße wird gebaut.</p>}
      <button type="button" className="wide" onClick={() => (leaving ? onLeave() : setLeaving(true))}>
        {leaving ? `Wirklich aufgeben (+${costText(leaveOutpostRefund(state, outpost))})` : 'Außenposten aufgeben'}
      </button>
    </>
  );
}
