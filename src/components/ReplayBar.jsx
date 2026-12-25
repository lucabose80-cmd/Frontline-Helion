import { useEffect, useRef, useState } from 'react';
import { WAVES } from '../game/balance.js';
import { buildingName } from '../game/buildings.js';
import { towerName } from '../game/towers.js';
import { costText } from './format.js';
import { placeName } from '../render/effects/drawBattle.js';
import { ambushesAt, BREAK_MS, engaged, isSquad, replayAt, replayElapsed, replayMs } from '../render/effects/raids.js';

const SPEEDS = [1, 2, 4];

/** Was im Rückblick gerade passiert, in einem Satz. */
export function replayPhase(state, look, entry, elapsed) {
  const group = replayAt(state, entry, elapsed);
  const { outlook } = group;
  const name = WAVES[outlook.wave].name;
  if (group.fading !== null) return `${name} abgewehrt. Nichts ist beschädigt.`;
  const places = outlook.hits.map(({ key }) => placeName(state, look, key) ?? 'Ziel');
  const [target] = places;
  if (group.over >= BREAK_MS) {
    const times = (place) => places.filter((other) => other === place).length;
    return `Getroffen: ${[...new Set(places)].map((place) => (times(place) > 1 ? `${times(place)} × ${place}` : place)).join(', ')}.${entry.stolen ? ` Geraubt: ${costText(entry.stolen)}.` : ''}`;
  }
  if (group.over >= 0) return `${name} ist durch und greift an: ${target}.`;
  if (ambushesAt(group).length) return 'Schlag aus dem Versteck!';
  const firing = engaged(group).filter((fight) => fight.firing).map(({ gun }) => gun);
  const away = entry.away ? ' Deine Wachen waren beim Gegenschlag.' : '';
  if (!firing.length) return `${name} rückt an, ${outlook.size} Streuner.${away}`;
  const count = { turret: 0, plasma: 0, tower: 0, squad: 0 };
  for (const gun of firing) count[isSquad(gun) ? 'squad' : gun.kind in count ? gun.kind : 'tower']++;
  const names = [
    count.turret && `${count.turret} × ${buildingName('turret', look)}`,
    count.plasma && `${count.plasma} × ${buildingName('plasma', look)}`,
    count.tower && `${count.tower} × ${towerName(state)}`,
    count.squad && 'Wachen',
  ].filter(Boolean);
  return `Es verteidigen: ${names.join(', ')}.${away}`;
}

const LINGER_MS = 6000; // so lange bleibt das Ende stehen, dann geht der Rückblick von selbst zu

/** Regler und Tempo des Rückblicks. onChange bekommt den neuen Rückblick, onSeen(id) kommt am Ende. */
export function ReplayBar({ state, look, replay, onChange, onSeen, onClose }) {
  const [now, setNow] = useState(Date.now());
  const total = replayMs(state, replay.entry);
  const clock = Math.max(now, replay.start);
  const at = replayElapsed(state, replay, clock);
  const done = at >= total;

  useEffect(() => {
    if (done) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [done]);

  const latest = useRef();
  latest.current = { onSeen, onClose };
  useEffect(() => {
    if (!done) return undefined;
    latest.current.onSeen(replay.entry.id);
    const timer = setTimeout(() => latest.current.onClose(), LINGER_MS);
    return () => clearTimeout(timer);
  }, [done, replay.entry.id]);

  function jump(change) {
    const start = Date.now();
    setNow(start);
    onChange({ ...replay, at: replayElapsed(state, replay, start), start, ...change });
  }

  return (
    <div className="replay">
      <p>{replayPhase(state, look, replay.entry, at)}</p>
      <input
        type="range"
        aria-label="Stelle im Überfall"
        aria-valuetext={done ? 'Ende' : `${Math.round((at / total) * 100)} %`}
        min={0}
        max={total}
        step={50}
        value={at}
        onChange={(e) => jump({ at: Number(e.target.value) })}
      />
      <button
        type="button"
        aria-label={`Tempo ${replay.speed}-fach, ändern`}
        onClick={() => jump({ speed: SPEEDS[(SPEEDS.indexOf(replay.speed) + 1) % SPEEDS.length] })}
      >
        {replay.speed}×
      </button>
    </div>
  );
}
