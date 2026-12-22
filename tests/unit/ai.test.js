import { describe, expect, it } from 'vitest';
import { AI_JOB_MS, aiBaseAt, aiLayout, aiSlots } from '../../src/game/ai.js';
import { buildingAt } from '../../src/game/build.js';
import { BUILDINGS } from '../../src/game/buildings.js';

const NOW = 1_800_000_000_000;

describe('KI-Basen', () => {
  it('belegen nur wenige Plätze, nie den eigenen', () => {
    for (let own = 0; own < 20; own++) {
      const slots = aiSlots(own, 20);
      expect(new Set(slots).size).toBe(5);
      expect(slots).not.toContain(own);
    }
  });

  it('haben bei jedem Seed Gebäude auf passendem Gelände ohne Überlappung', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { base } = aiLayout(seed, seed % 20);
      expect(base.buildings.length, `Seed ${seed}`).toBeGreaterThanOrEqual(6);
      for (const building of base.buildings) {
        const { w, h, terrain } = BUILDINGS[building.type];
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) {
            expect(terrain).toContain(base.tiles[(building.y + dy) * base.w + building.x + dx].t);
            expect(buildingAt(base, building.x + dx, building.y + dy)).toBe(building);
          }
        }
      }
    }
  });

  it('bauen immer an genau einem Gebäude, das danach eine Stufe höher ist', () => {
    const layout = aiLayout(5, 3);
    for (let i = 0; i < 60; i++) {
      const now = NOW + i * AI_JOB_MS;
      const { base, job } = aiBaseAt(layout, now);
      expect(base.buildings.filter((b) => b.buildEnd !== null).map((b) => b.id)).toEqual([job.id]);
      expect(job.endsAt).toBeGreaterThan(now);
      expect(job.endsAt - now).toBeLessThanOrEqual(AI_JOB_MS);
      const before = base.buildings.find((b) => b.id === job.id);
      const after = aiBaseAt(layout, job.endsAt).base.buildings.find((b) => b.id === job.id);
      // Am Ende der Runde fängt die Stufe wieder bei 1 an.
      expect(after.lvl).toBe(before.lvl === layout.cap ? 1 : before.lvl + 1);
      expect(base.buildings.every((b) => b.lvl <= base.buildings[0].lvl)).toBe(true);
    }
  });
});
