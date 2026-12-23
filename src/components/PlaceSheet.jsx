import { useEffect, useState } from 'react';
import { OUTPOST_CORE, OUTPOST_REACH, OUTPOST_SECONDS } from '../game/balance.js';
import {
  cancelOutpost,
  homeNode,
  kindsFor,
  outpostAt,
  outpostBlocker,
  outpostCost,
  outpostLimit,
  outpostName,
  outpostSecondsLeft,
  places,
  removeOutpost,
  startOutpost,
} from '../game/outposts.js';
import { distanceTo, TRAVEL_SECONDS_PER_TILE } from '../game/routes.js';
import { formatCountdown, formatDuration, formatTravel } from './format.js';
import { Sheet } from './Sheet.jsx';
import { SITE_INFO } from './SiteSheet.jsx';

const EFFECT = {
  outpost: 'Außenposten: Von hier darf man weiterbauen, und ab Etappe 4 ziehen Trupps von hier los.',
  barrier: 'Sperre: Fremde müssen einen Umweg nehmen. Dich selbst hält sie nicht auf.',
};

function reason(blocker, state, kind) {
  if (blocker === 'limit') {
    const next = OUTPOST_CORE[outpostLimit(state)];
    if (state.outposts.length < outpostLimit(state)) return `Höchstens ${outpostLimit(state, kind)} Sperren.`;
    return next ? `Höchstzahl erreicht. Mehr ab Kern ${next}.` : 'Höchstzahl erreicht.';
  }
  if (blocker === 'range') return `Zu weit weg: höchstens ${OUTPOST_REACH} Kacheln von Basis oder Außenposten.`;
  if (blocker === 'busy') return 'Kein Bautrupp frei.';
  if (blocker === 'cost') return 'Zu wenig Legierung.';
  return null;
}

/** Ein freier Ort: ansehen und bebauen. */
function Free({ world, state, setState, place, onPreview, onRoute, onClose }) {
  const tiles = distanceTo(world, homeNode(state, world), place.x, place.y);
  const barriers = state.outposts.filter((o) => o.kind === 'barrier').length;
  const kinds = kindsFor(place);
  const blockers = kinds.map((kind) => outpostBlocker(state, world, kind, place.key));
  const reasons = [...new Set(kinds.map((kind, i) => reason(blockers[i], state, kind)).filter(Boolean))];
  return (
    <>
      <p>
        Entfernung: <strong>{tiles} Kacheln</strong>, Reisezeit {formatTravel(tiles * TRAVEL_SECONDS_PER_TILE)}
      </p>
      {kinds.map((kind, i) => (
        <p key={kind} className="muted">
          {EFFECT[kind]}
        </p>
      ))}
      <div className="list">
        {kinds.map((kind, i) => (
          <button
            type="button"
            key={kind}
            disabled={blockers[i] !== null}
            onClick={() => {
              // Vor einer Sperre erst zeigen, welchen Weg sie zumacht.
              if (kind === 'barrier') onPreview(place.key);
              else {
                setState((s) => startOutpost(s, world, kind, place.key, Date.now()));
                onClose();
              }
            }}
          >
            {outpostName(kind)} {kind === 'barrier' ? 'planen' : 'bauen'} · {outpostCost(kind)} Legierung ·{' '}
            {formatDuration(OUTPOST_SECONDS)}
          </button>
        ))}
        <button type="button" onClick={() => onRoute(place, SITE_INFO[place.type].name)}>
          Weg zeigen
        </button>
      </div>
      {reasons.map((text) => (
        <p key={text} className="muted">
          {text}
        </p>
      ))}
      <p className="muted">
        Bauwerke {state.outposts.length}/{outpostLimit(state)}, davon Sperren {barriers}/{outpostLimit(state, 'barrier')}
      </p>
    </>
  );
}

/** Ein eigenes Bauwerk: Stand, abbrechen oder abreißen. */
function Built({ outpost, now, setState, onClose }) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [outpost.id]);
  const building = outpost.buildEnd !== null;
  return (
    <>
      <p>{EFFECT[outpost.kind]}</p>
      {building ? (
        <>
          <p>
            Im Bau, noch <strong>{formatCountdown(outpostSecondsLeft(outpost, now))}</strong>
          </p>
          <button
            type="button"
            className="wide"
            onClick={() => {
              setState((s) => cancelOutpost(s, outpost.id, Date.now()));
              onClose();
            }}
          >
            Bau abbrechen (+{outpostCost(outpost.kind)} Legierung)
          </button>
        </>
      ) : (
        <>
          <p className="muted">Abreißen geht immer, bringt aber nichts zurück.</p>
          <button
            type="button"
            className="wide"
            onClick={() => {
              if (!sure) return setSure(true);
              setState((s) => removeOutpost(s, outpost.id));
              onClose();
            }}
          >
            {sure ? 'Wirklich abreißen?' : 'Abreißen'}
          </button>
        </>
      )}
    </>
  );
}

/** Sheet zu einer Kreuzung, einem Baupunkt oder einem eigenen Bauwerk draußen. */
export function PlaceSheet({ world, state, setState, now, placeKey, onPreview, onRoute, onClose }) {
  const place = placeKey && places(world).get(placeKey);
  const outpost = place && outpostAt(state, place.key);
  const title = outpost ? outpostName(outpost.kind) : place ? SITE_INFO[place.type].name : '';
  return (
    <Sheet open={Boolean(place)} onClose={onClose} title={title}>
      {place &&
        (outpost ? (
          <Built outpost={outpost} now={now} setState={setState} onClose={onClose} />
        ) : (
          <Free
            world={world}
            state={state}
            setState={setState}
            place={place}
            onPreview={onPreview}
            onRoute={onRoute}
            onClose={onClose}
          />
        ))}
    </Sheet>
  );
}
