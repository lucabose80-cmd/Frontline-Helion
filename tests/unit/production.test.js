import { describe, expect, it } from 'vitest';
import { awayText } from '../../src/components/AwaySheet.jsx';
import { fullText, shortageText } from '../../src/components/status.js';
import { AWAY_MS, skipHours, tickAway } from '../../src/game/away.js';
import { LIMITED } from '../../src/game/balance.js';
import { actualOutput, capacity, nominalOutput, resourceFlow, stored } from '../../src/game/economy.js';
import { FACTION_IDS } from '../../src/game/factions.js';
import { housing } from '../../src/game/people.js';
import { createState } from '../../src/game/state.js';
import { tick } from '../../src/game/time.js';

const HOUR = 3600000;
/** Eine echte Uhrzeit: boostUntil 0 heißt keine Zündung, das passt nicht zu Zeiten um 0. */
const T0 = 1.8e12;
const MAKERS = ['reactor', 'recycler', 'hydro', 'drill', 'drill', 'smelter'];

function colony(faction, types = MAKERS, core = 1) {
  const state = { ...createState(1, T0), faction, raidPeace: T0 + 1000 * HOUR };
  state.base.tiles = state.base.tiles.map(() => ({ t: 'ground' }));
  state.base.buildings[0].lvl = core;
  types.forEach((type, i) => state.base.buildings.push({ id: i + 2, type, x: (i % 5) * 2, y: i > 4 ? 12 : 0, lvl: 1, buildEnd: null, crew: null }));
  // Alle Plätze belegt, sonst zieht unterwegs jemand ein und isst mit.
  state.people.staff = housing(state.base);
  return state;
}

const made = (state, type) => actualOutput(state, state.base.buildings.find((b) => b.type === type)).perHour;

describe.each(FACTION_IDS)('Produktion bei %s: Anzeige und Lager stimmen überein', (faction) => {
  it.each([
    ['Anfang', MAKERS, 1],
    ['mit Türmen und Wachen', [...MAKERS, 'plasma', 'plasma', 'guard'], 5],
  ])('%s', (_, types, core) => {
    const state = colony(faction, types, core);
    const flow = Object.fromEntries(LIMITED.map((id) => [id, resourceFlow(state, id).net]));
    let live = state;
    for (let t = 1000; t <= HOUR; t += 1000) live = tick(live, T0 + t);
    const away = tick(state, T0 + HOUR);
    const skipped = skipHours(state, 1, T0);
    for (const id of LIMITED) {
      expect(stored(away, id) - stored(state, id)).toBeCloseTo(flow[id], 4);
      expect(stored(live, id)).toBeCloseTo(stored(away, id), 6);
      expect(stored(skipped, id)).toBeCloseTo(stored(away, id), 6);
      expect(skipped.away.gains[id]).toBeCloseTo(flow[id], 4);
    }
  });

  it('zeigt 0, wenn das Lager übervoll ist, obwohl das Gebäude mehr könnte', () => {
    const state = colony(faction);
    for (const id of LIMITED) state.res[id] = 1100;
    const drill = state.base.buildings.find((b) => b.type === 'drill');
    expect(nominalOutput(drill, state.base).perHour).toBe(30);
    expect(actualOutput(state, drill).perHour).toBe(0);
    expect(made(state, 'smelter')).toBe(0);
    expect(fullText(state, 'alloy')).toContain('übervoll: 1,1k Legierung, Platz ist für 400');
  });
});

describe('Gründe', () => {
  it('Schaden und Energiemangel senken auch die angezeigte Menge', () => {
    const state = colony('aurora');
    state.wear = { 'base:5': 10 };
    expect(made(state, 'drill')).toBeCloseTo(18, 6);
    const dark = colony('aurora', ['recycler', 'smelter']);
    dark.res.energy = 0;
    expect(made(dark, 'recycler')).toBeCloseTo(60 * (20 / 46), 6);
    expect(shortageText(dark, 'water', 'aurora')).toContain('zu wenig Energie');
    expect(shortageText(colony('aurora'), 'water', 'aurora')).toBe(null);
  });

  it('zeigt die Zündung dreifach', () => {
    const state = colony('aurora');
    state.boostUntil = T0 + HOUR;
    expect(made(state, 'drill')).toBe(90);
  });

  it('berichtet erst nach längerer Abwesenheit und zählt ungelesene zusammen', () => {
    const state = colony('kael');
    expect(tickAway(state, T0 + AWAY_MS - 1).away).toBeUndefined();
    const once = tickAway(state, T0 + HOUR);
    const twice = tickAway(once, T0 + 2 * HOUR);
    expect(twice.away.ms).toBe(2 * HOUR);
    expect(twice.away.gains.alloy).toBeCloseTo(80, 4);
    expect(awayText(twice.away)).toMatch(/^2 h weg: .*\+80 Legierung/);
  });

  it('meldet, wenn nichts dazukam', () => {
    const state = colony('ferron');
    for (const id of LIMITED) state.res[id] = 3 * capacity(state.base);
    expect(awayText(skipHours(state, 1, T0).away)).toBe('1 h weg: Es kam nichts dazu.');
  });
});
