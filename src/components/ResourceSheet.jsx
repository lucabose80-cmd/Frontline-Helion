import { LIMITED, NIGHT_HELIUM_PER_HOUR } from '../game/balance.js';
import { outerCap, STATION_KINDS, stationName } from '../game/stations.js';
import { PixelIcon } from './PixelIcon.jsx';
import { countOf } from '../game/build.js';
import { BUILDINGS, buildingName } from '../game/buildings.js';
import { capacity, isBoosting, isFull, resourceFlow, stored } from '../game/economy.js';
import { RESOURCES } from '../game/resources.js';
import { towerName } from '../game/towers.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { formatAmount, formatTravel } from './format.js';
import { useLook } from './look.js';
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

const station = (type) => Object.values(STATION_KINDS).find((k) => k.type === type);

/** Was draußen steht: [wie viele, Symbol, Name]. */
const OUTSIDE = {
  turret: (state) => outpostCount(state, 'turret'),
  guard: (state) => outpostCount(state, 'guard'),
  roadtower: (state) => [state.roadTowers.length, 'shield', towerName(state)],
  road: (state) => [Object.values(state.roads).reduce((sum, list) => sum + list.length, 0), 'shield', 'Straße'],
};
const outpostCount = (state, type) => [state.outposts.reduce((sum, o) => sum + o.buildings.filter((b) => b.type === type && b.lvl > 0).length, 0)];

function Rows({ list, state, accent }) {
  const { base, people: { staff } } = state;
  const look = useLook();
  return list.map(({ type, perHour }) => type === 'people' ? (
    <p key={type} className="flow">
      <PixelIcon id="people" size={24} />
      <span>{staff} × Leute</span>
      <span>{signed(perHour)}</span>
    </p>
  ) : OUTSIDE[type]?.(state)[1] ? (
    <p key={type} className="flow">
      <PixelIcon id={OUTSIDE[type](state)[1]} size={24} />
      <span>
        {OUTSIDE[type](state)[0]} × {OUTSIDE[type](state)[2]}
      </span>
      <span>{signed(perHour)}</span>
    </p>
  ) : (
    <p key={type} className="flow">
      {station(type) ? <PixelIcon id={station(type).resource} size={24} /> : <BuildingIcon type={type} accent={accent} />}
      <span>
        {type === 'core' || station(type) ? '' : `${OUTSIDE[type]?.(state)[0] ?? base.buildings.filter((b) => b.type === type && b.lvl > 0).length} × `}
        {station(type) ? stationName(station(type).resource, look) : buildingName(type, look)}
      </span>
      <span>{signed(perHour)}</span>
    </p>
  ));
}

/** Was vom Lagerstand zu erwarten ist, wenn alles so weiterläuft. */
function outlook(state, id, net, cap) {
  if (isFull(state, id)) return 'Lager voll: Mehr passt gerade nicht hinein.';
  if (net > 0.05) return `Lager voll in ${formatTravel(((cap - stored(state, id)) / net) * 3600)}.`;
  if (net < -0.05) return `Reicht noch ${formatTravel((stored(state, id) / -net) * 3600)}.`;
  return null;
}

/** Sheet zu einer Ressource: Zugänge, Verbrauch und Summe je Stunde. */
export function ResourceSheet({ id, open, onClose, state, setState, accent }) {
  const { name } = RESOURCES.find((r) => r.id === id);
  const look = useLook();
  const { base } = state;
  const { income, spending, net } = resourceFlow(state, id);
  const outer = id === 'titan' || id === 'helium';
  const limited = LIMITED.includes(id) || outer;
  const cap = outer ? outerCap(state) : capacity(base);
  const maker = Object.keys(BUILDINGS).find((type) => BUILDINGS[type].out === id);
  const waiting = Math.floor(state.pending[id] ?? 0);
  const note = limited && outlook(state, id, net, cap);
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      {open && (
        <>
          <p>
            Im Lager: <strong>{formatAmount(state.res[id])}</strong>
            {limited && ` von ${formatAmount(cap)}`}
            {waiting >= 1 && `, dazu ${formatAmount(waiting)} zum Einsammeln`}
          </p>
          {LATER[id] && <p className="muted">{LATER[id]}</p>}
          {outer && <p className="muted">Kommt nur von Stationen auf Fundstellen draußen.</p>}
          {id === 'helium' && (
            <button type="button" className="wide" aria-pressed={state.night} onClick={() => setState((s) => ({ ...s, night: !s.night }))}>
              Nachtbetrieb {state.night ? 'an' : 'aus'}: bis 12 statt 8 h, {NIGHT_HELIUM_PER_HOUR} Helium je Stunde
            </button>
          )}
          {limited && !outer && isBoosting(state) && <p>Zündung läuft: Die Produktion zählt gerade dreifach.</p>}
          {limited && (
            <>
              <h2>Kommt rein je Stunde</h2>
              <Rows list={income} state={state} accent={accent} />
              {maker && countOf(base, maker) === 0 && <p className="muted">Mehr davon liefert: {buildingName(maker, look)}</p>}
              {spending.length > 0 && (
                <>
                  <h2>Wird verbraucht je Stunde</h2>
                  <Rows list={spending} state={state} accent={accent} />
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
