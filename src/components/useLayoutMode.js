import { useState } from 'react';
import { buildingAt, cellFits, fits, moveBuilding, nearestAnchor, startBuildAt } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';

// Platzieren großer Gebäude und Umbauen: ein Umriss auf der Karte, der angetippt oder gezogen wird.
// mode: null | { kind: 'place', type, x, y } | { kind: 'move', id, x, y, history }  (id null = nichts gewählt)

function movable(building) {
  return building && !BUILDINGS[building.type].unique && building.buildEnd === null;
}

export function useLayoutMode(state, setState) {
  const [mode, setMode] = useState(null);
  const { base } = state;
  const target = mode?.kind === 'move' ? base.buildings.find((b) => b.id === mode.id) : null;
  const type = mode?.kind === 'place' ? mode.type : target?.type;
  const ignoreId = target?.id;

  const ghost = type
    ? {
        type,
        id: ignoreId,
        x: mode.x,
        y: mode.y,
        cells: Array.from({ length: BUILDINGS[type].w * BUILDINGS[type].h }, (_, i) => {
          const x = mode.x + (i % BUILDINGS[type].w);
          const y = mode.y + Math.floor(i / BUILDINGS[type].w);
          return { x, y, ok: cellFits(base, type, x, y, ignoreId) };
        }),
      }
    : null;
  const moved = target && (target.x !== mode.x || target.y !== mode.y);
  const valid = Boolean(ghost) && fits(base, type, mode.x, mode.y, ignoreId) && (mode.kind === 'place' || moved);

  /** Legt den Umriss mit seiner Mitte auf die Kachel, ganz im Baufeld. */
  function aim(tile) {
    setMode((m) => {
      const current = m.kind === 'place' ? m.type : base.buildings.find((b) => b.id === m.id)?.type;
      if (!current) return m;
      const { w, h } = BUILDINGS[current];
      const clamp = (v, max) => Math.min(max, Math.max(0, v));
      return {
        ...m,
        x: clamp(tile.x - Math.floor((w - 1) / 2), base.w - w),
        y: clamp(tile.y - Math.floor((h - 1) / 2), base.h - h),
      };
    });
  }

  return {
    mode,
    ghost,
    valid,
    selected: target,
    aim,
    place(buildType, tile) {
      const anchor = nearestAnchor(base, buildType, tile.x, tile.y);
      if (anchor) setMode({ kind: 'place', type: buildType, ...anchor });
    },
    rearrange(building) {
      setMode({
        kind: 'move',
        history: [],
        ...(movable(building) ? { id: building.id, x: building.x, y: building.y } : { id: null }),
      });
    },
    tap(tile) {
      const hit = buildingAt(base, tile.x, tile.y);
      if (mode.kind === 'move' && movable(hit) && hit.id !== mode.id) {
        setMode({ ...mode, id: hit.id, x: hit.x, y: hit.y });
      } else aim(tile);
    },
    confirm() {
      if (!valid) return;
      if (mode.kind === 'place') {
        setState((s) => startBuildAt(s, mode.type, mode.x, mode.y, Date.now()));
        setMode(null);
      } else {
        const step = { id: mode.id, x: target.x, y: target.y };
        setState((s) => moveBuilding(s, mode.id, mode.x, mode.y));
        setMode({ kind: 'move', id: null, history: [...mode.history, step] });
      }
    },
    undo() {
      const last = mode.history.at(-1);
      if (!last) return;
      setState((s) => moveBuilding(s, last.id, last.x, last.y));
      setMode({ kind: 'move', id: null, history: mode.history.slice(0, -1) });
    },
    close() {
      setMode(null);
    },
  };
}
