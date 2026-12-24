import { useState } from 'react';
import { conditionOf, roadKey } from '../game/condition.js';
import { lineOutput, roadOutput } from '../game/repairs.js';
import { paveCore, paveOffer, paveWork, roadCutMinutes, ROAD_MAX_LEVEL, startPaving, stretchLevel } from '../game/paving.js';
import { isConnected, isLinked, roadStretch, roadWay, segmentTile } from '../game/roads.js';
import { lodeByKey } from '../game/lodes.js';
import { worldFor } from '../game/sight.js';
import {
  cancelWork,
  leaveRefund,
  leaveStation,
  lodeRate,
  outerCap,
  removalRefund,
  removeRoad,
  startStation,
  stationAt,
  stationBlocker,
  stationCore,
  stationCost,
  STATION_KINDS,
  stationName,
  stationRate,
  stationSeconds,
  stationUpgradeBlocker,
  stationUpgradeCost,
  upgradeStation,
  workFor,
} from '../game/stations.js';
import { lacking } from '../game/resources.js';
import { teamMs } from '../game/people.js';
import { costText, formatCountdown, formatDuration } from './format.js';
import { stationSupply } from '../game/supplyInfo.js';
import { Condition } from './Condition.jsx';
import { SupplyWay } from './Outposts.jsx';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';
import { SupplyBox } from './Supply.jsx';

const rate = (value) => String(Math.round(value * 10) / 10).replace('.', ',');

export function lodeName(lode) {
  if (lode.kind === 'helium') return 'Helium-3-Fundstelle';
  return lode.rich ? 'Reiches Titan' : 'Titan-Fundstelle';
}

const PURPOSE = {
  titan: 'Titan braucht der Kommandokern ab Stufe 6, später auch Außenposten und Waffen.',
  helium: 'Helium-3 hält die Basis bis 4 Stunden länger in Betrieb und schickt Fernsonden.',
};
const UNIT = { titan: 'Titan', helium: 'Helium-3' };

const NOTES = {
  core: (state) => `Stationen gibt es ab Kern ${stationCore(state)}.`,
  limit: () => 'Höchstzahl an Stationen: Der Kern schaltet mehr frei.',
  helium: () => 'Mehr als ein Heliumsammler geht nicht.',
  busy: () => 'Alle Bautrupps sind beschäftigt.',
};

/** Schlüssel der schlechtesten Straßenkachel unter tiles, null, wenn alle heil sind. */
function worstTile(state, tiles) {
  const world = worldFor(state.seed);
  const keys = tiles.map((i) => roadKey(segmentTile(world, i))).filter((key) => key in state.wear);
  return keys.length ? keys.reduce((a, b) => (conditionOf(state, b) < conditionOf(state, a) ? b : a)) : null;
}

/** Laufender Auftrag draußen mit Abbrechen. */
function Job({ work, label, now, onCancel }) {
  return (
    <div className="queue-row">
      <span>
        {label}: noch <strong>{formatCountdown(Math.max(0, work.buildEnd - now) / 1000)}</strong>
      </span>
      <button type="button" onClick={onCancel}>
        Abbrechen (+{costText(work.paid)})
      </button>
    </div>
  );
}

function Empty({ state, lode, act }) {
  const blocker = stationBlocker(state, lode);
  const cost = stationCost(state);
  const note = blocker === 'cost' ? `Es fehlen ${costText(lacking(state.res, cost))}.` : NOTES[blocker]?.(state);
  return (
    <>
      <p>{PURPOSE[lode.kind]}</p>
      <p className="fact">
        <span>Eine Station liefert</span>{' '}
        <span>
          {rate(lodeRate(lode))} {UNIT[lode.kind]} je Stunde
        </span>
      </p>
      <p className="muted">Danach braucht sie eine Straße zur Basis.</p>
      {note && <p className="muted">{note}</p>}
      <button type="button" className="wide" disabled={blocker !== null} onClick={() => act((s) => startStation(s, lode.key, Date.now()))}>
        Station bauen · {costText(cost)} · <span className="nowrap">{formatDuration(teamMs(state, stationSeconds({ lvl: 0 })) / 1000)}</span>
      </button>
    </>
  );
}

function Station({ state, setState, station, lode, now, act, onRoad, onWay }) {
  const [leaving, setLeaving] = useState(false);
  const build = workFor(state, 'station', station.id);
  const road = workFor(state, 'road', station.id);
  const connected = isConnected(state, station);
  const linked = isLinked(state, station);
  const id = `station:${station.id}`;
  const share = lineOutput(state, station, id);
  const slow = connected && roadOutput(state, station) < 1;
  const damagedRoad = (slow || !connected) && worstTile(state, roadWay(state, station));
  const cancel = (work) => () => act((s) => cancelWork(s, work.id, Date.now()));
  const blocker = stationUpgradeBlocker(state, station);
  const cost = stationUpgradeCost(state, station);
  const resource = STATION_KINDS[lode.kind].resource;
  let status = 'Ohne Straße zur Basis liefert sie nichts.';
  if (station.lvl > 0 && connected) {
    if (state.res[resource] >= outerCap(state)) status = 'Lager voll.';
    else if (state.res.energy <= 0) status = 'Steht: Energie fehlt.';
    else status = 'Läuft, Transporter bringen die Fracht heim.';
  } else if (linked && !connected) status = 'Nach einem Überfall unterbrochen, sie liefert gerade nichts.';
  else if (connected) status = 'Die Straße liegt schon.';
  return (
    <>
      <p data-testid="status">{status}</p>
      <Condition id={id} state={state} setState={setState} now={now} />
      <Condition id={damagedRoad} state={state} setState={setState} now={now} label={slow ? 'Straße bremst' : 'Straße'} />
      {station.lvl > 0 && (
        <>
          <p className="fact">
            <span>Stufe {station.lvl}: liefert</span>{' '}
            <span>
              {rate(stationRate(state, station) * share)} {UNIT[lode.kind]} je Stunde
            </span>
          </p>
          <SupplyBox info={stationSupply(state, station)} now={now} />
        </>
      )}
      {build && <Job work={build} now={now} label={station.lvl ? 'Ausbau' : 'Station'} onCancel={cancel(build)} />}
      {road && <Job work={road} now={now} label="Straße" onCancel={cancel(road)} />}
      {station.lvl > 0 && <SupplyWay state={state} target={station} onShow={onWay} />}
      {!linked && !road && (
        <button type="button" className="wide" onClick={() => onRoad(station.id)}>
          Straße ziehen
        </button>
      )}
      {station.lvl > 0 && !build && blocker !== 'max' && blocker !== 'core' && (
        <>
          {blocker === 'cost' && <p className="muted">Es fehlen {costText(lacking(state.res, cost))}.</p>}
          <button type="button" className="wide" disabled={blocker !== null} onClick={() => act((s) => upgradeStation(s, station.id, Date.now()))}>
            Stufe {station.lvl + 1} · {costText(cost)} · <span className="nowrap">{formatDuration(teamMs(state, stationSeconds(station)) / 1000)}</span>
          </button>
        </>
      )}
      {blocker === 'core' && station.lvl > 0 && <p className="muted">Höher geht es mit dem nächsten Kern.</p>}
      {station.lvl > 0 &&
        (leaving ? (
          <button type="button" className="wide" onClick={() => act((s) => leaveStation(s, station.id, Date.now()))}>
            Wirklich aufgeben (+{costText(leaveRefund(state, station))})
          </button>
        ) : (
          <button type="button" className="wide" onClick={() => setLeaving(true)}>
            Station aufgeben
          </button>
        ))}
    </>
  );
}

/** Sheet zu einer Fundstelle, mit oder ohne Station. */
export function LodeSheet({ lodeKey, state, setState, now, onClose, onRoad, onWay }) {
  const lode = lodeKey && lodeByKey(worldFor(state.seed), state.seed, lodeKey);
  const station = lode && stationAt(state, lode.key);
  const look = useLook();
  const title = !lode ? '' : station ? stationName(lode.kind, look) : lodeName(lode);
  const act = (change) => {
    setState(change);
    onClose();
  };
  return (
    <Sheet open={Boolean(lode)} onClose={onClose} title={title}>
      {lode &&
        (station ? (
          <Station key={station.id} state={state} setState={setState} station={station} lode={lode} now={now} act={act} onRoad={onRoad} onWay={onWay} />
        ) : (
          <Empty state={state} lode={lode} act={act} />
        ))}
    </Sheet>
  );
}

/** Ausbau des Straßenstücks auf die nächste Stufe. */
function Paving({ at, state, setState, stretch, now }) {
  const work = paveWork(state, stretch);
  if (work) {
    return <Job work={work} now={now} label={`Ausbau auf Stufe ${work.lvl}`} onCancel={() => setState((s) => cancelWork(s, work.id, Date.now()))} />;
  }
  const { lvl, cost, seconds, blocker } = paveOffer(state, at.x, at.y);
  if (blocker === 'max') return <p className="muted">Höchste Stufe: Nach Treffern ist die Straße doppelt so schnell wieder heil wie am Anfang.</p>;
  const note = {
    core: `Stufe ${lvl} gibt es ab Kern ${paveCore(state, lvl)}.`,
    busy: NOTES.busy(),
    cost: `Es fehlen ${costText(lacking(state.res, cost))}.`,
  }[blocker];
  return (
    <>
      <p className="muted">
        Stufe {lvl} sieht anders aus und heilt schneller. Ein schwerer Treffer unterbricht sie nur noch {roadCutMinutes(state, lvl)} Minuten.
      </p>
      {note && <p className="muted">{note}</p>}
      <button type="button" className="wide" disabled={blocker !== null} onClick={() => setState((s) => startPaving(s, at.x, at.y, Date.now()))}>
        Ausbauen auf Stufe {lvl} · {costText(cost)} · <span className="nowrap">{formatDuration(seconds)}</span>
      </button>
    </>
  );
}

/** Sheet zu einem angetippten Straßenstück. at: { x, y } oder null. */
export function RoadSheet({ at, state, setState, now, onClose }) {
  const stretch = at ? roadStretch(state, at.x, at.y) : [];
  const tiles = stretch.length;
  return (
    <Sheet open={tiles > 0} onClose={onClose} title="Straße">
      {tiles > 0 && (
        <>
          <Condition id={worstTile(state, stretch)} state={state} setState={setState} now={now} />
          <p data-testid="status">
            Stufe {stretchLevel(state, stretch)} von {ROAD_MAX_LEVEL}, {tiles} {tiles === 1 ? 'Kachel' : 'Kacheln'} lang. Reißt du
            das Stück ab, ist alles dahinter von der Basis getrennt.
          </p>
          <Paving at={at} state={state} setState={setState} stretch={stretch} now={now} />
          <button
            type="button"
            className="wide"
            onClick={() => {
              setState((s) => removeRoad(s, at.x, at.y));
              onClose();
            }}
          >
            Abreißen (+{costText(removalRefund(state, at.x, at.y))})
          </button>
        </>
      )}
    </Sheet>
  );
}
