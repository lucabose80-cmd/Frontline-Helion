import {
  buildBlocker,
  buildingAt,
  buildSeconds,
  cancelBuild,
  secondsLeft,
  startBuild,
  startUpgrade,
  upgradeBlocker,
} from '../game/build.js';
import { BUILDABLE, BUILDINGS } from '../game/buildings.js';
import { formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

const TERRAIN = {
  ground: { name: 'Boden', hint: '' },
  rock: { name: 'Fels', hint: 'Hier hält nur ein Kristallbohrer.' },
  crystal: { name: 'Kristallader', hint: 'Hier hält nur ein Kristallbohrer.' },
  water: { name: 'Kühlwasser', hint: 'Wasser lässt sich nicht bebauen.' },
  ruin: { name: 'Ruine', hint: 'Das Räumen kommt mit der Wirtschaft in Etappe 2.' },
};

const BLOCKERS = {
  space: 'passt hier nicht',
  busy: 'Bautrupp beschäftigt',
  core: 'Erst den Kommandokern ausbauen',
  max: 'Höchststufe erreicht',
};

function BuildMenu({ base, tile, onBuild }) {
  // Was auf diesem Gelände grundsätzlich nicht geht, wird gar nicht erst angeboten.
  const type = base.tiles[tile.y * base.w + tile.x].t;
  const choices = BUILDABLE.filter((id) => BUILDINGS[id].terrain.includes(type));
  const busy = choices.some((id) => buildBlocker(base, id, tile.x, tile.y) === 'busy');
  return (
    <>
      {TERRAIN[type].hint && <p className="muted">{TERRAIN[type].hint}</p>}
      {busy && <p className="muted">Der Bautrupp ist noch beschäftigt.</p>}
      <div className="button-grid">
        {choices.map((id) => {
          const { name, letter, w, h } = BUILDINGS[id];
          const blocker = buildBlocker(base, id, tile.x, tile.y);
          return (
            <button key={id} type="button" className="card" disabled={blocker !== null} onClick={() => onBuild(id)}>
              <span className="card__letter" aria-hidden="true">
                {letter}
              </span>
              <span>
                {name}
                <small>
                  {blocker === 'space' ? BLOCKERS.space : `${w} × ${h} · ${formatDuration(buildSeconds(0))}`}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function BuildingDetails({ base, building, now, onUpgrade, onCancel }) {
  if (building.buildEnd !== null) {
    return (
      <>
        <p>
          {building.lvl === 0 ? 'Wird gebaut' : `Wird auf Stufe ${building.lvl + 1} ausgebaut`}: noch{' '}
          <strong>{formatCountdown(secondsLeft(building, now))}</strong>
        </p>
        <button type="button" className="wide" onClick={onCancel}>
          {building.lvl === 0 ? 'Bau abbrechen' : 'Ausbau abbrechen'}
        </button>
      </>
    );
  }
  const blocker = upgradeBlocker(base, building);
  return (
    <>
      <p>Stufe {building.lvl}</p>
      {blocker && <p className="muted">{BLOCKERS[blocker]}</p>}
      {blocker !== 'max' && (
        <button type="button" className="wide" disabled={blocker !== null} onClick={onUpgrade}>
          Auf Stufe {building.lvl + 1} ausbauen · {formatDuration(buildSeconds(building.lvl))}
        </button>
      )}
    </>
  );
}

/** Sheet zur angetippten Kachel: Bauen auf freiem Feld, sonst Gebäude ansehen und ausbauen. */
export function TileSheet({ state, setState, now, tile, onClose }) {
  const { base } = state;
  const building = tile && buildingAt(base, tile.x, tile.y);
  const title = !tile
    ? ''
    : building
      ? BUILDINGS[building.type].name
      : TERRAIN[base.tiles[tile.y * base.w + tile.x].t].name;

  function act(change) {
    setState(change);
    onClose();
  }

  return (
    <Sheet open={tile !== null} onClose={onClose} title={title}>
      {tile && !building && (
        <BuildMenu base={base} tile={tile} onBuild={(id) => act((s) => startBuild(s, id, tile.x, tile.y, Date.now()))} />
      )}
      {building && (
        <BuildingDetails
          base={base}
          building={building}
          now={now}
          onUpgrade={() => act((s) => startUpgrade(s, building.id, Date.now()))}
          onCancel={() => act((s) => cancelBuild(s, building.id))}
        />
      )}
    </Sheet>
  );
}
