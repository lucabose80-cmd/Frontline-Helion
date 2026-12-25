import { expect, it } from 'vitest';
import { FACTION_NAMES } from '../../src/game/names.js';
import { STATION_KINDS, stationName } from '../../src/game/stations.js';
import { BUILDINGS, buildingName, recipeText } from '../../src/game/buildings.js';
import { selectionRect } from '../../src/render/drawBase.js';
import { createState } from '../../src/game/state.js';
import { ART_TILE, buildingOps } from '../../src/render/buildingArt.js';
import { factionPixels } from '../../src/render/factionArt.js';
import { SITE_KINDS } from '../../src/render/drawWorld.js';
import { buildingStage, nextLook, outsideStage, stageCount } from '../../src/render/stages.js';
import { canAim, shapeOf, turnedHead } from '../../src/render/aimedArt.js';
import { bigCells } from '../../src/render/bigTowers.js';
import { PIVOT, TOWER_SIZE, towerCells } from '../../src/render/baseTowers.js';
import { stationArt, towerArt } from '../../src/render/towerArt.js';
import { PROBE_ART } from '../../src/render/probeArt.js';
import { nestKind } from '../../src/render/nestArt.js';
import { artSize, SITE_ICON_SIZE, sitePixels, siteIconPixels } from '../../src/render/siteArt.js';

const RIVALS = ['ferron', 'vanta', 'kael'];
// Die Türme der Basis haben eigene, feinere Bilder (Test weiter unten).
const LOOKS = Object.keys(BUILDINGS).filter((type) => !canAim(type)).flatMap((type) => Array.from({ length: stageCount(type) }, (_, stage) => [type, stage]));

it.each(LOOKS)('%s, Bild %i: lässt die Gasse für Figuren frei', (type, stage) => {
  const ops = buildingOps(type, '#4fe3ff', stage);
  expect(ops).not.toBeNull();
  const { w, h } = BUILDINGS[type];
  for (const [, x, y, width, height] of ops) {
    expect([x, y, width, height].every(Number.isInteger)).toBe(true);
    expect(Math.min(width, height)).toBeGreaterThan(0);
    expect(x).toBeGreaterThanOrEqual(2);
    expect(x + width).toBeLessThanOrEqual(w * ART_TILE - 2);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(h * ART_TILE);
  }
  // Jedes Bild unterscheidet sich vom vorigen.
  if (stage) expect(ops).not.toEqual(buildingOps(type, '#4fe3ff', stage - 1));
});

it.each(RIVALS.flatMap((look) => LOOKS.map(([type, stage]) => [look, type, stage])))('%s, %s, Bild %i: eigene Form, Gasse frei', (look, type, stage) => {
  const [w, h] = [BUILDINGS[type].w * ART_TILE, BUILDINGS[type].h * ART_TILE];
  const cells = factionPixels(look, type, stage, w, h);
  expect(cells).toHaveLength(w * h);
  expect(cells.every((c) => c === null || /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))).toBe(true);
  const side = cells.filter((c, i) => c && (i % w < 2 || i % w >= w - 2));
  expect(side).toHaveLength(0);
  if (stage) expect(cells).not.toEqual(factionPixels(look, type, stage - 1, w, h));
});

it('jede Fraktion hat eigene Namen, die in Knöpfe und Karten passen', () => {
  const known = [...Object.keys(BUILDINGS), ...Object.values(STATION_KINDS).map((k) => k.type)];
  for (const look of RIVALS) {
    const names = Object.entries(FACTION_NAMES[look]);
    expect(names.every(([type, name]) => known.includes(type) && name.length <= 17)).toBe(true);
    expect(new Set(names.map(([, name]) => name)).size).toBe(names.length);
  }
  expect(buildingName('habitat', 'vanta')).toBe('Schlupfwinkel');
  expect([buildingName('habitat', 'aurora'), buildingName('habitat'), buildingName('hydro', 'ferron')]).toEqual(['Wohnturm', 'Wohnturm', 'Hydrokultur']);
  expect(stationName('titan', 'kael')).toBe('Titanwerk');
  expect(recipeText('arcology', 'aurora')).toBe(BUILDINGS.arcology.recipe);
  expect(recipeText('arcology', 'vanta')).toBe('Schattenviertel: 4 × Schlupfwinkel, im Quadrat');
});

it('das Aussehen wechselt in der Basis bei 4, 7 und 10, draußen bei 3 und 5', () => {
  expect([0, 1, 3, 4, 6, 7, 9, 10].map((lvl) => buildingStage('arcology', lvl))).toEqual([0, 0, 0, 1, 1, 2, 2, 3]);
  expect([1, 2, 3, 4, 5].map((lvl) => buildingStage('turret', lvl))).toEqual([0, 0, 1, 1, 2]);
  expect([1, 2, 3, 4, 5].map(outsideStage)).toEqual([0, 0, 1, 1, 2]);
  expect([nextLook('core', 1), nextLook('core', 7), nextLook('core', 10)]).toEqual([4, 10, null]);
  expect(towerArt('aurora', { lvl: 5 })).toBe('tower-aurora@2');
  expect(towerArt('aurora')).toBe('tower-aurora');
  expect(towerArt('kael', { lvl: 5 })).toBe('tower-kael@2');
  expect(stationArt('aurora', 'titanmine', 3)).toBe('titanmine@1');
  expect(stationArt('vanta', 'collector', 5)).toBe('collector-vanta@2');
});

it('jeder Turm hat je Ausbaustufe ein ruhiges und ein offenes Bild', () => {
  const all = ['aurora', ...RIVALS].flatMap((look) => [1, 3, 5].flatMap((lvl) => [towerArt(look, { lvl }), towerArt(look, { lvl }, true)]));
  expect(new Set(all.map((kind) => String(sitePixels(kind)))).size).toBe(24);
});

it('die Auswahl umfasst das ganze Gebäude, egal welche Kachel angetippt wurde', () => {
  const { base } = createState(1, 0);
  for (const [x, y] of [[5, 7], [6, 7], [5, 8], [6, 8]]) {
    expect(selectionRect(base, { x, y })).toEqual({ x: 5, y: 7, w: 2, h: 2 });
  }
  expect(selectionRect(base, { x: 3, y: 6 })).toEqual({ x: 3, y: 6, w: 1, h: 1 });
});

const BASE_KINDS = RIVALS.flatMap((look) => ['titanmine', 'collector', 'tower'].map((kind) => `${kind}-${look}`));
const STAGED = ['titanmine', 'collector', 'tower-aurora', ...BASE_KINDS].flatMap((kind) => [`${kind}@1`, `${kind}@2`]);
const OUTER = ['lair', 'boss-walkA', 'boss-walkB', 'boss-sleep', ...STAGED, ...BASE_KINDS, 'titan', 'helium', ...Object.values(STATION_KINDS).map((k) => k.type), 'probe', 'debris', 'tower-aurora', 'crater', 'flame', 'wrench'];

const NESTS = [0, 1].flatMap((brood) => [nestKind(brood), nestKind(brood, 0)]);

it.each([...SITE_KINDS.filter((kind) => kind !== 'nest'), ...NESTS, ...OUTER, ...Object.keys(PROBE_ART)])('%s hat ein großes und ein kleines Pixelbild', (kind) => {
  for (const [cells, size] of [[sitePixels(kind), artSize(kind)], [siteIconPixels(kind), SITE_ICON_SIZE]]) {
    expect(cells).toHaveLength(size * size);
    // Jede belegte Zelle hat eine Farbe (Boden auch halb durchsichtig), sonst fehlt ein Zeichen in der Farbtabelle.
    expect(cells.every((c) => c === null || /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))).toBe(true);
    expect(cells.some(Boolean)).toBe(true);
  }
});

it('jede Art hat ein eigenes Nest, voll und leer verschieden', () => {
  expect(new Set(NESTS.map((kind) => String(sitePixels(kind)))).size).toBe(4);
  expect(NESTS.map(artSize)).toEqual([96, 96, 96, 96]);
  expect(nestKind(1, 0.6)).toBe(nestKind(1));
  expect(nestKind(1, 0.4)).not.toBe(nestKind(1));
});

it.each(Object.keys(PIVOT))('Turm der Basis %s: je Fraktion und Stufe ein eigenes Bild, Gasse frei, beim Drehen nichts abgeschnitten', (type) => {
  const seen = new Set();
  for (const look of ['aurora', ...RIVALS]) {
    for (let stage = 0; stage < stageCount(type); stage++) {
      const parts = ['base', 'head'].map((part) => towerCells(look, type, part, stage));
      for (const cells of parts) {
        expect(cells.every((c) => c === null || /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))).toBe(true);
        expect(cells.filter((c, i) => c && (i % TOWER_SIZE < 3 || i % TOWER_SIZE >= TOWER_SIZE - 3))).toHaveLength(0);
      }
      seen.add(String(parts));
      // Jeder Punkt des Kopfs liegt nah genug am Drehpunkt für das Kopfbild.
      const [px, py] = PIVOT[type];
      const far = parts[1].map((c, i) => (c ? Math.hypot((i % TOWER_SIZE) + 0.5 - px, Math.floor(i / TOWER_SIZE) + 0.5 - py) : 0));
      expect(Math.max(...far)).toBeLessThan(20);
      expect(turnedHead(type, look, stage, 4).some(Boolean)).toBe(true);
    }
  }
  expect(seen.size).toBe(4 * stageCount(type));
});

it('der große Plasmaturm: je Fraktion und Stufe ein eigenes Bild in 64 Pixeln, Gasse frei, beim Drehen nichts abgeschnitten', () => {
  const seen = new Set();
  const { art, turned, center, up } = shapeOf('plasma');
  for (const look of ['aurora', ...RIVALS]) {
    for (let stage = 0; stage < 4; stage++) {
      const parts = ['base', 'head'].map((part) => bigCells(look, part, stage));
      expect(parts.map((cells) => cells.length)).toEqual([art * (art + up), art * art]);
      for (const cells of parts) {
        expect(cells.every((c) => c === null || /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))).toBe(true);
        expect(cells.filter((c, i) => c && (i % art < 2 || i % art >= art - 2))).toHaveLength(0);
      }
      seen.add(String(parts));
      const far = parts[1].map((c, i) => (c ? Math.hypot((i % art) + 0.5 - center[0], Math.floor(i / art) + 0.5 - center[1]) : 0));
      expect(Math.max(...far), `${look} ${stage}`).toBeLessThanOrEqual(turned / 2);
      expect(turnedHead('plasma', look, stage, 4).some(Boolean)).toBe(true);
    }
  }
  expect(seen.size).toBe(16);
});
