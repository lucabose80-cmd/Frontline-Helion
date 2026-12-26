import { useCallback, useEffect, useState } from 'react';
import { parseSave, serialize } from '../game/save.js';
import { createState, createTrial } from '../game/state.js';
import { tickAway } from '../game/away.js';

export const SAVE_KEY = 'frontline-helion-save';

export function newColony() {
  const now = Date.now();
  return createState(now >>> 0, now);
}

/** Die Probekolonie liegt daneben, die eigene Basis wird von ihr nie angefasst. */
export const TRIAL_KEY = `${SAVE_KEY}-probe`;
/** Merkt sich, dass man zuletzt in der Probekolonie war. */
const ACTIVE_KEY = `${SAVE_KEY}-aktiv`;

function read(key) {
  try {
    const text = localStorage.getItem(key);
    if (!text) return null;
    const save = parseSave(text);
    if (save) return tickAway(save, Date.now());
    // Unlesbaren Stand aufheben, bevor er überschrieben wird.
    localStorage.setItem(`${key}-backup`, text);
  } catch {
    // Kein Speicher verfügbar (z. B. privater Modus): ohne Speichern weiterspielen.
  }
  return null;
}

function remember(trial) {
  try {
    if (trial) localStorage.setItem(ACTIVE_KEY, 'probe');
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // siehe read()
  }
}

/** Probekolonien gibt es nur im Test-Modus, ohne ihn lädt immer die eigene Basis. */
function load(devMode) {
  try {
    if (devMode && localStorage.getItem(ACTIVE_KEY) === 'probe') {
      const trial = read(TRIAL_KEY);
      if (trial?.trial) return trial;
    }
  } catch {
    // siehe read()
  }
  return read(SAVE_KEY) ?? newColony();
}

/** Spielstand mit 1-Sekunden-Takt und lokalem Speichern. */
export function useGame(devMode = false) {
  const [state, setState] = useState(() => load(devMode));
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
      localStorage.setItem(state.trial ? TRIAL_KEY : SAVE_KEY, serialize(state));
    } catch {
      // siehe read()
    }
  }, [state]);

  const trial = {
    /** In die Probekolonie, eine vorhandene wird fortgesetzt. */
    start() {
      const time = Date.now();
      const saved = read(TRIAL_KEY);
      remember(true);
      setNow(time);
      setState(saved?.trial ? saved : createTrial(time >>> 0, time));
    },
    /** Zurück zur eigenen Basis, die dabei nachholt. */
    leave() {
      remember(false);
      setNow(Date.now());
      setState(read(SAVE_KEY) ?? newColony());
    },
    /** Probekolonie wegwerfen. */
    drop() {
      if (state.trial) this.leave();
      try {
        localStorage.removeItem(TRIAL_KEY);
      } catch {
        // siehe read()
      }
    },
  };

  return { state, setState, now, trial };
}
