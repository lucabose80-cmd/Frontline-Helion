import { CORE_CAP, DEPOT_CAP } from '../game/balance.js';
import {
  buildBlocker,
  buildCost,
  buildingAt,
  buildSeconds,
  cancelBuild,
  isLarge,
  secondsLeft,
  startBuild,
  startUpgrade,
  upgradeBlocker,
} from '../game/build.js';
import { BUILDABLE, BUILDINGS, MAX_LEVEL } from '../game/buildings.js';
import { buildingStatus, nominalOutput, nominalUse } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { formatAmount, formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';
import { statusText } from './status.js';

const TERRAIN = {
  ground: { name: 'Boden', hint: '' },
  rock: { name: 'Fels', hint: 'Hier hält nur ein Kristallbohrer.' },
  crystal: { name: 'Kristallader', hint: 'Hier hält nur ein Kristallbohrer. Er fördert hier die Hälfte mehr.' },
  water: { name: 'Kühlwasser', hint: 'Wasser lässt sich nicht bebauen.' },
  ruin: { name: 'Ruine', hint: 'Das Räumen kommt in einer späteren Version.' },
};

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

/** Fehlende Beträge aufrunden, sonst steht dort 0. */
const missing = (state, cost) => formatAmount(Math.ceil(cost - state.res.alloy));
const rate = (value) => String(Math.round(value * 10) / 10).replace('.', ',');

function BuildMenu({ state, tile, accent, onBuild, onMove }) {
  const { base } = state;
  // Was auf diesem Gelände grundsätzlich nicht geht, wird gar nicht erst angeboten.
  const type = base.tiles[tile.y * base.w + tile.x].t;
  const choices = BUILDABLE.filter((id) => BUILDINGS[id].terrain.includes(type));
  const blockers = choices.map((id) => buildBlocker(state, id, tile.x, tile.y));
  return (
    <>
      {TERRAIN[type].hint && <p className="muted">{TERRAIN[type].hint}</p>}
      {blockers.includes('busy') && <p className="muted">Alle Bautrupps sind beschäftigt.</p>}
      <div className="build-grid">
        {choices.map((id, i) => {
          const { name, w, h } = BUILDINGS[id];
          const blocker = blockers[i];
          const cost = buildCost(id, 0);
          const rearrange = blocker === 'space' && isLarge(id);
          const note = {
            limit: 'Höchstzahl: Kern ausbauen',
            space: rearrange ? 'Kein Platz, erst umbauen' : 'passt hier nicht',
            cost: `fehlen ${missing(state, cost)} Legierung`,
          }[blocker];
          return (
            <button
              key={id}
              type="button"
              className="card card--tall"
              aria-label={`${name}, ${w} × ${h} Kacheln, ${note ?? `${cost} Legierung`}`}
              disabled={blocker !== null && !rearrange}
              onClick={() => (rearrange ? onMove() : onBuild(id))}
            >
              <span className="card__art">
                <BuildingIcon type={id} accent={accent} />
              </span>
              <span>{name}</span>
              <small>{note ?? `${formatAmount(cost)} Legierung`}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Zeilen "jetzt → nach dem Ausbau" für Erzeugung, Verbrauch und Lagerplatz. */
function figuresOf(base, building) {
  const next = building.lvl < MAX_LEVEL ? { ...building, lvl: building.lvl + 1 } : null;
  const line = (label, now, then, unit) => ({
    label,
    text: `${rate(now)}${then === null ? '' : ` → ${rate(then)}`}${unit}`,
  });
  const lines = [];
  const output = nominalOutput(building, base);
  if (output) {
    lines.push(line(`Erzeugt ${NAMES[output.id]}`, output.perHour, next && nominalOutput(next, base).perHour, ' je Stunde'));
  }
  nominalUse(building).forEach(({ id, perHour }, i) => {
    lines.push(line(`Braucht ${NAMES[id]}`, perHour, next && nominalUse(next)[i].perHour, ' je Stunde'));
  });
  const table = { core: CORE_CAP, depot: DEPOT_CAP }[building.type];
  if (table) lines.push(line('Lagerplatz', table[building.lvl], next && table[next.lvl], ''));
  return lines;
}

function BuildingDetails({ state, building, now, accent, onUpgrade, onCancel, onMove }) {
  const { base } = state;
  const working = building.lvl > 0;
  const status = working ? statusText(buildingStatus(state, building), building.type) : null;
  const lines = working ? figuresOf(base, building) : [];
  const info = (
    <>
      {status && <p data-testid="status">{status}</p>}
      {lines.map(({ label, text }) => (
        <p key={label} className="fact">
          <span>{label}</span> <span>{text}</span>
        </p>
      ))}
      {building.type === 'core' && <p className="muted">Liefert immer etwas Nahrung, Wasser, Energie und Legierung.</p>}
      {building.type === 'habitat' && <p className="muted">Wohnplätze zählen, sobald das Personal kommt.</p>}
    </>
  );
  if (building.buildEnd !== null) {
    return (
      <>
        <p>
          {building.lvl === 0 ? 'Wird gebaut' : `Wird auf Stufe ${building.lvl + 1} ausgebaut`}: noch{' '}
          <strong>{formatCountdown(secondsLeft(building, now))}</strong>
        </p>
        {info}
        <button type="button" className="wide" onClick={onCancel}>
          {building.lvl === 0 ? 'Bau abbrechen' : 'Ausbau abbrechen'} (+{formatAmount(buildCost(building.type, building.lvl))} Legierung)
        </button>
      </>
    );
  }
  const blocker = upgradeBlocker(state, building);
  const cost = building.lvl < MAX_LEVEL ? buildCost(building.type, building.lvl) : 0;
  const notes = {
    busy: 'Alle Bautrupps sind beschäftigt.',
    core: 'Erst den Kommandokern ausbauen',
    max: 'Höchststufe erreicht',
    cost: `Es fehlen ${missing(state, cost)} Legierung`,
  };
  return (
    <>
      <div className="building-head">
        <BuildingIcon type={building.type} accent={accent} />
        <p>Stufe {building.lvl}</p>
      </div>
      {info}
      {blocker && <p className="muted">{notes[blocker]}</p>}
      {blocker !== 'max' && (
        <button type="button" className="wide" disabled={blocker !== null} onClick={onUpgrade}>
          Auf Stufe {building.lvl + 1} ausbauen · {formatAmount(cost)} Legierung ·{' '}
          <span className="nowrap">{formatDuration(buildSeconds(building.lvl))}</span>
        </button>
      )}
      {!BUILDINGS[building.type].unique && (
        <button type="button" className="wide" onClick={onMove}>
          Versetzen
        </button>
      )}
    </>
  );
}

/** Sheet zur angetippten Kachel: Bauen auf freiem Feld, sonst Gebäude ansehen und ausbauen. */
export function TileSheet({ state, setState, now, tile, onClose, onPlace, onMove, accent }) {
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
        <BuildMenu
          state={state}
          tile={tile}
          accent={accent}
          onBuild={(id) => {
            if (!isLarge(id)) return act((s) => startBuild(s, id, tile.x, tile.y, Date.now()));
            onPlace(id, tile);
            return onClose();
          }}
          onMove={() => {
            onMove(null);
            onClose();
          }}
        />
      )}
      {building && (
        <BuildingDetails
          state={state}
          building={building}
          now={now}
          accent={accent}
          onUpgrade={() => act((s) => startUpgrade(s, building.id, Date.now()))}
          onCancel={() => act((s) => cancelBuild(s, building.id))}
          onMove={() => {
            onMove(building);
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}
