import { useState } from 'react';
import { MAX_FIGURES } from '../render/figures/crowd.js';
import { isPlainGround, setPlainGround } from '../render/ground.js';
import { isStillBuildings, setStillBuildings } from '../render/effects/buildingEffects.js';
import { isPlainBuildings, setPlainBuildings } from '../render/fine.js';
import { isLightOff, setLightOff } from '../render/light.js';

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
export function useFigureSettings(faction) {
  const [shown, setShown] = useState(load);
  const [frozen, setFrozen] = useState(false);
  const [limit, setLimit] = useState(MAX_FIGURES);
  const [demo, setDemo] = useState(0);
  const [plainGround, setPlain] = useState(isPlainGround);
  const [plainBuildings, setPlainWorks] = useState(isPlainBuildings);
  const [stillBuildings, setStill] = useState(isStillBuildings);
  const [lightOff, setDark] = useState(isLightOff);

  function toggle() {
    setShown(!shown);
    try {
      localStorage.setItem(FIGURES_KEY, shown ? 'aus' : 'an');
    } catch {
      // Ohne Speicher gilt der Schalter nur bis zum Neuladen.
    }
  }

  return {
    figures: { shown, faction, frozen, limit, demo, plainGround, plainBuildings, stillBuildings, lightOff },
    toggle,
    toggleFrozen: () => setFrozen((v) => !v),
    toggleMany: () => setLimit((v) => (v === MAX_FIGURES ? 100 : MAX_FIGURES)),
    togglePlainBuildings: () => {
      setPlainBuildings(!plainBuildings);
      setPlainWorks(!plainBuildings);
    },
    toggleStillBuildings: () => {
      setStillBuildings(!stillBuildings);
      setStill(!stillBuildings);
    },
    toggleLight: () => {
      setLightOff(!lightOff);
      setDark(!lightOff);
    },
    togglePlainGround: () => {
      setPlainGround(!plainGround);
      setPlain(!plainGround);
    },
    // Jeder Druck startet die Vorführung neu.
    startDemo: () => setDemo((n) => n + 1),
    endDemo: () => setDemo(0),
  };
}
