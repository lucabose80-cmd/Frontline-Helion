import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/game/balance.js';
import { worldFor } from '../../src/game/sight.js';
import { beastKind, beastPose, broodOf } from '../../src/render/figures/beast.js';
import { BEASTS, beastPixels } from '../../src/render/figures/beastArt.js';

const KINDS = Object.keys(BEASTS);
const POSES = ['look', 'walkA', 'walkB', 'eat', 'sleep'];

describe('Kreaturen', () => {
  it.each(KINDS)('%s: jede Pose ist ein eigenes, gefülltes Bild', (kind) => {
    const { size } = BEASTS[kind];
    const images = POSES.map((pose) => beastPixels(kind, pose));
    for (const cells of images) {
      expect(cells).toHaveLength(size * size);
      expect(cells.every((c) => c === null || /^#[0-9a-f]{6}$/.test(c))).toBe(true);
      // Fein gezeichnet: genug Fläche und Farben wie bei Nest und Boss.
      expect(cells.filter(Boolean).length).toBeGreaterThan(size * size * 0.25);
      expect(new Set(cells).size).toBeGreaterThan(7);
    }
    expect(new Set(images.map(String)).size).toBeGreaterThanOrEqual(BEASTS[kind].flies ? 4 : 5);
  });

  it('schon ein Spähtrupp hat vier Formen, nur die Horde einen Anführer', () => {
    for (const brood of [0, 1]) {
      const pack = (wave) => Array.from({ length: WAVES[wave].size }, (_, n) => beastKind(brood, n, wave));
      expect(new Set(pack(0)).size).toBe(4);
      expect(new Set(pack(2)).size).toBe(5);
      expect(pack(2).filter((kind) => BEASTS[kind].size === 32)).toHaveLength(1);
      expect(pack(1).some((kind) => BEASTS[kind].size === 32)).toBe(false);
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
});
