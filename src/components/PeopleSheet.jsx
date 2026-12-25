import { crewSlots } from '../game/crews.js';
import { arrivalIn, arrivalMinutes, foodUse, housing, sizeFactor, teamSize, waterUse } from '../game/people.js';
import { ARRIVAL_MIN_BASE, HUNGRY_TIME } from '../game/balance.js';
import { buildingName } from '../game/buildings.js';
import { formatCountdown } from './format.js';
import { useLook } from './look.js';
import { Sheet } from './Sheet.jsx';

const decimal = (value) => String(Math.round(value * 10) / 10).replace('.', ',');

/** Was die Truppgröße mit der Bauzeit macht, in Worten. */
export function teamEffect(factor) {
  const share = Math.round((1 - factor) * 100);
  if (share === 0) return 'normale Bauzeit';
  return share > 0 ? `Bauen dauert ${share}\u00a0% kürzer` : `Bauen dauert ${-share}\u00a0% länger`;
}

/** Was gerade fehlt, wenn die Leute hungern. */
const shortage = (state) => (state.res.water < state.res.food ? 'Wasser' : 'Nahrung');

export const HUNGRY_NOTE = 'Deine Leute hungern: Bauen dauert länger.';

/** Die Leute der Basis: Wohnplätze, Zuzug, Verbrauch und was sie für die Bauzeit bringen. */
export function PeopleSheet({ open, onClose, state, now }) {
  const look = useLook();
  if (!open) return <Sheet open={false} onClose={onClose} title="Leute" />;
  const { staff, hungry } = state.people;
  const rooms = housing(state.base);
  const slots = crewSlots(state);
  const size = teamSize(state);
  const wait = arrivalIn(state);
  const pace = arrivalMinutes(state);
  let next = `Alle Plätze belegt: ${buildingName('habitat', look)} bauen oder ausbauen.`;
  if (hungry) next = `${shortage(state)} fehlt: Niemand zieht zu.`;
  else if (wait !== null) next = `Der Nächste zieht in ${formatCountdown((wait - (now - state.simTime)) / 1000)} ein.`;
  return (
    <Sheet open onClose={onClose} title="Leute">
      <p className="fact">
        <span>Leute / Wohnplätze</span>{' '}
        <strong data-testid="people">
          {staff} / {rooms}
        </strong>
      </p>
      <p className="muted">{next}</p>
      <p className="fact">
        <span>Bei freiem Platz zieht jemand ein</span>{' '}
        <span data-testid="pace">
          alle {decimal(pace)} min{pace < ARRIVAL_MIN_BASE ? ` (sonst ${ARRIVAL_MIN_BASE})` : ''}
        </span>
      </p>
      <p className="fact">
        <span>Essen je Stunde</span> <span>{decimal(foodUse(state))} Nahrung</span>
      </p>
      <p className="fact">
        <span>Trinken je Stunde</span> <span>{decimal(waterUse(state))} Wasser</span>
      </p>
      <h2>Bauen</h2>
      <p>
        {size} Leute{slots > 1 ? ` je Trupp (${slots} Trupps)` : ' im Trupp'}: {teamEffect(sizeFactor(size))}.
      </p>
      {hungry && (
        <p>
          Hunger oder Durst: Neue Bauten dauern {decimal(HUNGRY_TIME)}-mal so lang. Baue {buildingName('hydro', look)} und {buildingName('recycler', look)}.
        </p>
      )}
      <p className="muted">Alles, auch draußen, bauen die Leute aus deiner Basis. Mehr Leute bauen schneller, brauchen aber mehr.</p>
    </Sheet>
  );
}
