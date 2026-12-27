import { useRef, useState } from 'react';
import { COOLING, DEPOT_CAP, DRONES_PER_JOB, HIVE_ROOM, PERCH_RANGE, QUEUE_SLOTS } from '../game/balance.js';
import { Slowed } from './Slowed.jsx';
import {
  buildableIn,
  buildBlocker,
  buildCost,
  buildSeconds,
  coreLevel,
  countLimit,
  countOf,
  findAnchor,
  isLarge,
  marchTo,
  perches,
  siteRules,
  terrainsOf,
  unlockLevel,
} from '../game/build.js';
import { recipeAt, recipeOf } from '../game/buildInfo.js';
import { BUILDINGS, buildingName, MAX_LEVEL, roleOf } from '../game/buildings.js';
import { cooling, coolingPartners, nominalOutput, nominalUse } from '../game/economy.js';
import { factionName, softName } from '../game/names.js';
import { postUse } from '../game/outposts.js';
import { homeEffect } from '../game/raiders.js';
import { roomsOf, teamMs } from '../game/people.js';
import { HOME, placeById } from '../game/places.js';
import { BuildingIcon } from './BuildingIcon.jsx';
import { formatAmount, formatDuration } from './format.js';
import { useLook } from './look.js';
import { guardText, gunText, HOME_GUARDS } from './fightText.js';
import { HUNGRY_NOTE } from './PeopleSheet.jsx';
import { PixelIcon } from './PixelIcon.jsx';
import { isSwarm, siteRoom } from '../game/swarm.js';

const GROUPS = { supply: 'Versorgung', industry: 'Industrie', defense: 'Verteidigung', army: 'Armee' };
/** Was in einem Reiter steht, solange es dafür noch keine Gebäude gibt. */
const COMING = {
  army: 'Kaserne und Truppen kommen in einer späteren Version.',
};
const TERRAIN = { ground: 'Boden', rock: 'Fels', water: 'Wasser' };

const rate = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
const percent = (share) => `${Math.round(share * 100)} %`;
const terrainName = (id) => TERRAIN[BUILDINGS[id].terrain[0]];

/** Gibt es mit einem höheren Kern (draußen: Leitstand) mehr davon? */
const limitGrows = (state, id, base) =>
  countLimit(id, { ...base, buildings: [{ type: 'core', lvl: MAX_LEVEL }] }, state) > countLimit(id, base, state);

/** Alles, was eine Karte und ihr Infofeld über den Bau an dieser Stelle wissen müssen. */
function offerOf(state, base, tile, place, id) {
  const terrain = base.tiles[tile.y * base.w + tile.x].t;
  const perch = perches(state);
  const fitsTerrain = terrainsOf(id, perch).includes(terrain);
  let blocker = buildBlocker(state, id, tile.x, tile.y, place);
  if (!fitsTerrain && blocker !== 'locked') blocker = 'terrain';
  const cost = buildCost(id, 0);
  const rearrange = blocker === 'space' && isLarge(id);
  const leader = place === HOME ? 'Kern' : 'Leitstand';
  // Kurz auf der Karte, ganz auf dem Knopf. Für Geld und Trupps reicht der Knopf.
  const [short, reason] = {
    locked: [`ab Kern ${unlockLevel(id, place)}`, `Ab Kern ${unlockLevel(id, place)}. Baue zuerst den Kommandokern aus.`],
    limit: ['alle gebaut', limitGrows(state, id, base) ? `Mehr davon gibt es mit höherem ${leader}.` : 'Mehr davon gibt es nicht.'],
    terrain: [`auf ${terrainName(id)}`, `Steht nur auf ${terrainName(id)}. Tippe dort eine Kachel an.`],
    space: ['kein Platz', 'Passt hier nicht. Wähle eine freiere Stelle.'],
    reach: ['kein Anschluss', 'Muss ein Gebäude berühren. Tippe eine leuchtende Stelle an.'],
    drones: [null, 'Zu wenige Drohnen: Jede Baustelle braucht 2.'],
    busy: [null, 'Alle Bautrupps sind beschäftigt.'],
    cost: [null, `Es fehlen ${formatAmount(Math.ceil(cost - state.res.alloy))} Legierung.`],
  }[blocker] ?? [null, null];
  return {
    cost,
    poor: state.res.alloy < cost,
    short,
    reason,
    rearrange,
    ready: blocker === null || rearrange,
    // Wo es nach einem Tipp stünde. Große Gebäude setzt man erst danach.
    anchor: fitsTerrain && !isLarge(id) ? findAnchor(base, id, tile.x, tile.y, siteRules(state, place)) : null,
  };
}

function MergeMark() {
  return (
    <svg className="merge-mark" width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#0a0e17" d="M0 0h8v8h-8z" />
      <path fill="#ffe45c" d="M1 1h2v2h-2zM5 1h2v2h-2zM1 5h2v2h-2zM5 5h2v2h-2zM3 3h2v2h-2z" />
    </svg>
  );
}

/** Erzeugung und Verbrauch auf Stufe 1, an der Stelle samt Kristallader und Kühlung. */
function Rates({ id, state, base, anchor }) {
  const def = BUILDINGS[id];
  const out = def.out && {
    id: def.out,
    perHour: anchor ? nominalOutput({ type: id, lvl: 1, ...anchor }, base).perHour : def.rate * def.factor[1],
  };
  const guarding = Object.entries(postUse(state, id)).map(([res, perHour]) => ({ id: res, perHour }));
  const use = [...nominalUse(state, { type: id, lvl: 1 }), ...guarding];
  const extra = {
    habitat: `+${roomsOf({ type: 'habitat', lvl: 1 })} Wohnplätze`,
    depot: `+${DEPOT_CAP[1]} Lagerplatz`,
    fabricator: `${QUEUE_SLOTS[1]} Platz in der Warteschlange`,
    hive: `+${HIVE_ROOM[1]} Drohnenplätze`,
  }[id];
  if (extra) return <p>{extra}</p>;
  if (!out && !use.length) return null;
  return (
    <p className="rates">
      {out && (
        <span className={`resource--${out.id} rates__in`}>
          <PixelIcon id={out.id} />+{rate(out.perHour)}
        </span>
      )}
      {use.map((entry) => (
        <span key={entry.id} className={`resource--${entry.id}`}>
          <PixelIcon id={entry.id} />−{rate(entry.perHour)}
        </span>
      ))}
      <small>je Stunde</small>
    </p>
  );
}

/** Kühlung ist der einzige Bonus durch Nachbarn. */
function Neighbours({ id, base, anchor }) {
  if (id === 'pump') {
    const count = anchor ? coolingPartners(base, id, anchor.x, anchor.y).length : 0;
    const where = count ? `Kühlt hier ${count === 1 ? '1 Schmelze' : `${count} Schmelzen`}` : 'Schmelze daneben';
    return (
      <p>
        <small>
          {where}: +{percent(COOLING[1])} Legierung
        </small>
      </p>
    );
  }
  if (roleOf(id) !== 'smelter') return null;
  const cooled = anchor ? cooling(base, { type: id, ...anchor }) : 0;
  return (
    <p>
      <small>
        {cooled ? 'Hier gekühlt' : 'Neben Kühlpumpe'}: +{percent(cooled || COOLING[1])} Legierung
      </small>
    </p>
  );
}

/** Was ein Turm an dieser Stelle gegen den nächsten Angriff auf die Basis bringt. */
function HomeEffect({ state, anchor }) {
  const effect = anchor && homeEffect(state, anchor.x, anchor.y);
  if (!effect) return null;
  const { before, after } = effect;
  return (
    <p>
      <small>
        {after.power === before.power
          ? 'Hier trifft er den Weg des Nests nicht.'
          : `Hier: Abwehr ${before.power} → ${after.power}, der nächste Angriff hat ${after.strength}.`}
      </small>
    </p>
  );
}

function Combine({ id, base, anchor, accent }) {
  const look = useLook();
  const recipe = recipeOf(id);
  if (!recipe) {
    return (
      <p>
        <small>Lässt sich nicht verschmelzen.</small>
      </p>
    );
  }
  const { of, how } = BUILDINGS[recipe];
  const here = anchor && recipeAt(base, id, anchor.x, anchor.y);
  let hint = `${how}, gleiche Stufe`;
  if (here?.have === here?.need && here) hint = 'Hier sind dann alle Teile beisammen!';
  else if (here?.have > 1) hint = `Hier stehen dann ${here.have} von ${here.need} richtig.`;
  return (
    <div className="combine">
      <span className="combine__row" aria-hidden="true">
        {Object.entries(of).map(([part, n], i) => (
          <span key={part} className="combine__row">
            {i > 0 && '+'}
            {n > 1 && `${n} ×`}
            <BuildingIcon type={part} accent={accent} />
          </span>
        ))}
        →
        <BuildingIcon type={recipe} accent={accent} />
      </span>
      <span>
        <strong>
          Kombi{coreLevel(base) < unlockLevel(recipe) && ` ab Kern ${unlockLevel(recipe)}`}: {buildingName(recipe, look)}
        </strong>
        <br />
        <small>{hint}</small>
      </span>
    </div>
  );
}

function Card({ id, offer, accent, chosen, onChoose, onBuild }) {
  const look = useLook();
  const pointer = useRef(null);
  const { w, h } = BUILDINGS[id];
  const { cost, poor, short, reason, ready } = offer;
  const recipe = recipeOf(id);
  const label = [
    buildingName(id, look),
    `${w} × ${h} Kacheln`,
    `${cost} Legierung`,
    ready ? null : reason,
    recipe && `lässt sich zu ${buildingName(recipe, look)} verschmelzen`,
  ];
  return (
    <button
      type="button"
      className={short ? 'pick pick--off' : 'pick'}
      aria-label={label.filter(Boolean).join(', ')}
      // Nicht "disabled": Auch Gesperrtes soll sich ansehen lassen.
      aria-disabled={!ready}
      aria-pressed={chosen}
      onPointerDown={(e) => {
        pointer.current = e.pointerType;
      }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onChoose()}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onChoose()}
      onClick={(e) => {
        onChoose();
        // Mit Maus (drüberfahren) und Tastatur (Fokus) sind die Infos schon zu sehen,
        // mit dem Finger erst nach dem Tipp: Dort baut nur der Knopf.
        if (ready && (e.detail === 0 || pointer.current === 'mouse')) onBuild();
      }}
    >
      <span className="pick__art">
        <BuildingIcon type={id} accent={accent} />
      </span>
      {recipe && <MergeMark />}
      <span>{(!factionName(look, id) && BUILDINGS[id].shy) || softName(buildingName(id, look))}</span>
      {short ? (
        <small>{short}</small>
      ) : (
        <small className={poor ? 'pick__cost pick__cost--poor' : 'pick__cost'}>
          <PixelIcon id="alloy" size={12} />
          {formatAmount(cost)}
        </small>
      )}
    </button>
  );
}

function About({ id, state, base, place, offer, accent, chosen, onBuild }) {
  const look = useLook();
  const { w, h } = BUILDINGS[id];
  const { cost, reason, rearrange, ready, anchor } = offer;
  const seconds = marchTo(state, place) + teamMs(state, buildSeconds(0)) / 1000;
  return (
    <section className="about" aria-label={`Über ${buildingName(id, look)}`} data-shown={chosen} inert={!chosen}>
      <header>
        <h2>{buildingName(id, look)}</h2>
        <small>
          {w} × {h} · {countOf(base, id)} von {countLimit(id, base, state)} gebaut
        </small>
      </header>
      <p>
        {factionName(look, id) && `${buildingName(id)}: `}
        {id === 'turret' || id === 'plasma' ? gunText(state, 1, BUILDINGS[id].power) : id === 'guard' ? `${guardText(state, 1)}${place === HOME ? ` ${HOME_GUARDS}` : ''}` : BUILDINGS[id].what}
      </p>
      {perches(state) && (id === 'turret' || id === 'plasma') && <p><small>Auf Fels: {PERCH_RANGE} Kachel weiter.</small></p>}
      <Rates id={id} state={state} base={base} anchor={anchor} />
      {id === 'plasma' && <HomeEffect state={state} anchor={anchor} />}
      <Neighbours id={id} base={base} anchor={anchor} />
      {place === HOME && BUILDINGS[id].group !== 'defense' && <Combine id={id} base={base} anchor={anchor} accent={accent} />}
      {ready && <Slowed state={state} />}
      <button type="button" className="wide about__go" disabled={!ready} onClick={onBuild}>
        {!ready && reason}
        {rearrange && 'Kein Platz, erst umbauen'}
        {ready &&
          !rearrange &&
          `${isLarge(id) ? 'Platz wählen' : 'Bauen'} · ${formatAmount(cost)} Legierung · ${formatDuration(seconds)}`}
      </button>
    </section>
  );
}

/**
 * Baumenü einer freien Kachel: Karten nach Gruppen, dazu ein Infofeld zum gewählten Gebäude.
 * Alle Gruppen und Infofelder liegen übereinander, damit das Sheet beim Wechseln nie die Höhe ändert.
 */
export function BuildMenu({ state, tile, accent, onBuild, onMove }) {
  const place = tile.place ?? HOME;
  const base = placeById(state, place);
  const terrain = base.tiles[tile.y * base.w + tile.x].t;
  // Auf Boden steht auch, was es nur auf Fels oder Wasser gibt, sonst erführe man davon nie.
  const choices = buildableIn(place, state).filter((id) => terrain === 'ground' || terrainsOf(id, perches(state)).includes(terrain));
  const offers = Object.fromEntries(choices.map((id) => [id, offerOf(state, base, tile, place, id)]));
  const inGroup = (group) => choices.filter((id) => BUILDINGS[id].group === group);
  const filled = Object.keys(GROUPS).filter((group) => inGroup(group).length > 0);
  // Gibt es nur eine Gruppe (Fels, Wasser, Außenposten), braucht es keine Reiter, sonst stehen immer alle da.
  const groups = filled.length > 1 ? Object.keys(GROUPS) : filled;
  const firstOf = (group) => {
    const ids = inGroup(group);
    return ids.find((id) => offers[id].ready) ?? ids.find((id) => !offers[id].short) ?? ids[0] ?? null;
  };
  const [shown, setShown] = useState(groups[0]);
  const [chosen, setChosen] = useState(() => firstOf(groups[0]));
  const build = (id) => (offers[id].rearrange ? onMove() : onBuild(id));

  return (
    <div className="build-menu">
      <div className="build-menu__pick">
        {state.people.hungry && <p className="build-menu__note">{HUNGRY_NOTE}</p>}
        {isSwarm(state) && place === HOME && (
          <p className="build-menu__rule" data-testid="site-rule">
            Noch {siteRoom(state).all} Neubauten zugleich (je {DRONES_PER_JOB} Drohnen). Nur direkt an Gebäuden, Bohrer auf jedem Fels.
          </p>
        )}
        {groups.length > 1 && (
          <div className="build-menu__groups">
            {groups.map((group) => (
              <button
                key={group}
                type="button"
                aria-pressed={group === shown}
                onClick={() => {
                  setShown(group);
                  setChosen(firstOf(group));
                }}
              >
                {GROUPS[group]}
              </button>
            ))}
          </div>
        )}
        <div className="stack">
          {groups.map((group) => (
            <div key={group} className="build-menu__cards" data-shown={group === shown} inert={group !== shown}>
              {inGroup(group).map((id) => (
                <Card
                  key={id}
                  id={id}
                  offer={offers[id]}
                  accent={accent}
                  chosen={id === chosen}
                  onChoose={() => setChosen(id)}
                  onBuild={() => build(id)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="stack">
        {chosen === null && <p className="about muted">{COMING[shown]}</p>}
        {choices.map((id) => (
          <About
            key={id}
            id={id}
            state={state}
            base={base}
            place={place}
            offer={offers[id]}
            accent={accent}
            chosen={id === chosen}
            onBuild={() => build(id)}
          />
        ))}
      </div>
    </div>
  );
}
