import { scarsAt } from '../render/effects/raids.js';
import { useState } from 'react';
import { DUTY_MS, RAID_MS, RAID_WARN_MS, SUPPLY_MIN } from '../game/balance.js';
import { coreLevel } from '../game/build.js';
import { towerDamage, towerRange } from '../game/outposts.js';
import { cutPoint, dutyOf, nestKnown, outlookWith, raidCore, raidOutlook, raidPlan, raidsActive, repairBlocker, repairMarch, repairWork, sendRepair, switchDuty, walkMs } from '../game/raiders.js';
import { teamMs } from '../game/people.js';
import { lacking } from '../game/resources.js';
import { activeCuts } from '../game/roads.js';
import { worldFor } from '../game/sight.js';
import { cancelWork, lodeOf, marchSeconds, STATION_KINDS } from '../game/stations.js';
import { removeTower, startTower, towerBlocker, towerCore, towerCost, towerCount, towerLimit, towerName, towerRefund, towerSeconds, towerSupply, towerUpgradeBlocker, towerWork, upgradeTower } from '../game/towers.js';
import { costText, formatCountdown, formatDuration } from './format.js';
import { Sheet } from './Sheet.jsx';

/** Was ein Überfall oder eine Unterbrechung trifft. */
function targetName(state, target) {
  if (target.kind === 'road') return 'Straße';
  if (target.kind === 'outpost') return 'Außenposten';
  return STATION_KINDS[lodeOf(state, state.stations.find((s) => s.id === target.id)).kind].name;
}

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
  const { strength, power, holds } = raidOutlook(state, raid);
  return (
    <>
      <span className="fact">
        <span>
          {targetName(state, raid.target)}: Abwehr {power} von {strength}
        </span>{' '}
        <strong className={holds ? 'good' : 'bad'}>{holds ? 'hält' : 'reicht nicht'}</strong>
      </span>
      <small className="muted">{arrival(state, raid, now)}</small>
    </>
  );
}

const REPAIR_NOTES = {
  pending: 'Ein Trupp ist unterwegs.',
  late: 'Ein Trupp käme nicht früher an.',
  busy: 'Alle Bautrupps sind beschäftigt.',
};

/** Eine Unterbrechung mit Restzeit und "Trupp schicken". */
export function CutRow({ state, setState, cut, now }) {
  const blocker = repairBlocker(state, cut, now);
  const work = repairWork(state, cut);
  const left = (work ? work.buildEnd : cut.until) - now;
  return (
    <div className="queue-row">
      <span>
        {targetName(state, cut)} unterbrochen, repariert in <strong>{formatCountdown(Math.max(0, left) / 1000)}</strong>
        {REPAIR_NOTES[blocker] && <small className="muted"> {REPAIR_NOTES[blocker]}</small>}
      </span>
      <button type="button" disabled={blocker !== null} onClick={() => setState((s) => sendRepair(s, cut.key, Date.now()))}>
        Trupp schicken
        {blocker === null && ` (${formatCountdown(repairMarch(state, cut))})`}
      </button>
    </div>
  );
}

const openCuts = (state) => activeCuts(state).filter((cut) => cutPoint(state, cut) !== null);

/** Braucht die Abwehr Aufmerksamkeit? */
export const raidAlert = (state) =>
  openCuts(state).length > 0 || (raidsActive(state) && raidPlan(state).some((raid) => !raidOutlook(state, raid).holds));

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

const SHOWN = 4; // mehr passt auf kleinen Handys nicht ohne Scrollen

/** Übersicht der drohenden Überfälle. onTower: Turm setzen, onShow(raid): Weg zeigen. */
export function RaidSheet({ open, onClose, state, setState, now, onTower, onShow, onReplay }) {
  const active = raidsActive(state);
  const raids = open ? raidPlan(state).map((raid) => ({ raid, outlook: raidOutlook(state, raid) })) : [];
  raids.sort((a, b) => a.outlook.holds - b.outlook.holds || b.outlook.strength - b.outlook.power - a.outlook.strength + a.outlook.power);
  const cuts = open ? openCuts(state) : [];
  const limit = towerLimit(state);
  let intro = `Streuner kommen alle ${RAID_MS / 3600000} Stunden. Tippe auf einen Überfall, um den Weg zu sehen.`;
  if (coreLevel(state.base) < raidCore(state)) intro = `Ab Kern ${raidCore(state)} überfallen Streuner aus den Nestern deine Straßen und Stationen.`;
  else if (!active) intro = `Ruhe, Überfälle beginnen in ${formatDuration(Math.max(60, Math.ceil((state.raidPeace - now) / 60000) * 60))}.`;
  else if (!raids.length) intro = 'Draußen steht nichts, was Streuner angreifen könnten.';
  return (
    <Sheet open={open} onClose={onClose} title="Überfälle und Abwehr">
      {open && (
        <>
          <p className="muted">{intro}</p>
          {cuts.length > 0 && (
            <div className="list">
              {cuts.slice(0, 2).map((cut) => (
                <CutRow key={cut.key} state={state} setState={setState} cut={cut} now={now} />
              ))}
            </div>
          )}
          {cuts.length > 2 && <p className="muted">Und {cuts.length - 2} weitere Unterbrechungen.</p>}
          <div className="list">
            {raids.slice(0, SHOWN).map(({ raid }) => (
              <button type="button" key={raid.nest} className="raid" onClick={() => onShow(raid)}>
                <RaidLine state={state} raid={raid} now={now} />
              </button>
            ))}
          </div>
          {raids.length > SHOWN && <p className="muted">Und {raids.length - SHOWN} weitere.</p>}
          <p className="fact">
            <span>Straßentürme</span>{' '}
            <span>
              {towerCount(state)} von {limit}
            </span>
          </p>
          {state.raidLog.length > 0 && (
            <button type="button" className="wide" onClick={onReplay}>
              Rückblick: {state.raidLog.length === 1 ? 'letzten Überfall' : `letzte ${state.raidLog.length} Überfälle`} abspielen
            </button>
          )}
          <button type="button" className="wide" disabled={towerCount(state) >= limit || !(state.stations.length || Object.keys(state.roads).length)} onClick={onTower}>
            {limit === 0 ? TOWER_NOTES.core(state) : `${towerName(state)} setzen · ${costText(towerCost(state))}`}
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
        Stufe {tower.lvl + 1} (Stärke {towerDamage(state, tower.lvl + 1, 1)}) · {costText(cost)} ·{' '}
        <span className="nowrap">{formatDuration(Math.round(teamMs(state, towerSeconds(state, tower.lvl)) / 1000))}</span>
      </button>
    </>
  );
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
          <p className="fact">
            <span>Versorgung</span> <strong>{Math.round(towerSupply(state, tower))} %</strong>
          </p>
          <p className="muted">
            Schießt {towerRange(state)} Kacheln weit, je Kachel Weg mit Stärke {towerDamage(state, tower.lvl, 1)}. Ohne Verbindung zur Basis schießt er nur mit{' '}
            {SUPPLY_MIN} %.
          </p>
          {scarsAt(state, now).has(tower.id) && <p className="muted">Kampfspuren vom letzten Überfall. Er schießt trotzdem mit voller Stärke.</p>}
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
  return `Überfall ${index + 1} von ${count}, vor ${ago} · Stärke ${entry.strength}, Abwehr ${entry.power}: ${result}`;
}

/** Text der Warnung vor einem Überfall. */
export function warningText(state, { raid, arrive }, now) {
  const { holds } = raidOutlook(state, raid);
  return `Überfall auf ${{ road: 'deine Straße', station: 'deine Station', outpost: 'deinen Außenposten' }[raid.target.kind]} in ${formatCountdown((arrive - now) / 1000)}. Deine Abwehr ${holds ? 'hält' : 'reicht nicht'}.`;
}

/** Was die Wachstube tut: am Posten bleiben oder die Straße ablaufen. */
export function GuardDuty({ building, now, onDuty }) {
  const wanted = building.duty ?? 'post';
  const current = dutyOf(building, now);
  const names = { post: 'Posten', road: 'Straße' };
  return (
    <>
      <p className="muted">
        {current === 'road' ? 'Die Wachen laufen die Straße ab und schützen sie.' : 'Die Wachen schützen den Außenposten.'}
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
export function raidNewsText({ won, lost }) {
  const count = (n) => `${n} ${n === 1 ? 'Überfall' : 'Überfälle'}`;
  if (!lost) return `${count(won)} abgewehrt.`;
  if (!won) return `${count(lost)} ${lost === 1 ? 'kam' : 'kamen'} durch.`;
  return `${count(won)} abgewehrt, ${lost} ${lost === 1 ? 'kam' : 'kamen'} durch.`;
}
