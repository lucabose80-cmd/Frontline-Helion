import { NIGHT_MS, OFFLINE_CAP_MS, PENDING } from '../game/balance.js';
import { isFull } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { formatTravel, signed } from './format.js';
import { useLook } from './look.js';
import { PixelIcon } from './PixelIcon.jsx';
import { Sheet } from './Sheet.jsx';
import { fullText, shortageText } from './status.js';

/** Ganze Zahlen genügen hier. */
const whole = (value) => signed(Math.round(value));

/** Kurzfassung für den Hinweis auf der Karte: was dazukam. */
export function awayText({ ms, gains }) {
  const plus = RESOURCES.filter(({ id }) => Math.round(gains[id] ?? 0) > 0).map(({ id, name }) => `${whole(gains[id])} ${name}`);
  return `${formatTravel(ms / 1000)} weg: ${plus.length ? plus.join(', ') : 'Es kam nichts dazu'}.`;
}

/** Warum es nicht mehr wurde, sonst null. */
function reason(state, id, gain, look) {
  if (isFull(state, id)) return fullText(state, id);
  const shortage = shortageText(state, id, look);
  if (shortage) return shortage;
  if (Math.round(gain) < 0) return 'Es wurde mehr verbraucht, als hereinkam.';
  if (Math.round(gain) === 0) return 'Es wurde so viel verbraucht, wie hereinkam.';
  return PENDING.includes(id) ? 'Neues liegt im Ausgang, bis du einsammelst.' : null;
}

/** Was während der Abwesenheit geschah, je Ressource mit Grund. */
export function AwaySheet({ open, onClose, state }) {
  const look = useLook();
  const { away } = state;
  return (
    <Sheet open={open} onClose={onClose} title="Während du weg warst">
      {open && away && (
        <>
          <p>
            Du warst {formatTravel(away.ms / 1000)} weg.
            {away.ms > OFFLINE_CAP_MS && ` Die Basis arbeitet höchstens ${OFFLINE_CAP_MS / 3600000} Stunden weiter, mit Helium ${(OFFLINE_CAP_MS + NIGHT_MS) / 3600000}.`}
          </p>
          <ul className="store">
            {RESOURCES.filter(({ id }) => id in away.gains && (away.gains[id] || (id !== 'titan' && id !== 'helium'))).map(({ id, name }) => {
              const why = reason(state, id, away.gains[id], look);
              return (
                <li key={id} className={`store__row resource--${id}`} data-testid={`away-${id}`}>
                  <PixelIcon id={id} />
                  <span>{name}</span>
                  <span className="store__amount">{whole(away.gains[id])}</span>
                  {why && <small className="store__why">{why}</small>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
