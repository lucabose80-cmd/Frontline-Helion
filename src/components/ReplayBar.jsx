import { useEffect, useState } from 'react';
import { WAVES } from '../game/balance.js';
import { buildingName } from '../game/buildings.js';
import { towerName } from '../game/towers.js';
import { costText } from './format.js';
import { placeName } from '../render/effects/drawBattle.js';
import { BREAK_MS, engaged, isSquad, replayAt, replayElapsed, replayMs } from '../render/effects/raids.js';

const SPEEDS = [1, 2, 4];

/** Was im Rückblick gerade passiert, in einem Satz. */
export function replayPhase(state, look, entry, elapsed) {
  const group = replayAt(state, entry, elapsed);
  const { outlook } = group;
  const name = WAVES[outlook.wave].name;
  if (group.fading !== null) return `${name} abgewehrt. ${entry.loot ? `Beute: ${costText(entry.loot)}.` : 'Am Ziel ist nichts beschädigt.'}`;
  const places = outlook.hits.map(({ key }) => placeName(state, look, key) ?? 'Ziel');
  const [target] = places;
  if (group.over >= BREAK_MS) {
    const times = (place) => places.filter((other) => other === place).length;
    return `Getroffen: ${[...new Set(places)].map((place) => (times(place) > 1 ? `${times(place)} × ${place}` : place)).join(', ')}.`;
  }
  if (group.over >= 0) return `${name} ist durch und greift an: ${target}.`;
  const firing = engaged(group).filter((fight) => fight.firing).map(({ gun }) => gun);
  if (!firing.length) return `${name} rückt an, ${outlook.size} Streuner.`;
  const count = { turret: 0, plasma: 0, tower: 0, squad: 0 };
  for (const gun of firing) count[isSquad(gun) ? 'squad' : gun.kind in count ? gun.kind : 'tower']++;
  const names = [
    count.turret && `${count.turret} × ${buildingName('turret', look)}`,
    count.plasma && `${count.plasma} × ${buildingName('plasma', look)}`,
    count.tower && `${count.tower} × ${towerName(state)}`,
    count.squad && 'Wachen',
  ].filter(Boolean);
  return `Es verteidigen: ${names.join(', ')}.`;
}

/** Regler und Tempo des Rückblicks. onChange bekommt den neuen Rückblick. */
export function ReplayBar({ state, look, replay, onChange }) {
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
