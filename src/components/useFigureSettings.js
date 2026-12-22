import { useState } from 'react';
import { MAX_FIGURES } from '../render/figures/crowd.js';

/** Eigener Schlüssel, die Anzeige gehört nicht in den Spielstand. */
export const FIGURES_KEY = 'frontline-helion-figuren';

function load() {
  try {
    return localStorage.getItem(FIGURES_KEY) !== 'aus';
  } catch {
    return true;
  }
}

/** Schalter "Figuren" und die Schalter des Test-Modus. */
export function useFigureSettings() {
  const [shown, setShown] = useState(load);
  // Bis zur Fraktionswahl in Etappe 4 ist man Aurora.
  const [faction, setFaction] = useState('aurora');
  const [frozen, setFrozen] = useState(false);
  const [limit, setLimit] = useState(MAX_FIGURES);
  const [demo, setDemo] = useState(0);

  function toggle() {
    setShown(!shown);
    try {
      localStorage.setItem(FIGURES_KEY, shown ? 'aus' : 'an');
    } catch {
      // Ohne Speicher gilt der Schalter nur bis zum Neuladen.
    }
  }

  return {
    figures: { shown, faction, frozen, limit, demo },
    toggle,
    setFaction,
    toggleFrozen: () => setFrozen((v) => !v),
    toggleMany: () => setLimit((v) => (v === MAX_FIGURES ? 100 : MAX_FIGURES)),
    // Jeder Druck startet die Vorführung neu.
    startDemo: () => setDemo((n) => n + 1),
    endDemo: () => setDemo(0),
  };
}
