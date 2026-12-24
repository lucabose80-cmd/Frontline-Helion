import { useEffect, useState } from 'react';
import { replayElapsed, replayMs } from '../render/effects/raids.js';

const SPEEDS = [1, 2, 4];

/** Regler und Tempo des Rückblicks. onChange bekommt den neuen Rückblick. */
export function ReplayBar({ state, replay, onChange }) {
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
