import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/game/balance.js';
import { worldFor } from '../../src/game/sight.js';
import { beastKind, beastPose, broodOf } from '../../src/render/figures/beast.js';
import { BEASTS, beastPixels, DEATH } from '../../src/render/figures/beastArt.js';

const KINDS = Object.keys(BEASTS);
const POSES = ['look', 'walkA', 'walkB', 'eat', 'sleep'];

describe('Kreaturen', () => {
  it.each(KINDS)('%s: jede Pose ist ein eigenes, gefülltes Bild', (kind) => {
    const { size } = BEASTS[kind];
    const images = POSES.map((pose) => beastPixels(kind, pose));
    for (const cells of images) {
      expect(cells).toHaveLength(size * size);
      expect(cells.every((c) => c === null || /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(c))).toBe(true);
      // Fein gezeichnet: genug Fläche und Farben wie bei Nest und Boss.
      expect(cells.filter(Boolean).length).toBeGreaterThan(size * size * 0.25);
      expect(new Set(cells).size).toBeGreaterThan(7);
    }
    expect(new Set(images.map(String)).size).toBeGreaterThanOrEqual(BEASTS[kind].flies ? 4 : 5);
  });

  it('schon ein Spähtrupp hat vier Formen, nur die Horde einen Anführer und besondere Gegner', () => {
    for (const brood of [0, 1]) {
      const pack = (wave) => Array.from({ length: WAVES[wave].size }, (_, n) => beastKind(brood, n, wave));
      expect(new Set(pack(0)).size).toBe(4);
      expect(pack(2)).toHaveLength(30);
      // Vorn der Anführer und vier Besondere, dahinter dieselben Formen in derselben Folge wie am Nest.
      expect(pack(2).slice(0, 5).every((kind) => BEASTS[kind].size > 48)).toBe(true);
      expect(pack(2).slice(5).some((kind) => BEASTS[kind].size > 48)).toBe(false);
      expect(pack(2).slice(5, 9)).toEqual(pack(0).slice(0, 4));
      expect(pack(1).some((kind) => BEASTS[kind].size > 48)).toBe(false);
    }
    expect(beastKind(0, 1)).not.toBe(beastKind(1, 1));
  });

  it('beide Arten kommen in jeder Welt vor, und ein Nest greift mit seiner eigenen an', () => {
    for (const seed of [1, 2, 3]) {
      const nests = worldFor(seed).sites.filter((s) => s.kind === 'nest');
      const first = nests.filter((s) => broodOf(s.key) === 0).length;
      expect(first / nests.length).toBeGreaterThan(0.25);
      expect(first / nests.length).toBeLessThan(0.75);
      for (const { key } of nests) expect(broodOf(`home/${key}`)).toBe(broodOf(key));
    }
  });

  it('wer fliegt, schlägt auch im Stehen mit den Flügeln', () => {
    expect(new Set([0, 2].map((step) => beastPose('stecher', 'look', step))).size).toBe(2);
    expect(new Set([0, 2].map((step) => beastPose('hetzer', 'look', step))).size).toBe(1);
  });

  it('der Anführer ist größer als alle anderen und trägt keine ihrer Hauptfarben', () => {
    const main = (kind) => {
      const count = new Map();
      for (const color of beastPixels(kind)) if (color) count.set(color, (count.get(color) ?? 0) + 1);
      return [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([color]) => color).filter((c) => !['#0a0e17', '#05070d99', '#05070d55'].includes(c));
    };
    for (const brood of [0, 1]) {
      const [leader, ...rest] = Array.from({ length: WAVES[2].size }, (_, n) => beastKind(brood, n, 2));
      for (const kind of new Set(rest)) {
        expect(BEASTS[leader].size).toBeGreaterThan(BEASTS[kind].size);
        expect(main(kind).some((color) => main(leader).includes(color))).toBe(false);
      }
    }
  });

  it.each(KINDS)('%s: Treffer blitzt weiß auf, im Sterben bleibt immer weniger übrig', (kind) => {
    const look = beastPixels(kind);
    const hit = beastPixels(kind, 'hit');
    expect(hit.map(Boolean)).toEqual(look.map(Boolean));
    expect(hit.filter((c) => c === '#ffffff').length).toBeGreaterThan(look.length * 0.1);
    // Gezählt wird die Kontur: Der Saft am Boden wird mehr, das Tier weniger.
    const left = DEATH.map((pose) => beastPixels(kind, pose).filter((c) => c === '#0a0e17').length);
    expect(left[0]).toBeGreaterThan(left[1]);
    expect(left[1]).toBeGreaterThan(left[2]);
  });
});
