import { HEAL_SUPPLY } from '../game/balance.js';
import { BUILDINGS } from '../game/buildings.js';
import { conditionOf, outputOf, stageAt, STAGES } from '../game/condition.js';
import { healedAt, repairBlocker, repairGroup, repairTime, repairWork, sendRepair, structureAt } from '../game/repairs.js';
import { activeCuts, isLinked } from '../game/roads.js';
import { formatCountdown, formatDuration } from './format.js';

const percent = (share) => `${Math.round(share * 100)}\u00a0%`;

/** Warum es nicht von selbst heilt. */
function healProblem(state, key) {
  const it = structureAt(state, key);
  if (it.kind === 'tower' || (it.kind === 'post' && isLinked(state, it.place))) return `Heilt erst ab ${HEAL_SUPPLY} % Versorgung.`;
  return 'Heilt nicht ohne Verbindung zur Basis.';
}

/** Was mit dem Schaden gerade passiert. */
function outlook(state, key, now) {
  const work = repairWork(state, key);
  if (work) return `Ein Trupp ist unterwegs, fertig in ${formatCountdown(Math.max(0, work.buildEnd - now) / 1000)}.`;
  const cut = activeCuts(state).find((c) => c.key === key);
  const healed = healedAt(state, key, 100);
  return [
    cut && `Unterbrochen, noch ${formatCountdown(Math.max(0, cut.until - now) / 1000)}.`,
    healed === null ? healProblem(state, key) : `Von selbst heil in ${formatDuration(Math.max(60, Math.ceil((healed - now) / 60000) * 60))}.`,
    repairBlocker(state, key) === 'busy' && 'Alle Bautrupps sind beschäftigt.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Zustand einer beschädigten Stelle mit "Trupp schicken". Heil zeigt es nichts. label: was es ist, in der Liste. */
export function Condition({ state, setState, id, now, label }) {
  if (!id || !structureAt(state, id) || !repairGroup(state, id).length) return null;
  const condition = conditionOf(state, id);
  const stage = stageAt(state, id);
  const blocker = repairBlocker(state, id);
  // Lager, Wohnplätze und Kühlung bleiben in der Basis auch beschädigt voll erhalten.
  const { kind, building } = structureAt(state, id);
  const { out, group } = BUILDINGS[building?.type] ?? {};
  const output = kind === 'base' && !out && group !== 'defense' ? 1 : outputOf(state, id);
  const title = condition === 100 ? 'Heil, anderes hier ist beschädigt' : stage ? STAGES[stage] : 'Kratzer';
  return (
    <div className={`condition condition--${stage}`} data-testid="condition">
      <div className="queue-row">
        <span>
          {label && `${label}: `}
          <strong>{title}</strong>
          {output < 1 && `, leistet ${percent(output)}`}
        </span>
        <button type="button" disabled={blocker !== null} onClick={() => setState((s) => sendRepair(s, id, Date.now()))}>
          Trupp schicken
          {blocker !== 'pending' && ` (${formatCountdown(repairTime(state, id))})`}
        </button>
      </div>
      <meter min="0" max="100" value={condition} aria-label={`Zustand ${Math.round(condition)} %`} />
      <small className="muted">{outlook(state, id, now)}</small>
    </div>
  );
}
