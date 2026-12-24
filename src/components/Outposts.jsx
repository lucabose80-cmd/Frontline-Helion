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
import { behind, isConnected, isLinked, roadLegs } from '../game/roads.js';
import { lacking } from '../game/resources.js';
import { teamMs } from '../game/people.js';
import { homePlot, worldFor } from '../game/sight.js';
import { marchSeconds, relayTargets, targetName, workFor } from '../game/stations.js';
import { costText, formatDuration } from './format.js';
import { useLook } from './look.js';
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

/** Zeile mit den Orten, über die etwas versorgt wird; antippen zeigt den Weg auf der Karte. */
export function SupplyWay({ state, target, onShow }) {
  const look = useLook();
  const legs = roadLegs(state, target);
  if (!legs.length) return null;
  const names = [null, ...legs.map((leg) => leg.to)].map((id) => targetName(state, id, look));
  return (
    <button type="button" className="wide" data-testid="supply-way" onClick={() => onShow(target.id)}>
      Versorgungsweg: {names.join(' › ')}
    </button>
  );
}

/** Straße von diesem Außenposten aus weiterführen. */
function Relay({ state, outpost, onRoad }) {
  const look = useLook();
  const [open, setOpen] = useState(false);
  const targets = relayTargets(state, outpost).slice(0, 4);
  if (!targets.length) return <p className="muted">Von hier geht die Versorgung weiter, sobald du eine Station oder einen weiteren Außenposten baust.</p>;
  if (!open) {
    return (
      <button type="button" className="wide" onClick={() => setOpen(true)}>
        Von hier weiterleiten
      </button>
    );
  }
  return (
    <>
      <p className="muted">Straße von hier nach:</p>
      <div className="button-grid">
        {targets.map(({ id, linked }) => (
          <button type="button" key={id} onClick={() => onRoad(id, outpost.id)}>
            {targetName(state, id, look)}
            {linked && ' (zweiter Weg)'}
          </button>
        ))}
      </div>
    </>
  );
}

/** Teil des Leitstand-Sheets: Abwehr, Versorgung, Verbrauch, Weg und Aufgeben. */
export function OutpostInfo({ state, outpost, onRoad, onLeave, onWay }) {
  const [leaving, setLeaving] = useState(false);
  const look = useLook();
  const connected = isConnected(state, outpost);
  const linked = isLinked(state, outpost);
  const supply = supplyOf(state, outpost);
  const use = outpostUse(state, outpost);
  const pending = workFor(state, 'road', outpost.id);
  const after = behind(state, outpost).map((id) => targetName(state, id, look));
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
      <SupplyWay state={state} target={outpost} onShow={onWay} />
      {after.length > 0 && (
        <p className="fact">
          <span>Leitet weiter an</span> <span>{after.join(', ')}</span>
        </p>
      )}
      {linked && <Relay state={state} outpost={outpost} onRoad={onRoad} />}
      {leaving && after.length > 0 && <p className="muted">Dann ist auch abgeschnitten: {after.join(', ')}.</p>}
      <button type="button" className="wide" onClick={() => (leaving ? onLeave() : setLeaving(true))}>
        {leaving ? `Wirklich aufgeben (+${costText(leaveOutpostRefund(state, outpost))})` : 'Außenposten aufgeben'}
      </button>
    </>
  );
}
