import { useState } from 'react';
import { isDamaged } from '../render/effects/damage.js';
import { DUTY_MS, HOME_RAID_MS, RAID_MS, RAID_WARN_MS, SORTIE_MS, SUPPLY_MIN, WAVES } from '../game/balance.js';
import { coreLevel } from '../game/build.js';
import { buildingName } from '../game/buildings.js';
import { gunOf } from '../game/guns.js';
import { sortieOf } from '../game/sortie.js';
import { rulesOf } from '../game/factions.js';
import { dutyOf, nestKnown, outlookWith, raidCore, raidLoot, raidOutlook, raidPlan, raidsActive, replays, switchDuty, walkMs } from '../game/raiders.js';
import { teamMs } from '../game/people.js';
import { lacking } from '../game/resources.js';
import { damagedPlaces, structureAt } from '../game/repairs.js';
import { worldFor } from '../game/sight.js';
import { cancelWork, marchSeconds, targetName } from '../game/stations.js';
import { removeTower, startTower, towerBlocker, towerCore, towerCost, towerCount, towerLimit, towerName, towerRefund, towerSeconds, towerUpgradeBlocker, towerWork, upgradeTower } from '../game/towers.js';
import { towerSupplyInfo } from '../game/supplyInfo.js';
import { Condition } from './Condition.jsx';
import { costText, formatCountdown, formatDuration } from './format.js';
import { guardText, gunText, hitText } from './fightText.js';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';
import { SupplyBox } from './Supply.jsx';

/** Was ein Überfall trifft. */
const raidTarget = (state, target, look) => ({ road: 'Straße', base: 'Hauptbasis' })[target.kind] ?? targetName(state, target.id, look);

/** Wann der Überfall kommt. Nur wer das Nest kennt, weiß es früher als 30 min vorher. */
function arrival(state, raid, now) {
  const start = state.raids[raid.nest];
  // Kurz vorher warnt das Spiel immer, sonst muss man das Nest kennen.
  const left = start + walkMs(raid) - now;
  if (!nestKnown(state, raid)) return left <= RAID_WARN_MS ? `da in ${formatCountdown(left / 1000)}, aus unbekannter Richtung` : 'aus unbekannter Richtung';
  if (start === undefined) return 'bald';
  if (now < start) return `Aufbruch in ${formatCountdown((start - now) / 1000)}`;
  return `unterwegs, da in ${formatCountdown(left / 1000)}`;
}

/** Stärke gegen Abwehr eines Überfalls. */
export function RaidLine({ state, raid, now }) {
  const look = useLook();
  const { strength, power, holds, wave } = raidOutlook(state, raid);
  const off = strength === 0;
  const loot = holds && !off && raidLoot(state, raid);
  return (
    <>
      <span className="fact">
        <span>
          {WAVES[wave].name} auf {raidTarget(state, raid.target, look)}
          {!off && `: Abwehr ${power} von ${strength}`}
        </span>{' '}
        <strong className={holds ? 'good' : 'bad'}>{off ? 'fällt aus' : holds ? 'hält' : 'reicht nicht'}</strong>
      </span>
      <small className="muted">
        {arrival(state, raid, now)}
        {loot && ` · Beute ${costText(loot)}`}
      </small>
    </>
  );
}

/** Name einer beschädigten Stelle. */
function placeName(state, key, look) {
  const { kind, station, place, building } = structureAt(state, key);
  if (kind === 'base') return buildingName(building.type, look);
  if (kind === 'tower') return towerName(state);
  return kind === 'road' ? 'Straße' : targetName(state, (place ?? station).id, look);
}

/** Braucht die Abwehr Aufmerksamkeit? */
export const raidAlert = (state) =>
  isDamaged(state) || (raidsActive(state) && raidPlan(state).some((raid) => !raidOutlook(state, raid).holds));

const TOWER_NOTES = {
  core: (state) => `${towerName(state)} gibt es ab Kern ${towerCore(state)}.`,
  limit: () => 'Höchstzahl erreicht: Der Kern schaltet mehr frei.',
  dark: () => 'Erst erkunden.',
  far: () => 'Zu weit weg: höchstens 2 Kacheln neben Straße oder Station.',
  taken: () => 'Hier steht schon etwas.',
  water: () => 'Nicht auf Wasser.',
  busy: () => 'Alle Bautrupps sind beschäftigt.',
  cost: (state) => `Es fehlen ${costText(lacking(state.res, towerCost(state)))}.`,
};

const SHOWN = 4; // mehr passt auf kleinen Handys nicht ohne Scrollen, mit Schäden noch weniger

/** Übersicht der drohenden Überfälle. onTower: Turm setzen, onShow(raid): Weg zeigen. */
export function RaidSheet({ open, onClose, state, setState, now, onTower, onShow, onReplay }) {
  const active = raidsActive(state);
  const look = useLook();
  const raids = open ? raidPlan(state).map((raid) => ({ raid, outlook: raidOutlook(state, raid) })) : [];
  // Die Hauptbasis steht immer oben.
  const home = ({ raid }) => raid.target.kind === 'base';
  raids.sort((a, b) => home(b) - home(a) || a.outlook.holds - b.outlook.holds || b.outlook.strength - b.outlook.power - a.outlook.strength + a.outlook.power);
  const damaged = open ? damagedPlaces(state) : [];
  const log = replays(state);
  // Nach einem Durchbruch in der Hauptbasis sind viele Schäden auf einmal da.
  const listed = damaged.length > 2 ? 1 : damaged.length;
  const shown = SHOWN - Math.min(2, damaged.length);
  const limit = towerLimit(state);
  let intro = `Draußen alle ${RAID_MS / 3600000} Stunden, an der Hauptbasis alle ${HOME_RAID_MS / 3600000}. Rudel und Horden halten nur mehrere Verteidiger zusammen auf.`;
  if (coreLevel(state.base) < raidCore(state)) intro = `Ab Kern ${raidCore(state)} überfallen Streuner aus den Nestern deine Straßen, Stationen und die Hauptbasis.`;
  else if (!active) intro = `Ruhe, Überfälle beginnen in ${formatDuration(Math.max(60, Math.ceil((state.raidPeace - now) / 60000) * 60))}.`;
  else if (!raids.length) intro = 'Es steht noch nichts, was Streuner angreifen könnten.';
  return (
    <Sheet open={open} onClose={onClose} title="Überfälle und Abwehr">
      {open && (
        <>
          <p className="muted">{intro}</p>
          {damaged.length > 0 && (
            <div className="list">
              {damaged.slice(0, listed).map((key) => (
                <Condition key={key} id={key} state={state} setState={setState} now={now} label={placeName(state, key, look)} />
              ))}
            </div>
          )}
          {damaged.length > listed && <p className="muted">Und {damaged.length - listed} weitere Schäden.</p>}
          <div className="list">
            {raids.slice(0, shown).map(({ raid }) => (
              <button type="button" key={raid.nest} className="raid" onClick={() => onShow(raid)}>
                <RaidLine state={state} raid={raid} now={now} />
              </button>
            ))}
          </div>
          {raids.length > shown && <p className="muted">Und {raids.length - shown} weitere.</p>}
          {log.length > 0 && (
            <button type="button" className="wide" onClick={onReplay}>
              Rückblick abspielen ({log.length})
            </button>
          )}
          <button type="button" className="wide" disabled={towerCount(state) >= limit || !(state.stations.length || Object.keys(state.roads).length)} onClick={onTower}>
            {limit === 0 ? TOWER_NOTES.core(state) : `${towerName(state)} setzen (${towerCount(state)}/${limit}) · ${costText(towerCost(state))}`}
          </button>
        </>
      )}
    </Sheet>
  );
}

/** Wie der Turm auf Kachel i die Überfälle ändert. */
function effect(state, i) {
  const raids = raidPlan(state);
  if (!raids.length) return null;
  const before = raids.map((raid) => raidOutlook(state, raid));
  const after = outlookWith(state, i);
  const best = after.map((a, n) => ({ gain: a.power - before[n].power, n })).reduce((a, b) => (b.gain > a.gain ? b : a));
  if (best.gain <= 0) return 'Trifft hier keinen Überfall';
  const { n } = best;
  return `Abwehr ${before[n].power} → ${after[n].power} gegen Stärke ${after[n].strength}: ${after[n].holds ? 'hält' : 'reicht noch nicht'}`;
}

/** Zeile unter der Karte beim Turmsetzen. spot: Weltkachel { i }. */
export function TowerBar({ state, setState, i, onClose }) {
  const world = worldFor(state.seed);
  const blocker = towerBlocker(state, i);
  const onSpot = ['dark', 'far', 'taken', 'water'].includes(blocker);
  const seconds = marchSeconds(state, i % world.w, Math.floor(i / world.w)) + teamMs(state, towerSeconds(state)) / 1000;
  const line = [effect(state, i), costText(towerCost(state)), formatDuration(Math.round(seconds))].filter(Boolean).join(' · ');
  return (
    <div className="map__edit">
      <p className="map__hint" role="status">
        {onSpot ? TOWER_NOTES[blocker](state) : blocker ? `${line} · ${TOWER_NOTES[blocker](state)}` : line}
      </p>
      <div className="map__row">
        <button
          type="button"
          className="main-action"
          disabled={blocker !== null}
          onClick={() => {
            setState((s) => startTower(s, i, Date.now()));
            onClose();
          }}
        >
          Hier bauen
        </button>
        <button type="button" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </div>
  );
}

/** Knopf zum Ausbau auf die nächste Stufe, mit dem Grund, wenn es nicht geht. */
function TowerUpgrade({ state, tower, act }) {
  const blocker = towerUpgradeBlocker(state, tower);
  if (blocker === 'working') return null;
  if (blocker === 'max') return <p className="muted">Höchststufe erreicht.</p>;
  if (blocker === 'core') return <p className="muted">Höher geht es mit dem nächsten Kern (Türme bis zur halben Kernstufe).</p>;
  const cost = towerCost(state, tower.lvl);
  return (
    <>
      {blocker === 'busy' && <p className="muted">Alle Bautrupps sind beschäftigt.</p>}
      {blocker === 'cost' && <p className="muted">Es fehlen {costText(lacking(state.res, cost))}.</p>}
      <button type="button" className="wide" disabled={blocker !== null} onClick={() => act((s) => upgradeTower(s, tower.id, Date.now()))}>
        Stufe {tower.lvl + 1} (Stärke {hitText(gunOf(state).kind, tower.lvl + 1)}) · {costText(cost)} ·{' '}
        <span className="nowrap">{formatDuration(Math.round(teamMs(state, towerSeconds(state, tower.lvl)) / 1000))}</span>
      </button>
    </>
  );
}

/** Versorgung des Turms und der Ort, von dem sie kommt. */
function TowerSupply({ state, tower, now }) {
  const look = useLook();
  const info = towerSupplyInfo(state, tower);
  return <SupplyBox info={info} now={now} source={info.status === 'none' ? null : targetName(state, info.from, look)} />;
}

/** Sheet zu einem Straßenturm. id: { tower } oder { work } (noch im Bau), sonst null. */
export function TowerSheet({ id, state, setState, now, onClose }) {
  const [leaving, setLeaving] = useState(null);
  const tower = id && state.roadTowers.find((t) => t.id === id.tower);
  const work = id && (tower ? towerWork(state, tower.id) : state.works.find((w) => w.id === id.work));
  const act = (change) => {
    setState(change);
    onClose();
  };
  return (
    <Sheet open={Boolean(tower ?? work)} onClose={onClose} title={towerName(state)}>
      {work && (
        <div className="queue-row">
          <span>
            {tower ? 'Ausbau' : 'Im Bau'}: noch <strong>{formatCountdown(Math.max(0, work.buildEnd - now) / 1000)}</strong>
          </span>
          <button type="button" onClick={() => act((s) => cancelWork(s, work.id, Date.now()))}>
            Abbrechen (+{costText(work.paid)})
          </button>
        </div>
      )}
      {tower && (
        <>
          <p className="fact">
            <span>Stufe</span> <strong>{tower.lvl}</strong>
          </p>
          <TowerSupply state={state} tower={tower} now={now} />
          <p className="muted">
            {gunText(state, tower.lvl)} Ohne Verbindung zur Basis hat er nur {SUPPLY_MIN} % Kraft.
          </p>
          <Condition id={`tower:${tower.id}`} state={state} setState={setState} now={now} />
          <TowerUpgrade state={state} tower={tower} act={act} />
          <button
            type="button"
            className="wide"
            onClick={() => (leaving === tower.id ? act((s) => removeTower(s, tower.id, Date.now())) : setLeaving(tower.id))}
          >
            {leaving === tower.id ? `Wirklich abreißen (+${costText(towerRefund(state, tower))})` : 'Turm abreißen'}
          </button>
        </>
      )}
    </Sheet>
  );
}

/** Zeile zum Abspielen: der wievielte, wann, was und wie es ausging. */
export function replayText(state, entry, index, count, now) {
  const ago = formatDuration(Math.max(60, Math.round((now - entry.at) / 60000) * 60));
  const result = entry.holds ? 'abgewehrt' : 'kam durch';
  return `${WAVES[entry.wave].name}, Überfall ${index + 1} von ${count}, vor ${ago} · Stärke ${entry.strength}, Abwehr ${entry.power}: ${result}`;
}

/** Text der Warnung vor einem Überfall. */
export function warningText(state, { raid, arrive }, now) {
  const { holds, wave } = raidOutlook(state, raid);
  return `${WAVES[wave].name} auf dem Weg zu ${{ road: 'deiner Straße', station: 'deiner Station', outpost: 'deinem Außenposten', base: 'deiner Hauptbasis' }[raid.target.kind]}, da in ${formatCountdown((arrive - now) / 1000)}. Deine Abwehr ${holds ? 'hält' : 'reicht nicht'}.`;
}

/** Ist die Wache beim Gegenschlag, wann kommt sie zurück? Sonst, wie man sie losschickt. */
export function SortieNote({ state, building, now }) {
  if (!rulesOf(state).sortie) return null;
  const sortie = sortieOf(state, building.id, now);
  if (!sortie) return <p className="muted">Gegenschlag: Tippe ein Nest an, das dich überfällt.</p>;
  return (
    <p>
      Beim Gegenschlag, zurück in <strong>{formatCountdown((sortie.start + 2 * SORTIE_MS - now) / 1000)}</strong>
    </p>
  );
}

/** Was die Wachstube tut: am Posten bleiben oder die Straße ablaufen. */
export function GuardDuty({ state, building, now, onDuty }) {
  const wanted = building.duty ?? 'post';
  const current = dutyOf(building, now);
  const names = { post: 'Posten', road: 'Straße' };
  return (
    <>
      <SortieNote state={state} building={building} now={now} />
      <p className="muted">
        {guardText(state, building.lvl)} {current === 'road' ? 'Gerade laufen sie die Straße ab.' : 'Gerade schützen sie den Außenposten.'}
        {current !== wanted && ` Wechsel zu "${names[wanted]}" in ${formatCountdown((building.dutyAt - now) / 1000)}.`}
      </p>
      <div className="button-grid" role="group" aria-label={`Wachen einsetzen, wirkt nach ${DUTY_MS / 60000} Minuten`}>
        {Object.entries(names).map(([duty, name]) => (
          <button type="button" key={duty} aria-pressed={wanted === duty} onClick={() => wanted !== duty && onDuty()}>
            {name}
          </button>
        ))}
      </div>
    </>
  );
}

/** Text der Meldung nach Überfällen. */
export function raidNewsText({ won, lost, loot, off = 0 }) {
  if (off) return [`Nach deinem Gegenschlag ${off === 1 ? 'fiel 1 Überfall' : `fielen ${off} Überfälle`} aus.`, won + lost > 0 && raidNewsText({ won, lost, loot })].filter(Boolean).join(' ');
  const gain = loot ? ` Beute: ${costText(loot)}.` : '';
  const count = (n) => `${n} ${n === 1 ? 'Überfall' : 'Überfälle'}`;
  if (!lost) return `${count(won)} abgewehrt.${gain}`;
  if (!won) return `${count(lost)} ${lost === 1 ? 'kam' : 'kamen'} durch.`;
  return `${count(won)} abgewehrt, ${lost} ${lost === 1 ? 'kam' : 'kamen'} durch.${gain}`;
}
