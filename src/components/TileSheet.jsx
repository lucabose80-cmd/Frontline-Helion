import {
  BOOST_FACTOR,
  BOOST_MIN,
  CHARGE_CAP,
  STREAK_BONUS,
  COOLING,
  CORE_CAP,
  DEPOT_CAP,
  QUEUE_SLOTS,
} from '../game/balance.js';
import {
  buildableIn,
  marchTo,
  maxLevel,
  buildBlocker,
  buildCost,
  buildingAt,
  cancelBuild,
  coreLevel,
  dequeue,
  enqueue,
  isLarge,
  queueBlocker,
  queueSlots,
  secondsLeft,
  startBuild,
  startUpgrade,
  unlockLevel,
  upgradeBlocker,
  upgradeCost,
} from '../game/build.js';
import { BUILDINGS, MAX_LEVEL, RECIPES, roleOf, buildingName, mergeSeconds, upgradeEnd } from '../game/buildings.js';
import { mergeBlocker, mergeBuildings, mergeOptions, splitBlocker, splitBuilding } from '../game/merge.js';
import {
  boostSeconds,
  buildingStatus,
  canIgnite,
  coilCapacity,
  cooling,
  coolingPartners,
  ignite,
  isBoosting,
  nominalOutput,
  nominalUse,
  streakBonus,
} from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { costText, formatAmount, formatCountdown, formatDuration } from './format.js';
import { lacking } from '../game/resources.js';
import { Sheet } from './Sheet.jsx';
import { statusText } from './status.js';
import { HOME, placeById } from '../game/places.js';
import { OUTPOST_USE, LOW, TURRET_RANGE } from '../game/balance.js';
import { housing, roomsOf, sizeFactor, teamMs } from '../game/people.js';
import { crewSlots } from '../game/crews.js';
import { HUNGRY_NOTE } from './PeopleSheet.jsx';
import { OutpostInfo } from './Outposts.jsx';
import { GuardDuty } from './Raids.jsx';
import { switchDuty } from '../game/raiders.js';
import { leaveOutpost } from '../game/outposts.js';

const TERRAIN = {
  ground: { name: 'Boden', hint: '' },
  rock: { name: 'Fels', hint: 'Hier hält nur ein Kristallbohrer.' },
  crystal: { name: 'Kristallader', hint: 'Hier hält nur ein Kristallbohrer. Er fördert hier die Hälfte mehr.' },
  water: { name: 'Kühlwasser', hint: 'Hier steht nur die Kühlpumpe. Sie kühlt Nanoschmelzen direkt daneben.' },
  ruin: { name: 'Ruine', hint: 'Das Räumen kommt in einer späteren Version.' },
};

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

/** Fehlende Beträge aufrunden, sonst steht dort 0. */
const missing = (state, cost) => formatAmount(Math.ceil(cost - state.res.alloy));
const short = (state, cost) => costText(lacking(state.res, cost));
const rate = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
const percent = (share) => `${Math.round(share * 100)} %`;
const smelters = (count) => (count === 1 ? '1 Schmelze' : `${count} Schmelzen`);

function BuildMenu({ state, tile, accent, onBuild, onMove }) {
  const place = tile.place ?? HOME;
  const base = placeById(state, place);
  // Was auf diesem Gelände grundsätzlich nicht geht, wird gar nicht erst angeboten.
  const type = base.tiles[tile.y * base.w + tile.x].t;
  const choices = buildableIn(place).filter((id) => BUILDINGS[id].terrain.includes(type));
  const blockers = choices.map((id) => buildBlocker(state, id, tile.x, tile.y, place));
  return (
    <>
      {TERRAIN[type].hint && <p className="muted">{TERRAIN[type].hint}</p>}
      {type === 'water' && (
        <p>
          {coolingPartners(base, 'pump', tile.x, tile.y).length
            ? `An dieser Stelle kühlt sie ${smelters(coolingPartners(base, 'pump', tile.x, tile.y).length)}.`
            : 'An dieser Stelle steht noch keine Schmelze daneben.'}
        </p>
      )}
      {state.people.hungry && <p className="muted">{HUNGRY_NOTE}</p>}
      {blockers.includes('busy') && <p className="muted">Alle Bautrupps sind beschäftigt.</p>}
      <div className="build-grid">
        {choices.map((id, i) => {
          const { w, h } = BUILDINGS[id];
          const name = buildingName(id);
          const blocker = blockers[i];
          const cost = buildCost(id, 0);
          const rearrange = blocker === 'space' && isLarge(id);
          const note = {
            locked: `ab Kern ${unlockLevel(id)}`,
            limit: place === HOME ? 'Höchstzahl: Kern ausbauen' : 'Höchstzahl erreicht',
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
  const next = building.lvl < MAX_LEVEL && !building.merging ? { ...building, lvl: building.lvl + 1 } : null;
  const line = (label, now, then, unit) => ({
    label,
    text: `${rate(now)}${then === null ? '' : ` → ${rate(then)}`}${unit}`,
  });
  const lines = [];
  const output = nominalOutput(building, base);
  if (output) {
    lines.push(line(`Erzeugt ${NAMES[output.id]}`, output.perHour, next && nominalOutput(next, base).perHour, ' je Stunde'));
  }
  for (const [id, perHour] of Object.entries(OUTPOST_USE[building.type] ?? {})) {
    lines.push(line(`Braucht ${NAMES[id]}`, perHour * LOW[building.lvl], next && perHour * LOW[next.lvl], ' je Stunde'));
  }
  if (building.type === 'turret' || building.type === 'guard') {
    lines.push(line('Stärke', 3 + 2 * building.lvl, next && 3 + 2 * next.lvl, ''));
  }
  nominalUse(building).forEach(({ id, perHour }, i) => {
    lines.push(line(`Braucht ${NAMES[id]}`, perHour, next && nominalUse(next)[i].perHour, ' je Stunde'));
  });
  if (roomsOf(building) > 0) lines.push(line('Wohnplätze', roomsOf(building), next && roomsOf(next), ''));
  const table = {
    core: ['Lagerplatz', CORE_CAP, ''],
    depot: ['Lagerplatz', DEPOT_CAP, ''],
    fabricator: ['Plätze in der Warteschlange', QUEUE_SLOTS, ''],
    coil: ['Fasst Energie', CHARGE_CAP, ''],
    plasmaplant: ['Fasst Energie', CHARGE_CAP.map((cap) => cap * BUILDINGS.plasmaplant.charges), ''],
    pump: ['Kühlt um', COOLING.map((share) => share * 100), ' %'],
  }[building.type];
  if (table) {
    const [label, values, unit] = table;
    lines.push(line(label, values[building.lvl], next && values[next.lvl], unit));
  }
  // Im Kraftwerk steht die Dauer schon auf dem Knopf, für die Zeile ist kein Platz.
  if (building.type === 'coil') lines.push(line('Zündung', BOOST_MIN[building.lvl], next && BOOST_MIN[next.lvl], ' min'));
  return lines;
}

/** Was der nächste Ausbau eines Wohngebäudes für die Bauzeit bringt, wenn alle eingezogen sind. */
function roomEffect(state, building) {
  const slots = crewSlots(state);
  const factor = (rooms) => sizeFactor(Math.max(2, Math.floor(rooms / slots)));
  const rooms = housing(state.base);
  const more = building.lvl < MAX_LEVEL && !building.merging ? roomsOf(building, building.lvl + 1) - roomsOf(building) : 0;
  const gain = Math.round((1 - factor(rooms + more) / factor(rooms)) * 100);
  if (gain < 1) return 'Hier wohnen deine Leute. Je mehr es sind, desto schneller bauen sie.';
  return `Sind nach dem Ausbau alle eingezogen, dauert der nächste Bau ${gain} % kürzer.`;
}

/** Was nur Kühlung, Spule und Warteschlange zu sagen haben. */
function Special({ state, building, now, onIgnite }) {
  const { base } = state;
  if (building.type === 'pump' && building.lvl > 0) {
    const count = coolingPartners(base, 'pump', building.x, building.y).length;
    return (
      <p>
        {count
          ? `Kühlt ${smelters(count)}: +${percent(COOLING[building.lvl])} Legierung.`
          : 'Kühlt nichts. Setze eine Schmelze direkt daneben.'}
      </p>
    );
  }
  if (roleOf(building.type) === 'smelter' && building.lvl > 0) {
    const cooled = cooling(base, building);
    return (
      <>
        {cooled > 0 && <p>Gekühlt: +{percent(cooled)} Legierung.</p>}
        {building.type === 'megasmelter' && (
          <p>
            {streakBonus(building) > 0
              ? `Serienbetrieb: +${percent(streakBonus(building))} Legierung.`
              : `Serienbetrieb: +${percent(STREAK_BONUS)} nach einer Stunde ohne Stocken.`}
          </p>
        )}
      </>
    );
  }
  if (building.type === 'arcology') return <p className="muted">{BUILDINGS.arcology.bonus}</p>;
  if (building.type === 'fabricator') {
    return (
      <p className="muted">
        Sind alle Trupps belegt, reihst du beim Gebäude den nächsten Ausbau ein. Er startet von selbst, auch wenn du weg
        bist.
      </p>
    );
  }
  if (BUILDINGS[building.type].charges && building.lvl > 0) {
    const cap = coilCapacity(building);
    const charge = Math.min(cap, state.charge);
    return (
      <>
        <p className="fact">
          <span>Ladung (nur Überschuss)</span>{' '}
          <span data-testid="charge">
            {formatAmount(charge)} / {formatAmount(cap)}
          </span>
        </p>
        <meter className="charge" min="0" max={cap} value={charge} aria-label="Ladung" />
        {isBoosting(state) ? (
          <p>
            Zündung läuft: noch <strong>{formatCountdown(boostSeconds(state, now))}</strong>
          </p>
        ) : (
          <button type="button" className="wide" disabled={!canIgnite(state)} onClick={onIgnite}>
            Zünden · {BOOST_FACTOR}-fach für {BOOST_MIN[building.lvl]} min
          </button>
        )}
      </>
    );
  }
  return null;
}

/** Verschmelzen anbieten, oder sagen, was dafür fehlt. So findet man die Rezepte ohne Anleitung. */
function Merge({ state, building, onMerge }) {
  const own = mergeOptions(state).filter((o) => o.ids.includes(building.id));
  const option = own.find((o) => o.ready) ?? own.find((o) => o.reason === 'level') ?? own[0];
  if (option?.ready) {
    return (
      <div className="merge">
        <p>{BUILDINGS[option.type].bonus} Ausbauen geht dann in einem Zug.</p>
        {mergeBlocker(state, option) === 'crew' && <p className="muted">Alle Bautrupps sind beschäftigt.</p>}
        <button
          type="button"
          className="wide merge__go"
          disabled={mergeBlocker(state, option) !== null}
          onClick={() => onMerge(option)}
        >
          {BUILDINGS[option.type].action} · <span className="nowrap">{formatDuration(teamMs(state, mergeSeconds(option.lvl)) / 1000)}</span>
        </button>
      </div>
    );
  }
  if (option) {
    const name = buildingName(option.type);
    return (
      <p className="merge">
        {option.reason === 'level'
          ? `${name}: Dafür alle auf Stufe ${option.lvl} bringen.`
          : `${name}: Dafür müssen alle fertig sein und nicht in der Warteschlange stehen.`}
      </p>
    );
  }
  const type = RECIPES.find((id) => Object.hasOwn(BUILDINGS[id].of, building.type));
  if (!type) return null;
  const locked = coreLevel(state.base) < unlockLevel(type);
  return (
    <p className="muted">
      {BUILDINGS[type].recipe}
      {locked ? ` (ab Kern ${unlockLevel(type)})` : ''}.
    </p>
  );
}

function BuildingDetails({ state, place, building, now, accent, onUpgrade, onCancel, onMove, onIgnite, onQueue, onUnqueue, onMerge, onSplit, onTitan, onRoad, onLeave, onDuty }) {
  const base = placeById(state, place);
  const home = place === HOME;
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
      {building.type === 'command' && <OutpostInfo state={state} outpost={base} onRoad={onRoad} onLeave={onLeave} />}
      {building.type === 'turret' && <p className="muted">Deckt alles im Umkreis von {TURRET_RANGE} Kacheln, auch vor Überfällen.</p>}
      {building.type === 'guard' && working && <GuardDuty building={building} now={now} onDuty={onDuty} />}
      {working && roomsOf(building) > 0 && <p className="muted">{roomEffect(state, building)}</p>}
      <Special state={state} building={building} now={now} onIgnite={onIgnite} />
    </>
  );
  if (building.buildEnd !== null) {
    return (
      <>
        <p>
          {building.merging
            ? 'Wird verschmolzen'
            : building.lvl === 0
              ? 'Wird gebaut'
              : `Wird auf Stufe ${building.lvl + 1} ausgebaut`}
          : noch{' '}
          <strong>{formatCountdown(secondsLeft(building, now))}</strong>
        </p>
        {info}
        <button type="button" className="wide" onClick={onCancel}>
          {building.merging
            ? 'Verschmelzen abbrechen'
            : `${building.lvl === 0 ? 'Bau' : 'Ausbau'} abbrechen (+${costText(upgradeCost(state, building))})`}
        </button>
      </>
    );
  }
  const blocker = upgradeBlocker(state, building);
  const cost = building.lvl < MAX_LEVEL ? upgradeCost(state, building) : {};
  const needsTitan = cost.titan > state.res.titan;
  // Sind alle Trupps belegt, übernimmt die Warteschlange.
  const queueing = home && blocker === 'busy' && queueSlots(base) > 0;
  const full = queueing && queueBlocker(state, building);
  const slot = state.queue.indexOf(building.id);
  const notes = {
    busy: queueing
      ? { full: 'Die Warteschlange ist voll.', cost: `Es fehlen ${short(state, cost)}` }[full]
      : 'Alle Bautrupps sind beschäftigt.',
    queued: `Wartet auf Platz ${slot + 1} auf einen Bautrupp.`,
    core: home ? 'Erst den Kommandokern ausbauen' : 'Erst den Leitstand ausbauen',
    max: building.lvl < MAX_LEVEL && !home ? 'Höher geht es mit dem nächsten Kommandokern.' : 'Höchststufe erreicht',
    cost: `Es fehlen ${short(state, cost)}`,
  };
  return (
    <>
      <div className="building-head">
        <BuildingIcon type={building.type} accent={accent} />
        <p>Stufe {building.lvl}</p>
      </div>
      {home && <Merge state={state} building={building} onMerge={onMerge} />}
      {info}
      {notes[blocker] && <p className="muted">{notes[blocker]}</p>}
      {queueing && (
        <button type="button" className="wide" disabled={full !== null} onClick={onQueue}>
          Einreihen · {costText(cost)}
        </button>
      )}
      {blocker === 'queued' && (
        <button type="button" className="wide" onClick={onUnqueue}>
          Aus der Warteschlange nehmen (+{costText(cost)})
        </button>
      )}
      {!queueing && blocker !== 'max' && blocker !== 'queued' && (
        <button type="button" className="wide" disabled={blocker !== null} onClick={onUpgrade}>
          Auf Stufe {building.lvl + 1} ausbauen · {costText(cost)} ·{' '}
          <span className="nowrap">{formatDuration(marchTo(state, place) + (upgradeEnd(state, building, now) - now) / 1000)}</span>
        </button>
      )}
      {needsTitan && (
        <button type="button" className="wide" onClick={onTitan}>
          Titan besorgen
        </button>
      )}
      {!BUILDINGS[building.type].unique && (
        <div className="sheet-row">
          <button type="button" className="wide" onClick={onMove}>
            Versetzen
          </button>
          {splitBlocker(state, building) === null && (
            <button type="button" className="wide" onClick={onSplit}>
              Trennen
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Sheet zur angetippten Kachel: Bauen auf freiem Feld, sonst Gebäude ansehen und ausbauen. */
export function TileSheet({ state, setState, now, tile, onClose, onPlace, onMove, onTitan, onRoad, accent }) {
  const place = tile?.place ?? HOME;
  const base = placeById(state, place) ?? state.base;
  const building = tile && buildingAt(base, tile.x, tile.y);
  const title = !tile
    ? ''
    : building
      ? buildingName(building.type)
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
            if (!isLarge(id)) return act((s) => startBuild(s, id, tile.x, tile.y, Date.now(), place));
            onPlace(id, tile);
            return onClose();
          }}
          onMove={() => {
            onMove(null, place);
            onClose();
          }}
        />
      )}
      {building && (
        <BuildingDetails
          state={state}
          place={place}
          building={building}
          onRoad={onRoad}
          onDuty={() => setState((s) => switchDuty(s, building.id, Date.now()))}
          onLeave={() => act((s) => leaveOutpost(s, place, upgradeCost, Date.now()))}
          now={now}
          accent={accent}
          onUpgrade={() => act((s) => startUpgrade(s, building.id, Date.now()))}
          onCancel={() => act((s) => cancelBuild(s, building.id, Date.now()))}
          onIgnite={() => act(ignite)}
          onQueue={() => act((s) => enqueue(s, building.id))}
          onUnqueue={() => act((s) => dequeue(s, building.id))}
          onMerge={({ type, ids }) => act((s) => mergeBuildings(s, type, ids, Date.now()))}
          onSplit={() => act((s) => splitBuilding(s, building.id))}
          onTitan={onTitan}
          onMove={() => {
            onMove(building, place);
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}
