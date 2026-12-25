import { beforeEach, describe, expect, it } from 'vitest';
import { FACTION_IDS, rulesOf } from '../../src/game/factions.js';
import { createState } from '../../src/game/state.js';
import { worldFor } from '../../src/game/sight.js';
import { buildingMovers, IGNITE_MS, ignitionAge, ignitionMovers, setStillBuildings } from '../../src/render/effects/buildingEffects.js';

// Zählt nur, was gezeichnet wird. Figuren brauchen ein Canvas und fehlen hier.
function painter() {
  const calls = [];
  return { calls, fillRect: (...rect) => calls.push(rect.join()), drawImage: () => calls.push('bild') };
}
globalThis.document ??= { createElement: () => ({ getContext: () => painter() }) };

const NOW = 1e9;
const HOUR = 3600000;

function colony(faction, extra = {}) {
  const state = createState(1, 0);
  const buildings = [
    ['core', 5, 5], ['plasmaplant', 0, 0], ['megasmelter', 6, 0], ['arcology', 0, 5], ['smelter', 9, 6], ['pump', 8, 6], ['drill', 12, 6], ['hydro', 12, 8], ['recycler', 6, 9], ['reactor', 8, 9], ['fabricator', 12, 0],
  ].map(([type, x, y], i) => ({ id: i + 1, type, x, y, lvl: 4, buildEnd: null, ...(['plasmaplant', 'megasmelter', 'arcology'].includes(type) ? { parts: [], burstMs: 12 * HOUR - 1, glowMs: HOUR, streakMs: HOUR } : {}) }));
  const half = (list) => Object.fromEntries(Object.keys(list).map((id) => [id, 300]));
  return { ...state, faction, simTime: NOW, people: { staff: 6, arrivalMs: 0, hungry: false }, res: half(state.res), pending: { ...state.pending }, charge: 1e6, base: { ...state.base, buildings }, ...extra };
}

const scene = (state, more) => ({ state, world: worldFor(1), camera: { tile: 32 }, now: NOW, faction: state.faction, ...more });
/** Was die Gebäude über vier Sekunden malen, je Gebäude ein Text. */
const drawn = (state, more) => buildingMovers(scene(state, more)).map((m) => {
  const ctx = painter();
  for (let frame = 0; frame < 80; frame++) m.paint(ctx, { x: 100, y: 100 }, { tile: 32 }, frame);
  return ctx.calls.join(' ');
});

describe('Effekte der Gebäude', () => {
  beforeEach(() => setStillBuildings(false));

  it('jedes laufende Gebäude und jede Kombi-Wirkung ist zu sehen, bei jeder Fraktion', () => {
    for (const faction of FACTION_IDS) {
      const state = colony(faction);
      for (const type of Object.keys(rulesOf(state).merge)) {
        const only = state.base.buildings.filter((b) => b.type === type || b.type === 'core');
        const [picture] = drawn({ ...state, base: { ...state.base, buildings: only } });
        const bare = drawn({ ...state, base: { ...state.base, buildings: only.map((b) => ({ ...b, parts: undefined })) } })[0] ?? '';
        expect(picture, `${faction} ${type}`).toBeTruthy();
        if (!(faction === 'aurora' && type === 'plasmaplant')) expect(picture, `${faction} ${type}`).not.toBe(bare);
      }
      expect(drawn(state).filter(Boolean).length, faction).toBeGreaterThanOrEqual(9);
    }
  });

  it('eine Zündung verändert das Kraftwerk und alles, was sie verstärkt', () => {
    for (const faction of FACTION_IDS) {
      const calm = drawn(colony(faction, { charge: 0 }));
      // Wie mitten in der Zündung geladen: Die Welle ist schon durch.
      ignitionAge({ ...colony(faction), seed: 2 }, NOW);
      const lit = drawn(colony(faction, { charge: 0, boostUntil: NOW + HOUR }));
      expect(lit.filter((picture, i) => picture !== calm[i]).length, faction).toBeGreaterThanOrEqual(6);
    }
  });

  it('zeigt das Zünden genau einmal, auch von selbst ausgelöst, und nicht beim Laden', () => {
    const calm = colony('aurora');
    const lit = { ...calm, boostUntil: NOW + HOUR };
    // Wie frisch geladen: eine andere Welt davor.
    ignitionAge({ ...calm, seed: 2 }, NOW);
    expect(ignitionAge(lit, NOW)).toBeNull();
    expect(ignitionAge(calm, NOW)).toBeNull();
    expect(ignitionAge(lit, NOW)).toBe(0);
    expect(ignitionMovers(scene(lit, { now: NOW + 500 }))).toHaveLength(1);
    expect(ignitionAge(lit, NOW + IGNITE_MS)).toBeNull();
    expect(ignitionMovers(scene(lit, { now: NOW + IGNITE_MS }))).toHaveLength(0);
  });

  it('zeigt im Rückblick, weit weg und ausgeschaltet nichts', () => {
    const state = colony('kael');
    expect(drawn(state, { replay: {} })).toEqual([]);
    expect(drawn(state, { camera: { tile: 8 } })).toEqual([]);
    setStillBuildings(true);
    expect(drawn(state)).toEqual([]);
  });
});
