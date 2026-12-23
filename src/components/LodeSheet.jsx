import { useState } from 'react';
import { activeCuts, isConnected, isLinked, roadStretch, worldTile } from '../game/roads.js';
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
  stationRate,
  stationSeconds,
  stationUpgradeBlocker,
  stationUpgradeCost,
  stationUse,
  upgradeStation,
  workFor,
} from '../game/stations.js';
import { lacking } from '../game/resources.js';
import { teamMs } from '../game/people.js';
import { costText, formatCountdown, formatDuration } from './format.js';
import { SupplyWay } from './Outposts.jsx';
import { CutRow } from './Raids.jsx';
import { Sheet } from './Sheet.jsx';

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
  const cuts = linked && !connected ? activeCuts(state).filter((c) => c.kind === 'road' || (c.kind === 'station' && c.id === station.id)) : [];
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
      {cuts.slice(0, 2).map((cut) => (
        <CutRow key={cut.key} state={state} setState={setState} cut={cut} now={now} />
      ))}
      {station.lvl > 0 && (
        <>
          <p className="fact">
            <span>Stufe {station.lvl}: liefert</span>{' '}
            <span>
              {rate(stationRate(state, station))} {UNIT[lode.kind]} je Stunde
            </span>
          </p>
          <p className="fact">
            <span>Braucht Energie</span> <span>{rate(stationUse(state, station))} je Stunde</span>
          </p>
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
  const title = !lode ? '' : station ? STATION_KINDS[lode.kind].name : lodeName(lode);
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

/** Sheet zu einem angetippten Straßenstück. at: { x, y } oder null. */
export function RoadSheet({ at, state, setState, now, onClose }) {
  const stretch = at ? roadStretch(state, at.x, at.y) : [];
  const tiles = stretch.length;
  const world = worldFor(state.seed);
  const here = new Set(stretch);
  const cuts = activeCuts(state).filter((c) => c.kind === 'road' && here.has(worldTile(world, c)));
  return (
    <Sheet open={tiles > 0} onClose={onClose} title="Straße">
      {tiles > 0 && (
        <>
          {cuts.slice(0, 2).map((cut) => (
            <CutRow key={cut.key} state={state} setState={setState} cut={cut} now={now} />
          ))}
          <p>
            Dieses Stück ist {tiles} {tiles === 1 ? 'Kachel' : 'Kacheln'} lang. Reißt du es ab, ist alles dahinter von der
            Basis getrennt.
          </p>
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
