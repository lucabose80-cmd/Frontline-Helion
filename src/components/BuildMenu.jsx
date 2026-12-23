import { useRef, useState } from 'react';
import { BOOST_FACTOR, CHARGE_CAP, BOOST_MIN, COOLING, DEPOT_CAP, TURRET_RANGE } from '../game/balance.js';
import {
  buildableIn, buildBlocker, buildCost, buildSeconds, coreLevel, countLimit, countOf, findAnchor, isLarge, marchTo, unlockLevel,
} from '../game/build.js';
import { BUILDINGS, buildingName, roleOf } from '../game/buildings.js';
import { recipeAt, recipeOf } from '../game/buildInfo.js';
import { coolingPartners, nominalOutput, nominalUse } from '../game/economy.js';
import { HOME, placeById } from '../game/places.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { formatAmount, formatDuration } from './format.js';
import { PixelIcon } from './PixelIcon.jsx';

const GROUPS = { supply: 'Versorgung', industry: 'Industrie', military: 'Militär', special: 'Besonderes' };
const GROUND = { ground: 'Boden', rock: 'Fels', water: 'Wasser' };

const WHAT = {
  habitat: ['Platz für mehr Leute.', 'Mehr Wohnplätze: Hier ziehen neue Leute ein, die bauen helfen.'],
  hydro: ['Macht Nahrung aus Wasser.', 'Macht Nahrung aus Wasser und Energie.'],
  recycler: ['Gewinnt Wasser.', 'Gewinnt laufend Wasser für Hydrokultur und Leute.'],
  pump: ['Schmelzen daneben schaffen mehr.', 'Kühlt Schmelzen direkt daneben. Sie machen dann mehr Legierung aus demselben Kristall.'],
  drill: ['Fördert Kristall.', 'Fördert Kristall für die Schmelze. Auf einer Kristallader die Hälfte mehr.'],
  smelter: ['Macht Legierung aus Kristall.', 'Macht aus Kristall Legierung, das Material für jeden Bau.'],
  reactor: ['Liefert Energie.', 'Liefert Energie für alle anderen Gebäude.'],
  fabricator: ['Reiht Ausbauten ein.', 'Warteschlange: Der nächste Ausbau startet von selbst, auch wenn du weg bist.'],
  coil: ['Sammelt Energie für einen Schub.', `Sammelt überschüssige Energie. Gezündet läuft alles ${BOOST_MIN[1]} min lang ${BOOST_FACTOR}-fach.`],
  depot: ['Mehr Platz im Lager.', 'Mehr Lagerplatz für alle Rohstoffe.'],
  turret: ['Schützt den Außenposten.', `Deckt alles im Umkreis von ${TURRET_RANGE} Kacheln.`],
  guard: ['Wachen für den Außenposten.', 'Wachen verteidigen den Außenposten.'],
};

const HOW = { arcology: '4 im Quadrat', megasmelter: '2 nebeneinander', plasmaplant: 'direkt nebeneinander' };

const rate = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

function MergeMark() {
  return (
    <svg className="merge-mark" width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#0a0e17" d="M0 0h8v8h-8z" />
      <path fill="#ffe45c" d="M1 1h2v2h-2zM5 1h2v2h-2zM1 5h2v2h-2zM5 5h2v2h-2zM3 3h2v2h-2z" />
    </svg>
  );
}

function Rates({ type, base, only }) {
  const fake = { type, lvl: 1, x: -9, y: -9 };
  const out = type === 'drill' ? { id: 'crystal', perHour: BUILDINGS.drill.rate } : nominalOutput(fake, base);
  const use = only === 'out' ? [] : nominalUse(fake);
  const extra = { depot: `+${DEPOT_CAP[1]} Lagerplatz`, coil: `fasst ${CHARGE_CAP[1]} Energie`, pump: `+${Math.round(COOLING[1] * 100)} % Legierung`, fabricator: '1 Platz' }[type];
  if (!out && !use.length && !extra) return null;
  return (
    <p className="rates">
      {out && <span className={`resource--${out.id} rates__in`}><PixelIcon id={out.id} />+{rate(out.perHour)}</span>}
      {use.map(({ id, perHour }) => (
        <span key={id} className={`resource--${id}`}><PixelIcon id={id} />−{rate(perHour)}</span>
      ))}
      {(out || use.length > 0) && <small>je Stunde</small>}
      {extra && <span>{extra}</span>}
    </p>
  );
}

function Combine({ type, base, tile, accent }) {
  const recipe = recipeOf(type);
  if (!recipe) return <p className="combine combine--none"><small>Lässt sich nicht verschmelzen.</small></p>;
  const { of } = BUILDINGS[recipe];
  const anchor = isLarge(type) ? null : findAnchor(base, type, tile.x, tile.y);
  const at = anchor && recipeAt(base, type, anchor.x, anchor.y);
  const unlock = unlockLevel(recipe);
  return (
    <div className="combine">
      <span className="combine__row" aria-hidden="true">
        {Object.entries(of).map(([part, n], i) => (
          <span key={part} className="combine__part">{i > 0 && '+ '}{n > 1 && `${n} ×`}<BuildingIcon type={part} accent={accent} /></span>
        ))}
        <span>→</span>
        <BuildingIcon type={recipe} accent={accent} />
      </span>
      <span>
        <strong>Kombi: {buildingName(recipe)}</strong>{coreLevel(base) < unlock && <small> ab Kern {unlock}</small>}
        <br />
        <small>{at && at.have > 1 ? (at.have === at.need ? 'Hier wird das Rezept voll!' : `Hier stehen dann ${at.have} von ${at.need} richtig.`) : `${HOW[recipe]}, gleiche Stufe`}</small>
      </span>
    </div>
  );
}

export function BuildMenu({ state, tile, accent, onBuild, onMove, variant }) {
  const place = tile.place ?? HOME;
  const base = placeById(state, place);
  const terrain = base.tiles[tile.y * base.w + tile.x].t;
  const right = (id) => BUILDINGS[id].terrain.includes(terrain);
  const all = buildableIn(place);
  const choices = terrain === 'ground' ? all : all.filter(right);
  const info = Object.fromEntries(choices.map((id) => {
    const blocker = right(id) ? buildBlocker(state, id, tile.x, tile.y, place) : coreLevel(base) < unlockLevel(id) ? 'locked' : 'terrain';
    const cost = buildCost(id, 0);
    const rearrange = blocker === 'space' && isLarge(id);
    const lack = Math.ceil(cost - state.res.alloy);
    const short = { locked: `ab Kern ${unlockLevel(id)}`, limit: 'alle gebaut', terrain: `auf ${GROUND[BUILDINGS[id].terrain[0]]}`, space: 'kein Platz' }[blocker];
    const why = {
      locked: `Ab Kern ${unlockLevel(id)}. Baue zuerst den Kommandokern aus.`,
      limit: 'Höchstzahl erreicht. Mehr gibt es mit einem höheren Kern.',
      terrain: `Steht nur auf ${GROUND[BUILDINGS[id].terrain[0]]}. Tippe dort eine Kachel an.`,
      space: rearrange ? 'Kein Platz, erst umbauen.' : 'Passt hier nicht, wähle eine freiere Stelle.',
      busy: 'Alle Bautrupps sind beschäftigt.',
      cost: `Es fehlen ${formatAmount(lack)} Legierung.`,
    }[blocker];
    return [id, { blocker, cost, short, why, rearrange, off: blocker !== null && !rearrange, poor: state.res.alloy < cost }];
  }));
  const groups = Object.keys(GROUPS).filter((g) => choices.some((id) => BUILDINGS[id].group === g));
  const [group, setGroup] = useState(groups[0]);
  const ofGroup = (g) => choices.filter((id) => BUILDINGS[id].group === g);
  const first = (g) => ofGroup(g).find((id) => !info[id].off) ?? ofGroup(g)[0];
  const [pick, setPick] = useState(() => first(groups[0]));
  const pointer = useRef('mouse');
  const go = (id) => (info[id].rearrange ? onMove() : !info[id].off && onBuild(id));
  const seconds = marchTo(state, place) + buildSeconds(0);

  const card = (id) => {
    const { cost, short, off, poor } = info[id];
    const list = variant === 'b';
    return (
      <button key={id} type="button" data-build={id} aria-disabled={off} aria-pressed={pick === id}
        className={`pick ${list ? 'pick--row' : ''} ${off ? 'pick--off' : ''}`}
        onPointerDown={(e) => { pointer.current = e.pointerType; }}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setPick(id)}
        onFocus={(e) => e.target.matches(':focus-visible') && setPick(id)}
        onClick={() => { setPick(id); if (pointer.current === 'mouse') go(id); }}>
        <span className="pick__art"><BuildingIcon type={id} accent={accent} /></span>
        {!list && recipeOf(id) && <MergeMark />}
        <span className="pick__name">{buildingName(id)}{list && <small>{WHAT[id][0]}</small>}</span>
        <span className="pick__cost">
          {short ? <small>{short}</small> : <small className={`resource--alloy ${poor ? 'pick__poor' : ''}`}><PixelIcon id="alloy" size={12} />{cost}</small>}
          {list && recipeOf(id) && <MergeMark />}
        </span>
      </button>
    );
  };

  const details = (id) => {
    const { w, h } = BUILDINGS[id];
    const { cost, why, off, rearrange } = info[id];
    const cooled = id === 'smelter' || id === 'pump' ? (right(id) && !isLarge(id) ? (() => { const a = findAnchor(base, id, tile.x, tile.y); return a ? coolingPartners(base, id, a.x, a.y).length : 0; })() : 0) : 0;
    return (
      <section key={id} className={`about ${pick === id ? '' : 'about--hidden'}`} aria-hidden={pick !== id} inert={pick !== id}>
        <header>
          <h2>{buildingName(id)}</h2>
          <small>{w} × {h} · {countOf(base, id)} von {countLimit(id, base)} gebaut</small>
        </header>
        <p>{WHAT[id][1]}</p>
        <Rates type={id} base={base} />
        {roleOf(id) === 'smelter' && <p><small>{cooled ? 'Hier gekühlt' : 'Neben Kühlpumpe'}: +15 % Legierung</small></p>}
        {place === HOME && <Combine type={id} base={base} tile={tile} accent={accent} />}
        <button type="button" className="wide about__go" disabled={off} onClick={() => go(id)}>
          {off ? why : rearrange ? 'Platz schaffen' : <>{isLarge(id) ? 'Platz wählen' : 'Bauen'} · {formatAmount(cost)} Legierung · {formatDuration(seconds)}</>}
        </button>
      </section>
    );
  };

  return (
    <div className={`menu menu--${variant}`}>
      <div className="menu__left">
        {groups.length > 1 && (
          <div className="menu__tabs">
            {groups.map((g) => (
              <button key={g} type="button" aria-pressed={g === group} onClick={() => { setGroup(g); setPick(first(g)); }}>{GROUPS[g]}</button>
            ))}
          </div>
        )}
        <div className="menu__stack">
          {groups.map((g) => (
            <div key={g} className={`menu__cards ${g === group ? '' : 'about--hidden'}`} inert={g !== group}>{ofGroup(g).map(card)}</div>
          ))}
        </div>
      </div>
      <div className="menu__stack menu__about">{choices.map(details)}</div>
    </div>
  );
}
