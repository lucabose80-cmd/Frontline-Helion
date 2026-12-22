import { useState } from 'react';
import { activeBuild, secondsLeft } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';
import { BaseCanvas } from './BaseCanvas.jsx';
import { formatCountdown } from './format.js';
import { TileSheet } from './TileSheet.jsx';

export function ColonyTab({ state, setState, now }) {
  const [tile, setTile] = useState(null);
  const [open, setOpen] = useState(false);
  const active = activeBuild(state.base);

  function select(next) {
    setTile(next);
    setOpen(true);
  }

  return (
    <section className="colony" aria-labelledby="tab-title">
      <h1 id="tab-title" className="visually-hidden">
        Kolonie
      </h1>
      <BaseCanvas base={state.base} now={now} selected={open ? tile : null} onSelect={select} />
      <button
        type="button"
        className="crew"
        data-testid="crew"
        disabled={!active}
        onClick={() => select({ x: active.x, y: active.y })}
      >
        {active
          ? `${BUILDINGS[active.type].name}: noch ${formatCountdown(secondsLeft(active, now))}`
          : 'Bautrupp frei: Kachel antippen'}
      </button>
      <TileSheet state={state} setState={setState} now={now} tile={open ? tile : null} onClose={() => setOpen(false)} />
    </section>
  );
}
