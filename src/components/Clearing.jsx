import { useState } from 'react';
import { PERCH_RANGE } from '../game/balance.js';
import { perches } from '../game/build.js';
import { cancelClear, clearingAt, clearPlan, hideLimit, hideState, remaining, startClear, toggleHidden } from '../game/clearing.js';
import { rulesOf } from '../game/factions.js';
import { HOME, placeById } from '../game/places.js';
import { costText, formatCountdown, formatDuration } from './format.js';

const ACTION = { rock: 'Fels räumen', water: 'Wasser zuschütten' };
const BACK = { rock: 'Fels zurückholen', water: 'Wasser zurückholen' };
const AURORA = { rock: 'Lichtschnitt', water: 'Lichtschnitt' };

const NOTES = {
  slice: 'Lichtschnitt: Ein Feld von 2 × 2 Kacheln verschwindet auf einmal.',
  harvest: 'Drohnen räumen ohne Bautrupp bis zu 4 Kacheln nacheinander und bringen beim ersten Mal Ertrag.',
  hide: 'Was ganz auf geräumtem Grund steht, kannst du verstecken.',
  perch: `Türme stehen auch auf Fels und schießen dort ${PERCH_RANGE} Kachel weiter.`,
};

const REASONS = {
  reserve: 'Hier bleibt es: Bohrer und Pumpen brauchen den Rest.',
  running: 'Deine Drohnen sind schon unterwegs.',
  busy: 'Alle Bautrupps sind beschäftigt.',
};

/** Knopf zum Räumen oder Zurückverwandeln unter dem Baumenü, oder der laufende Auftrag. */
export function Clearing({ state, setState, tile, now, onDone }) {
  const place = tile.place ?? HOME;
  const base = placeById(state, place);
  const i = tile.y * base.w + tile.x;
  const job = clearingAt(state, place, i);
  if (job) {
    const left = formatCountdown(Math.max(0, job.buildEnd - now) / 1000);
    const count = job.tiles.length > 1 ? ` (${job.tiles.length} Kacheln, nächste in ${left})` : `, noch ${left}`;
    return (
      <div className="clearing">
        <p>
          {job.restore ? 'Wird zurückverwandelt' : 'Wird geräumt'}
          {count}
        </p>
        <button type="button" className="wide" onClick={() => (setState((s) => cancelClear(s, job.id, Date.now())), onDone())}>
          Räumen abbrechen
        </button>
      </div>
    );
  }
  const plan = clearPlan(state, tile.x, tile.y, place);
  if (!plan) return null;
  const { kind } = rulesOf(state).terrain;
  const count = plan.tiles.length > 1 ? ` (${plan.tiles.length})` : '';
  const action = plan.restore ? BACK[plan.type] : `${kind === 'slice' ? AURORA[plan.type] : ACTION[plan.type]}${count}`;
  const lacking = plan.blocker === 'cost' ? `Es fehlt: ${costText(plan.cost)}.` : REASONS[plan.blocker];
  const rest = !plan.restore && place === HOME ? remaining(base, plan.tiles) : null;
  return (
    <div className="clearing">
      <button
        type="button"
        className="wide"
        disabled={plan.blocker !== null}
        onClick={() => (setState((s) => startClear(s, tile.x, tile.y, Date.now(), place)), onDone())}
      >
        {action} · {costText(plan.cost)} · <span className="nowrap">{formatDuration(Math.round(plan.seconds))}</span>
      </button>
      <p className="muted">
        {lacking ?? (plan.restore ? null : NOTES[kind])}
        {rest && !lacking && ` Danach noch ${rest.rock} Kacheln für Bohrer.`}
      </p>
    </div>
  );
}

/** Vantas Versteck im Sheet eines Gebäudes. */
export function Hideout({ state, setState, building }) {
  const hidden = hideState(state, building);
  if (!hidden) return null;
  return (
    <div className="clearing">
      <button type="button" className="wide" aria-pressed={hidden === 'on'} disabled={hidden === 'full'} onClick={() => setState((s) => toggleHidden(s, building.id))}>
        {hidden === 'on' ? 'Versteckt: aufheben' : 'Verstecken'}
      </button>
      <p className="muted">
        {hidden === 'full' ? `Höchstens ${hideLimit(state)} Kacheln je Ort.` : 'Ein Durchbruch trifft es erst, wenn sonst nichts in der Nähe steht.'}
      </p>
    </div>
  );
}

/** Kaels Felsstellung im Sheet eines Turms. */
export function Perch({ state, place, building }) {
  const tile = place.tiles[building.y * place.w + building.x];
  if (!perches(state) || (building.type !== 'plasma' && building.type !== 'turret') || tile.t !== 'rock') return null;
  return <p className="muted">Felsstellung: schießt {PERCH_RANGE} Kachel weiter.</p>;
}
