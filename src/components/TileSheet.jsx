import {
  BOOST_FACTOR,
  BOOST_MIN,
  CHARGE_CAP,
  BURST_BONUS,
  BURST_EVERY_MS,
  BURST_MS,
  STREAK_BONUS,
  COOLING,
  CORE_CAP,
  DEPOT_CAP,
  PENDING,
  QUEUE_SLOTS,
} from '../game/balance.js';
import {
  marchTo,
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
import { BUILDINGS, MAX_LEVEL, RECIPES, roleOf, buildingName, recipeText, mergeSeconds, upgradeEnd } from '../game/buildings.js';
import { mergeBlocker, mergeBuildings, mergeOptions, splitBlocker, splitBuilding } from '../game/merge.js';
import {
  actualOutput,
  boostSeconds,
  buildingStatus,
  canBurst,
  canIgnite,
  coilCapacity,
  cooling,
  coolingPartners,
  effectOf,
  ignite,
  isBoosting,
  isBursting,
  nominalOutput,
  nominalUse,
  startBurst,
  resourceFlow,
  streakBonus,
} from '../game/economy.js';
import { mergeText } from './factionText.js';
import { factionName } from '../game/names.js';
import { RESOURCES } from '../game/resources.js';
import { BuildMenu } from './BuildMenu.jsx';
import { BuildingIcon } from './BuildingIcon.jsx';
import { Condition } from './Condition.jsx';
import { costText, formatAmount, formatCountdown, formatDuration, signed } from './format.js';
import { lacking } from '../game/resources.js';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';
import { fullText, statusText } from './status.js';
import { Slowed } from './Slowed.jsx';
import { HIVE_ROOM } from '../game/balance.js';
import { isSwarm } from '../game/swarm.js';
import { HOME, placeById } from '../game/places.js';
import { LOW } from '../game/balance.js';
import { housing, roomsOf, sizeFactor, teamMs } from '../game/people.js';
import { crewSlots } from '../game/crews.js';
import { OutpostInfo } from './Outposts.jsx';
import { GuardDuty, SortieNote } from './Raids.jsx';
import { sendGuards } from '../game/raiders.js';
import { fighterOf, leaveOutpost, postUse } from '../game/outposts.js';
import { hitText, guardText, gunText, HOME_GUARDS } from './fightText.js';
import { homeFighters } from '../game/homeguard.js';
import { hitOf } from '../game/guns.js';
import { Clearing, Hideout, Perch } from './Clearing.jsx';

const TERRAIN = { ground: 'Boden', rock: 'Fels', crystal: 'Kristallader', water: 'Wasser', ruin: 'Ruine' };

const NAMES = Object.fromEntries(RESOURCES.map(({ id, name }) => [id, name]));

const short = (state, cost) => costText(lacking(state.res, cost));
const rate = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
const percent = (share) => `${Math.round(share * 100)} %`;
const smelters = (count) => (count === 1 ? '1 Schmelze' : `${count} Schmelzen`);

/** Zeilen "jetzt → nach dem Ausbau" für Erzeugung, Verbrauch und Lagerplatz. */
function figuresOf(state, base, building) {
  const next = building.lvl < MAX_LEVEL && !building.merging ? { ...building, lvl: building.lvl + 1 } : null;
  const line = (label, now, then, unit) => ({
    label,
    text: `${rate(now)}${then === null ? '' : ` → ${rate(then)}`}${unit}`,
  });
  const lines = [];
  const output = nominalOutput(building, base);
  if (output) {
    lines.push(line(`Erzeugt ${NAMES[output.id]}`, output.perHour, next && nominalOutput(next, base).perHour, ' je Stunde'));
    // Voll besetzt und versorgt stimmt beides überein. Sonst steht hier, was wirklich ankommt.
    const actual = actualOutput(state, building).perHour;
    if (rate(actual) !== rate(output.perHour)) lines.push(line('Kommt gerade an', actual, null, ' je Stunde'));
  }
  for (const [id, perHour] of Object.entries(postUse(state, building.type))) {
    lines.push(line(`Braucht ${NAMES[id]}`, perHour * LOW[building.lvl], next && perHour * LOW[next.lvl], ' je Stunde'));
  }
  const fighter = fighterOf(state, building.type);
  if (fighter) lines.push(line('Stärke', hitOf(fighter.kind, building.lvl), next && hitOf(fighter.kind, next.lvl), ''));
  nominalUse(state, building).forEach(({ id, perHour }, i) => {
    lines.push(line(`Braucht ${NAMES[id]}`, perHour, next && nominalUse(state, next)[i].perHour, ' je Stunde'));
  });
  if (roomsOf(building) > 0) lines.push(line('Wohnplätze', roomsOf(building), next && roomsOf(next), ''));
  const table = {
    core: ['Lagerplatz', CORE_CAP, ''],
    depot: ['Lagerplatz', DEPOT_CAP, ''],
    fabricator: ['Plätze in der Warteschlange', QUEUE_SLOTS, ''],
    coil: ['Fasst Energie', CHARGE_CAP, ''],
    plasmaplant: ['Fasst Energie', CHARGE_CAP.map((_, lvl) => coilCapacity(state, { ...building, lvl })), ''],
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

/** Was nur dieses Kombi-Gebäude bei der eigenen Fraktion kann, bei allen gleich aufgebaut. children: wie weit es gerade ist. */
function Ability({ state, building, children }) {
  if (!effectOf(state, building)) return null;
  const [name, text] = mergeText(state, building.type);
  return (
    <div className="ability">
      <p>
        <strong>{name}:</strong> {text}
      </p>
      {children}
    </div>
  );
}

/** Eine Zeile mit dem heutigen Stand. */
const Now = ({ label, children }) => (
  <p className="fact">
    <span>{label}</span> <span>{children}</span>
  </p>
);

/** Die eigene Wirkung einer Großschmelze und wie weit sie damit ist. */
function Melting({ state, building, onBurst }) {
  const effect = effectOf(state, building);
  const wait = building.burstMs ?? 0;
  return (
    <Ability state={state} building={building}>
      {effect === 'streak' && <Now label="Bonus jetzt">+{percent(streakBonus(building))}</Now>}
      {effect === 'afterglow' && <Now label="Glut reicht für">{formatDuration(Math.floor((building.glowMs ?? 0) / 60000) * 60)}</Now>}
      {effect === 'burst' && isBursting(building) && <Now label="Läuft noch">{formatCountdown((wait - BURST_EVERY_MS + BURST_MS) / 1000)}</Now>}
      {effect === 'burst' && !isBursting(building) && (
        <button type="button" className="wide" disabled={!canBurst(state, building)} onClick={onBurst}>
          {wait > 0 ? `Stoßbetrieb wieder in ${formatDuration(Math.ceil(wait / 60000) * 60)}` : 'Stoßbetrieb starten'}
        </button>
      )}
    </Ability>
  );
}

/** Wo das Erzeugte bleibt: gleich wieder verbraucht oder noch im Ausgang. */
function Whereabouts({ state, building, status }) {
  const id = BUILDINGS[building.type].out;
  // Bei vollem Lager sagt es schon die Statuszeile.
  if (!id || status === 'full') return null;
  const { spending, net } = resourceFlow(state, id);
  const waiting = Math.floor(state.pending[id] ?? 0);
  return (
    <>
      {spending.length > 0 && (
        <p className="fact">
          <span>Bleibt nach Verbrauch</span> <span>{signed(net)} je Stunde</span>
        </p>
      )}
      {PENDING.includes(id) && waiting >= 1 && (
        <p className="fact">
          <span>Im Ausgang, zum Einsammeln</span> <span>{formatAmount(waiting)}</span>
        </p>
      )}
    </>
  );
}

/** Was nur Kühlung, Spule und Warteschlange zu sagen haben. */
function Special({ state, building, now, onIgnite, onBurst }) {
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
        <Melting state={state} building={building} onBurst={onBurst} />
      </>
    );
  }
  if (building.type === 'arcology') {
    const militia = homeFighters(state).find((f) => f.kind === 'guard' && f.building === building);
    return (
      <Ability state={state} building={building}>
        {militia && <Now label="Stärke der Miliz">{hitText(militia.fight, militia.lvl)}</Now>}
      </Ability>
    );
  }
  if (building.type === 'fabricator') {
    return (
      <p className="muted">
        Sind alle Trupps belegt, reihst du beim Gebäude den nächsten Ausbau ein. Er startet von selbst, auch wenn du weg
        bist.
      </p>
    );
  }
  if (BUILDINGS[building.type].charges && building.lvl > 0) {
    const cap = coilCapacity(state, building);
    const charge = Math.min(cap, state.charge);
    const effect = effectOf(state, building);
    return (
      <>
        <Ability state={state} building={building} />
        <p className="fact">
          <span>{effect ? 'Speicher für Überschuss' : 'Ladung (nur Überschuss)'}</span>{' '}
          <span data-testid="charge">
            {formatAmount(charge)} / {formatAmount(cap)}
          </span>
        </p>
        <meter className="charge" min="0" max={cap} value={charge} aria-label="Ladung" />
        {isBoosting(state) ? (
          <p>
            Zündung läuft: noch <strong>{formatCountdown(boostSeconds(state, now))}</strong>
          </p>
        ) : effect === 'auto' ? null : (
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
  const look = useLook();
  const own = mergeOptions(state).filter((o) => o.ids.includes(building.id));
  const option = own.find((o) => o.ready) ?? own.find((o) => o.reason === 'level') ?? own[0];
  if (option?.ready) {
    const [name, text] = mergeText(state, option.type);
    return (
      <div className="merge">
        <p>
          <strong>{name}:</strong> {text}
        </p>
        {mergeBlocker(state, option) === 'crew' && <p className="muted">Alle Bautrupps sind beschäftigt.</p>}
        {mergeBlocker(state, option) === 'drones' && <p className="muted">Zu wenige Drohnen: Jede Baustelle braucht 2.</p>}
        <button
          type="button"
          className="wide merge__go"
          disabled={mergeBlocker(state, option) !== null}
          onClick={() => onMerge(option)}
        >
          {factionName(look, option.type) ? `Verschmelzen: ${buildingName(option.type, look)}` : BUILDINGS[option.type].action} · <span className="nowrap">{formatDuration(teamMs(state, mergeSeconds(option.lvl)) / 1000)}</span>
        </button>
      </div>
    );
  }
  if (option) {
    const name = buildingName(option.type, look);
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
      {recipeText(type, look)}
      {locked ? ` (ab Kern ${unlockLevel(type)})` : ''}.
    </p>
  );
}

function BuildingDetails({ state, setState, place, building, now, accent, onUpgrade, onCancel, onMove, onIgnite, onBurst, onQueue, onUnqueue, onMerge, onSplit, onTitan, onRoad, onWay, onLeave, onDuty }) {
  const look = useLook();
  const base = placeById(state, place);
  const home = place === HOME;
  const working = building.lvl > 0;
  const statusId = working ? buildingStatus(state, building) : null;
  const stopped = statusId === 'full' && roleOf(building.type) !== 'reactor';
  const status = stopped ? fullText(state, BUILDINGS[building.type].out) : working ? statusText(statusId, building.type) : null;
  const lines = working ? figuresOf(state, base, building) : [];
  // Wachen und Miliz der Hauptbasis, die in diesem Gebäude wohnen.
  const squad = home && homeFighters(state).find((f) => f.kind === 'guard' && f.building === building);
  const info = (
    <>
      {status && <p data-testid="status">{status}</p>}
      <Condition id={`${home ? 'base' : 'post'}:${building.id}`} state={state} setState={setState} now={now} />
      {lines.map(({ label, text }) => (
        <p key={label} className="fact">
          <span>{label}</span> <span>{text}</span>
        </p>
      ))}
      {working && <Whereabouts state={state} building={building} status={statusId} />}
      {building.type === 'core' && <p className="muted">Liefert immer etwas {isSwarm(state) ? '' : 'Nahrung, Wasser, '}Energie und Legierung.</p>}
      {building.type === 'hive' && (
        <p className="fact">
          <span>Drohnenplätze</span> <span>+{HIVE_ROOM[building.lvl]}{building.lvl < MAX_LEVEL ? `, nächste Stufe +${HIVE_ROOM[building.lvl + 1]}` : ''}</span>
        </p>
      )}
      {building.type === 'command' && <OutpostInfo state={state} now={now} outpost={base} onRoad={onRoad} onWay={onWay} onLeave={onLeave} />}
      {(building.type === 'turret' || building.type === 'plasma') && <p className="muted">{gunText(state, Math.max(1, building.lvl), BUILDINGS[building.type].power)}</p>}
      {squad && building.type !== 'arcology' && <p className="muted">{guardText(state, squad.lvl)} {HOME_GUARDS}</p>}
            {building.type === 'guard' && working && !fighterOf(state, 'guard') && <p className="muted">Ruht: Deine Wachen starten {home ? 'vom Kern' : 'vom Leitstand'} aus.</p>}
      {!home && ['guard', 'command'].includes(building.type) && working && fighterOf(state, building.type) && <GuardDuty state={state} outpost={base} building={building} now={now} onDuty={onDuty} />}
      {home && building.type === 'guard' && working && <SortieNote state={state} building={building} now={now} />}
      {working && roomsOf(building) > 0 && <p className="muted">{roomEffect(state, building)}</p>}
      <Special state={state} building={building} now={now} onIgnite={onIgnite} onBurst={onBurst} />
      <Perch state={state} place={base} building={building} />
      {working && !BUILDINGS[building.type].unique && <Hideout state={state} setState={setState} building={building} />}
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
    drones: 'Zu wenige Drohnen: Jede Baustelle braucht 2.',
    queued: `Wartet auf Platz ${slot + 1} auf einen Bautrupp.`,
    core: home ? 'Erst den Kommandokern ausbauen' : `Erst ausbauen: ${buildingName('command', look)}`,
    max: building.lvl >= MAX_LEVEL ? 'Höchststufe erreicht' : home ? 'Die Probekolonie geht bis Kern 5.' : 'Höher geht es mit dem nächsten Kommandokern.',
    cost: `Es fehlen ${short(state, cost)}`,
  };
  return (
    <>
      <div className="building-head">
        <BuildingIcon type={building.type} accent={accent} lvl={building.lvl} />
        <p>
          Stufe {building.lvl}
          {/* Heißt es bei der Fraktion anders, steht hier, was es ist. */}
          {factionName(look, building.type) && <small> · {buildingName(building.type)}</small>}
        </p>
      </div>
      {home && <Merge state={state} building={building} onMerge={onMerge} />}
      {info}
      {notes[blocker] && <p className="muted">{notes[blocker]}</p>}
      {!blocker && <Slowed state={state} />}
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
export function TileSheet({ state, setState, now, tile, onClose, onPlace, onMove, onTitan, onRoad, onWay, accent }) {
  const place = tile?.place ?? HOME;
  const base = placeById(state, place) ?? state.base;
  const building = tile && buildingAt(base, tile.x, tile.y);
  const terrain = tile && base.tiles[tile.y * base.w + tile.x].t;
  const look = useLook();
  const title = !tile
    ? ''
    : building
      ? buildingName(building.type, look)
      : terrain === 'ruin'
        ? TERRAIN.ruin
        : `Bauen auf ${TERRAIN[terrain]}`;

  function act(change) {
    setState(change);
    onClose();
  }

  return (
    <Sheet open={tile !== null} onClose={onClose} title={title}>
      {tile && !building && terrain === 'ruin' && <p className="muted">Das Räumen kommt in einer späteren Version.</p>}
      {tile && !building && terrain !== 'ruin' && base.tiles[tile.y * base.w + tile.x].work === undefined && (
        <BuildMenu
          key={`${place}:${tile.x},${tile.y}`}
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
      {tile && !building && terrain !== 'ruin' && <Clearing state={state} setState={setState} tile={tile} now={now} onDone={onClose} />}
      {building && (
        <BuildingDetails
          state={state}
          setState={setState}
          place={place}
          building={building}
          onRoad={onRoad}
          onWay={onWay}
          onDuty={(duty, beat) => setState((s) => sendGuards(s, building.id, duty, beat, Date.now()))}
          onLeave={() => act((s) => leaveOutpost(s, place, upgradeCost, Date.now()))}
          now={now}
          accent={accent}
          onUpgrade={() => act((s) => startUpgrade(s, building.id, Date.now()))}
          onCancel={() => act((s) => cancelBuild(s, building.id, Date.now()))}
          onIgnite={() => act(ignite)}
          onBurst={() => act((s) => startBurst(s, building.id))}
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
