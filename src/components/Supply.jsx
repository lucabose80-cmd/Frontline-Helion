import { SUPPLY_DOWN, SUPPLY_MIN } from '../game/balance.js';
import { RESOURCES } from '../game/resources.js';
import { isTrouble, supplyOverview } from '../game/supplyInfo.js';
import { targetName } from '../game/stations.js';
import { towerName } from '../game/towers.js';
import { formatTravel } from './format.js';
import { useLook } from './look.js';
import { PixelIcon } from './PixelIcon.jsx';
import { Sheet } from './Sheet.jsx';

const nameOf = (id) => RESOURCES.find((r) => r.id === id).name;
const amount = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
/** Restzeit in ganzen Minuten, mindestens eine. */
const until = (at, now) => formatTravel(Math.max(60, Math.ceil((at - now) / 60000) * 60));

const COLOR = { ok: 'ok', rest: 'ok', filling: 'filling', road: 'filling', short: 'trouble', cut: 'trouble', none: 'trouble' };

const missing = ({ needs }) => needs.filter((n) => n.gets < n.perHour * 0.999).map((n) => nameOf(n.id));

/** Kurz, in einer Zeile. */
export function supplyLine(info, now) {
  const { status, backAt, fullAt } = info;
  if (status === 'cut') return backAt ? `Unterbrochen, noch ${until(backAt, now)}` : 'Unterbrochen';
  if (status === 'road') return `Straße fertig in ${until(backAt, now)}`;
  if (status === 'none') return 'Keine Verbindung zur Basis';
  if (status === 'short') return `Es fehlt: ${missing(info).join(', ')}`;
  if (status === 'filling') return `Voll in ${until(fullAt, now)}`;
  if (status === 'rest') return 'Ruht, Lager voll';
  return info.percent === null ? 'Läuft' : 'Voll versorgt';
}

/** Wann es wieder voll ist und was dafür zu tun ist. */
function outlook(info, now) {
  const { status, percent, backAt, fullAt } = info;
  const sinks = percent !== null && percent > SUPPLY_MIN ? ` Bis dahin sinkt sie um ${SUPPLY_DOWN} % je Stunde.` : '';
  const full = fullAt ? ` Voll versorgt in etwa ${until(fullAt, now)}.` : '';
  switch (status) {
    case 'cut':
      return backAt ? `Der Weg ist unterbrochen, frei in ${until(backAt, now)}.${full} Mit einem Bautrupp geht es schneller.` : 'Der Weg ist unterbrochen.';
    case 'road':
      return `Die Straße ist fertig in ${until(backAt, now)}.${full}`;
    case 'none':
      return `Es kommt nichts an, solange keine Straße zur Basis führt.${sinks}`;
    case 'short':
      return `Im Lager der Basis fehlt ${missing(info).join(' und ')}. Erst wenn wieder genug da ist, wird voll versorgt.${sinks}`;
    case 'filling':
      return full.trim() || 'Es kommt alles an.';
    case 'rest':
      return 'Das Lager zu Hause ist voll, deshalb ruht sie und braucht gerade nichts.';
    default:
      return null;
  }
}

/** Kasten: Stand, je Rohstoff Bedarf und was ankommt, und wann es wieder voll ist. source: woher es kommt. */
export function SupplyBox({ info, now, source }) {
  const { status, percent, needs } = info;
  const text = outlook(info, now);
  return (
    <div className={`supply supply--${COLOR[status]}`} data-testid="supply">
      <p className="fact">
        <span>Versorgung</span> <strong>{percent === null ? supplyLine(info, now) : `${Math.round(percent)} %`}</strong>
      </p>
      {percent !== null && <meter min="0" max="100" value={percent} aria-label={`Versorgung ${Math.round(percent)} %`} />}
      {source && (
        <p className="fact">
          <span>Kommt über</span> <span>{source}</span>
        </p>
      )}
      {percent !== null && !source && needs.length === 0 && (
        <p className="fact">
          <span>Braucht</span> <span>nur eine freie Straße</span>
        </p>
      )}
      {status !== 'rest' &&
        needs.map(({ id, perHour, gets, road }) => (
          <p className="fact" key={id}>
            <span className="supply__need">
              <PixelIcon id={id} /> {nameOf(id)}{road && ' für alle Straßen'}
            </span>
            <span className={gets < perHour * 0.999 ? 'supply__short' : 'supply__ok'}>
              {gets < perHour * 0.999 ? `${amount(gets)} von ${amount(perHour)} je Stunde` : `${amount(perHour)} je Stunde, kommt an`}
            </span>
          </p>
        ))}
      {text && <small className="muted">{text}</small>}
    </div>
  );
}

/** Übersicht: alles draußen, das Dringendste zuerst. Antippen springt hin. */
export function SupplySheet({ open, onClose, state, now, onJump }) {
  const look = useLook();
  const list = open ? supplyOverview(state) : [];
  const troubles = list.filter(({ info }) => isTrouble(info)).length;
  return (
    <Sheet open={open} onClose={onClose} title="Versorgung">
      {open && (
        <>
          <p className="muted">
            {!list.length
              ? 'Draußen steht noch nichts, das versorgt werden muss.'
              : troubles
                ? `${troubles} von ${list.length} ${troubles === 1 ? 'bekommt' : 'bekommen'} gerade nicht genug. Antippen springt hin.`
                : 'Alles bekommt, was es braucht. Antippen springt hin.'}
          </p>
          <div className="supply-list">
            {list.map(({ kind, id, item, info }) => (
              <button type="button" key={`${kind}${id}`} className={`supply-row supply--${COLOR[info.status]}`} onClick={() => onJump(kind, item)}>
                <span>{kind === 'tower' ? towerName(state) : targetName(state, id, look)}</span>
                {info.percent !== null && <strong>{Math.round(info.percent)} %</strong>}
                <small>{supplyLine(info, now)}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
