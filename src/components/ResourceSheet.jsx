import { LIMITED } from '../game/balance.js';
import { countOf } from '../game/build.js';
import { BUILDINGS, buildingName } from '../game/buildings.js';
import { capacity, isBoosting, isFull, resourceFlow, stored } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { formatAmount, formatTravel } from './format.js';
import { Sheet } from './Sheet.jsx';

const LATER = {
  credits: 'Credits verdienst du später mit der Landeplattform.',
  data: 'Daten findest du später in Ruinen.',
};

/** Mit Vorzeichen und höchstens einer Nachkommastelle: +45, −7,5, 0. */
function signed(value) {
  const amount = Math.round(Math.abs(value) * 10) / 10;
  if (!amount) return '0';
  const text = amount < 1000 ? String(amount).replace('.', ',') : formatAmount(amount);
  return `${value < 0 ? '−' : '+'}${text}`;
}

function Rows({ list, base, accent }) {
  return list.map(({ type, perHour }) => (
    <p key={type} className="flow">
      <BuildingIcon type={type} accent={accent} />
      <span>
        {type === 'core' ? '' : `${base.buildings.filter((b) => b.type === type && b.lvl > 0).length} × `}
        {buildingName(type)}
      </span>
      <span>{signed(perHour)}</span>
    </p>
  ));
}

/** Was vom Lagerstand zu erwarten ist, wenn alles so weiterläuft. */
function outlook(state, id, net) {
  if (isFull(state, id)) return 'Lager voll: Mehr passt gerade nicht hinein.';
  if (net > 0.05) return `Lager voll in ${formatTravel(((capacity(state.base) - stored(state, id)) / net) * 3600)}.`;
  if (net < -0.05) return `Reicht noch ${formatTravel((stored(state, id) / -net) * 3600)}.`;
  return null;
}

/** Sheet zu einer Ressource: Zugänge, Verbrauch und Summe je Stunde. */
export function ResourceSheet({ id, open, onClose, state, accent }) {
  const { name } = RESOURCES.find((r) => r.id === id);
  const { base } = state;
  const { income, spending, net } = resourceFlow(state, id);
  const limited = LIMITED.includes(id);
  const maker = Object.keys(BUILDINGS).find((type) => BUILDINGS[type].out === id);
  const waiting = Math.floor(state.pending[id] ?? 0);
  const note = limited && outlook(state, id, net);
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      {open && (
        <>
          <p>
            Im Lager: <strong>{formatAmount(state.res[id])}</strong>
            {limited && ` von ${formatAmount(capacity(base))}`}
            {waiting >= 1 && `, dazu ${formatAmount(waiting)} zum Einsammeln`}
          </p>
          {LATER[id] && <p className="muted">{LATER[id]}</p>}
          {limited && isBoosting(state) && <p>Zündung läuft: Die Produktion zählt gerade dreifach.</p>}
          {limited && (
            <>
              <h2>Kommt rein je Stunde</h2>
              <Rows list={income} base={base} accent={accent} />
              {maker && countOf(base, maker) === 0 && <p className="muted">Mehr davon liefert: {buildingName(maker)}</p>}
              {spending.length > 0 && (
                <>
                  <h2>Wird verbraucht je Stunde</h2>
                  <Rows list={spending} base={base} accent={accent} />
                </>
              )}
              <p className="flow flow--net" data-testid="flow-net">
                <span />
                <span>Unterm Strich</span>
                <span>{signed(net)}</span>
              </p>
              {note && <p className="muted">{note}</p>}
              {income.length === 0 && <p className="muted">Im Moment kommt nichts rein.</p>}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
