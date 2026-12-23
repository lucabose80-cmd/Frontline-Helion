import { LIMITED } from '../game/balance.js';
import { coreLevel, dequeue, unlockLevel } from '../game/build.js';
import { MAX_LEVEL, RECIPES, buildingName } from '../game/buildings.js';
import { startQueued } from '../game/crews.js';
import { activeCoil, capacity, coilCapacity } from '../game/economy.js';
import { allSectors, homeSector } from '../game/explore.js';
import { placeRecipe } from './devRecipes.js';
import { addResources, createResources, RESOURCES } from '../game/resources.js';
import { createPending } from '../game/state.js';
import { finishBuild, shiftTime, tick } from '../game/time.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { ChipSheet } from './Sheet.jsx';
import { newColony } from './useGame.js';

const HOUR = 3600 * 1000;
const GIFT = Object.fromEntries(RESOURCES.map(({ id }) => [id, 1000]));

function fillStore(state) {
  const cap = capacity(state.base);
  const res = { ...state.res };
  for (const id of LIMITED) res[id] = Math.max(res[id], cap);
  return { ...state, res, pending: createPending() };
}

/** Kern eine Stufe höher, ohne Kosten und Bauzeit. */
function raiseCore(state) {
  // Ein eingereihter Kern käme sonst mit falschem Preis zurück.
  const core = state.base.buildings.find((b) => b.type === 'core');
  const free = dequeue(state, core.id);
  const buildings = free.base.buildings.map((b) =>
    b.type === 'core' ? { ...b, lvl: Math.min(MAX_LEVEL, b.lvl + 1), buildEnd: null, crew: null } : b,
  );
  const next = { ...free, base: { ...free.base, buildings } };
  // Neue oder frei gewordene Trupps greifen sofort in die Warteschlange.
  startQueued(next, next.lastTick);
  return next;
}

function fillCoil(state) {
  const coil = activeCoil(state.base);
  return coil ? { ...state, charge: coilCapacity(coil) } : state;
}

function probeArrives(state, now) {
  return state.probe ? tick({ ...state, probe: { ...state.probe, end: now } }, now) : state;
}

/** Alle Einträge herausnehmen, mit Rückgabe. */
function clearQueue(state) {
  return state.queue.reduce(dequeue, state);
}

/** Teile eines Rezepts hinstellen, vorher den Kern so weit heben, wie es dafür braucht. */
function prepare(state, type) {
  let next = state;
  while (coreLevel(next.base) < unlockLevel(type)) next = raiseCore(next);
  return placeRecipe(next, type);
}

/** Test-Modus (?dev=1). Jede neue Funktion bekommt hier einen Schalter. */
export function DevPanel({ world, setState, showFps, docked, onDock, onFps, onRandomSpot, figureSettings, onDemo }) {
  const { figures, setFaction, toggleFrozen, toggleMany } = figureSettings;
  // Zum Zuschauen muss das Sheet zu sein.
  const watch = (e) => {
    e.target.closest('dialog').close();
    onDemo();
  };
  return (
    <ChipSheet label="Test-Modus" title="Test-Modus" className="chip--dev">
      <div className="button-grid">
        <button type="button" onClick={() => setState((s) => ({ ...s, res: addResources(s.res, GIFT) }))}>
          +1000 je Ressource
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, res: createResources(), pending: createPending() }))}>
          Ressourcen leeren
        </button>
        <button type="button" onClick={() => setState((s) => finishBuild(s, Date.now()))}>
          Bau sofort fertig
        </button>
        <button type="button" onClick={() => setState((s) => shiftTime(s, HOUR, Date.now()))}>
          1 Stunde weg
        </button>
        <button type="button" onClick={() => setState((s) => shiftTime(s, 8 * HOUR, Date.now()))}>
          8 Stunden weg
        </button>
        <button type="button" onClick={() => setState(fillStore)}>
          Lager füllen
        </button>
        <button type="button" onClick={() => setState(raiseCore)}>
          Kern +1 Stufe
        </button>
        <button type="button" onClick={() => setState(fillCoil)}>
          Spule voll laden
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, boostUntil: 0 }))}>
          Zündung beenden
        </button>
        <button type="button" onClick={() => setState(clearQueue)}>
          Reihe leeren
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, explored: allSectors(world), probe: null }))}>
          Alles aufdecken
        </button>
        <button type="button" onClick={() => setState((s) => ({ ...s, explored: [homeSector(s.seed)], probe: null }))}>
          Karte wieder dunkel
        </button>
        <button type="button" onClick={() => setState((s) => probeArrives(s, Date.now()))}>
          Sonde sofort da
        </button>
        <button type="button" aria-pressed={docked} onClick={onDock}>
          {docked ? 'Segment abdocken' : 'Segment andocken'}
        </button>
        <button type="button" onClick={() => setState(newColony())}>
          Neue Kolonie
        </button>
        <button type="button" onClick={onRandomSpot}>
          Zu zufälliger Stelle
        </button>
        <button type="button" aria-pressed={showFps} onClick={onFps}>
          Bildrate {showFps ? 'ausblenden' : 'anzeigen'}
        </button>
        <button type="button" aria-pressed={figures.frozen} onClick={toggleFrozen}>
          Figuren {figures.frozen ? 'weiterlaufen' : 'einfrieren'}
        </button>
        <button type="button" onClick={toggleMany}>
          {figures.limit > 24 ? '24 Figuren' : '100 Figuren'}
        </button>
        <button type="button" disabled={!figures.shown} onClick={watch}>
          Kampf vorführen
        </button>
      </div>
      <h2 className="dev-head">Rezept hinstellen</h2>
      <div className="button-grid">
        {RECIPES.map((type) => (
          <button type="button" key={type} onClick={() => setState((s) => prepare(s, type))}>
            {buildingName(type)}
          </button>
        ))}
      </div>
      <h2 className="dev-head">Aussehen der Fraktion</h2>
      <div className="button-grid">
        {Object.entries(FACTIONS).map(([id, { name }]) => (
          <button type="button" key={id} aria-pressed={figures.faction === id} onClick={() => setFaction(id)}>
            {name}
          </button>
        ))}
      </div>
    </ChipSheet>
  );
}
