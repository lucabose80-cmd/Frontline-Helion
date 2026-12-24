import { factionPixels } from './factionArt.js';
import { ART_TILE, buildingOps } from './buildingArt.js';
import { FACTIONS } from './figures/sprites.js';

// Türme, die sich zum Ziel drehen: das Bild aus buildingArt.js, geteilt in Sockel und drehbaren Kopf.

/**
 * Wo der Kopf aufhört. ops: Aurora zeichnet mit Rechtecken, die ersten sind der Sockel (als Liste je Ausbaustufe). rows: Bei den anderen
 * gehören alle Zeilen darüber zum Kopf. pivot: Drehpunkt in Grafik-Pixeln. lean: Ruhelage des Bilds, von oben
 * im Uhrzeigersinn.
 */
const PARTS = {
  plasma: {
    aurora: { ops: [6, 7, 11, 11], pivot: [8, 7] },
    ferron: { rows: 12, pivot: [8, 7.5], fill: '#3a4152' },
    vanta: { rows: 10, pivot: [8, 11], lean: 0.35, fill: '#33265a' },
    kael: { rows: 12, pivot: [8, 9.5], fill: '#7a8947' },
  },
  turret: {
    aurora: { ops: 3, pivot: [8, 10] },
    ferron: { rows: 11, pivot: [8, 8], fill: '#3a4152' },
    vanta: { rows: 10, pivot: [8, 11], lean: 0.3, fill: '#4f427a' },
    kael: { rows: 12, pivot: [8, 9], fill: '#7a8947' },
  },
};

const LINE = '#0a0e17';
const TURNS = 16;
/** Kantenlänge des Kopfbilds in Grafik-Pixeln. Der Drehpunkt liegt in der Mitte. */
export const HEAD_SIZE = 26;

export const canAim = (type) => type in PARTS;

/** Farbe je Grafik-Pixel von Sockel und Kopf. */
function split(type, look, stage) {
  const part = PARTS[type][look];
  const cells = { base: Array(ART_TILE ** 2).fill(null), head: Array(ART_TILE ** 2).fill(null) };
  if (part.ops) {
    const socket = part.ops[stage] ?? part.ops;
    buildingOps(type, FACTIONS[look].accent, stage).forEach(([color, x, y, w, h], n) => {
      const target = n < socket ? cells.base : cells.head;
      for (let j = Math.max(0, y); j < Math.min(ART_TILE, y + h); j++) for (let i = Math.max(0, x); i < Math.min(ART_TILE, x + w); i++) target[j * ART_TILE + i] = color;
    });
    return { ...cells, part };
  }
  factionPixels(look, type, stage, ART_TILE, ART_TILE).forEach((color, i) => {
    cells[Math.floor(i / ART_TILE) < part.rows ? 'head' : 'base'][i] = color;
  });
  // Unter dem Kopf ist der Sockel geschlossen.
  const [cx, cy] = part.pivot;
  for (let y = 0; y < part.rows; y++) {
    for (let x = 0; x < ART_TILE; x++) {
      const far = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (far < 4.5) cells.base[y * ART_TILE + x] = far < 3.5 ? part.fill : LINE;
    }
  }
  return { ...cells, part };
}

const cache = new Map();
function remember(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

const parts = (type, look, stage) => remember(`${type}/${look}/${stage}`, () => split(type, look, stage));

function canvas(size, colorAt) {
  const image = document.createElement('canvas');
  image.width = size;
  image.height = size;
  const ctx = image.getContext('2d');
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const color = colorAt(x, y);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return image;
}

/** Sockel ohne Kopf, so groß wie das Gebäudebild. */
export const socketSprite = (type, look, stage) =>
  remember(`${type}/${look}/${stage}/base`, () => canvas(ART_TILE, (x, y) => parts(type, look, stage).base[y * ART_TILE + x]));

/** Nummer der Drehstufe zu einem Winkel (0 = oben, im Uhrzeigersinn, Bogenmaß). */
export const turnOf = (angle) => ((Math.round((angle / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;

/** Kopf in Richtung angle, HEAD_SIZE groß, in harten Pixeln gedreht. */
export function headSprite(type, look, stage, angle) {
  const turn = turnOf(angle);
  return remember(`${type}/${look}/${stage}/${turn}`, () => {
    const { head, part } = parts(type, look, stage);
    const real = (turn / TURNS) * 2 * Math.PI - (part.lean ?? 0);
    const [sin, cos] = [Math.sin(real), Math.cos(real)];
    return canvas(HEAD_SIZE, (x, y) => {
      const [dx, dy] = [x + 0.5 - HEAD_SIZE / 2, y + 0.5 - HEAD_SIZE / 2];
      const [i, j] = [Math.floor(part.pivot[0] + dx * cos + dy * sin), Math.floor(part.pivot[1] - dx * sin + dy * cos)];
      return i >= 0 && j >= 0 && i < ART_TILE && j < ART_TILE ? head[j * ART_TILE + i] : null;
    });
  });
}

/** Drehpunkt eines Turms auf seiner Kachel, als Anteil der Kachel. */
export const pivotOf = (type, look) => PARTS[type][look].pivot.map((v) => v / ART_TILE);
