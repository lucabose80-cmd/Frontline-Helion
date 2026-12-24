import { useCallback, useEffect, useState } from 'react';
import { parseSave, serialize } from '../game/save.js';
import { createState } from '../game/state.js';
import { tickAway } from '../game/away.js';

export const SAVE_KEY = 'frontline-helion-save';

export function newColony() {
  const now = Date.now();
  return createState(now >>> 0, now);
}

function load() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (text) {
      const save = parseSave(text);
      if (save) return tickAway(save, Date.now());
      // Unlesbaren Stand aufheben, bevor er überschrieben wird.
      localStorage.setItem(`${SAVE_KEY}-backup`, text);
    }
  } catch {
    // Kein Speicher verfügbar (z. B. privater Modus): ohne Speichern weiterspielen.
  }
  return newColony();
}

/** Spielstand mit 1-Sekunden-Takt und lokalem Speichern. */
export function useGame() {
  const [state, setState] = useState(load);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(() => {
    const time = Date.now();
    setNow(time);
    setState((s) => tickAway(s, time));
  }, []);

  useEffect(() => {
    const timer = setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, serialize(state));
    } catch {
      // siehe load()
    }
  }, [state]);

  return { state, setState, now };
}
