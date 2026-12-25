import { LINE } from './factions/sheet.js';

// Licht und Körnung für die fein gezeichneten Bilder (Türme, Waffen).

const grain = (x, y) => {
  let v = Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
};

/** Wie fine.js: Kantenlicht von links oben, Schatten rechts unten, etwas Körnung. Leuchtendes bleibt. */
export function shade(cells, wide = Math.sqrt(cells.length)) {
  const [size, tall] = [wide, cells.length / wide];
  const at = (x, y) => (x >= 0 && y >= 0 && x < size && y < tall ? cells[y * size + x] : null);
  const edge = (x, y) => !at(x, y) || at(x, y) === LINE;
  return cells.map((color, i) => {
    if (!color || color === LINE) return color;
    const [x, y] = [i % size, Math.floor(i / size)];
    const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
    const [max, min] = [Math.max(...rgb), Math.min(...rgb)];
    if (max > 215 && (max - min > 70 || min === 255)) return color;
    let light = 1.05 - (y / tall) * 0.2 + (grain(x, y) - 0.5) * 0.1;
    if (edge(x, y - 1)) light += 0.3;
    else if (edge(x - 1, y)) light += 0.16;
    if (edge(x, y + 1)) light -= 0.24;
    else if (edge(x + 1, y)) light -= 0.18;
    return `#${rgb.map((v) => Math.min(255, Math.round(v * light)).toString(16).padStart(2, '0')).join('')}`;
  });
}
