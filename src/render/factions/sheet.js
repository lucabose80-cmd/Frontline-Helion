export const LINE = '#0a0e17';
export const WHITE = '#f2f8ff';

/** Zeichenfläche w × h Grafik-Pixel. outline() zieht die Kontur um alles bisher Gezeichnete. */
export function sheet(w, h) {
  const cells = Array(w * h).fill(null);
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? cells[y * w + x] : null);
  const set = (color, x, y) => {
    // Links und rechts bleiben 2 Pixel frei: Gasse für die Figuren.
    if (x >= 2 && y >= 0 && x < w - 2 && y < h) cells[y * w + x] = color;
  };
  const fill = (color, inside) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x + 0.5, y + 0.5)) set(color, x, y);
  };
  const rect = (color, x, y, rw = 1, rh = 1) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(color, x + i, y + j);
  };
  const oval = (color, cx, cy, rx, ry = rx) => fill(color, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
  const poly = (color, points) =>
    fill(color, (px, py) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[j];
        if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    });
  const hex = (color, cx, cy, r) =>
    poly(color, [[cx - r, cy], [cx - r / 2, cy - r * 0.9], [cx + r / 2, cy - r * 0.9], [cx + r, cy], [cx + r / 2, cy + r * 0.9], [cx - r / 2, cy + r * 0.9]]);
  const outline = () => {
    const solid = (x, y) => get(x, y) && get(x, y) !== LINE;
    const edge = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!get(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) set(LINE, x, y);
  };
  return { cells, rect, oval, poly, hex, outline };
}
