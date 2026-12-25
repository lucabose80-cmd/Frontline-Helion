import { buildingAt } from '../game/build.js';
import { BUILDINGS } from '../game/buildings.js';

// Der Wassergraben aus dem Test-Modus. Eigene Datei, damit ihn auch die Tests nachstellen können.

/** Das Baufeld mit Graben rund um die Gebäude und mindestens einer freien Lücke. */
export function moatTiles(base) {
  const boxes = base.buildings.map((b) => ({ ...b, right: b.x + BUILDINGS[b.type].w - 1, bottom: b.y + BUILDINGS[b.type].h - 1 }));
  // Eine Kachel Land bleibt zum Rand des Baufelds, damit man außen herum zur Lücke kommt.
  const left = Math.max(1, Math.min(...boxes.map((b) => b.x)) - 3);
  const right = Math.min(base.w - 2, Math.max(...boxes.map((b) => b.right)) + 3);
  const top = Math.max(1, Math.min(...boxes.map((b) => b.y)) - 3);
  const bottom = Math.min(base.h - 2, Math.max(...boxes.map((b) => b.bottom)) + 3);
  const tiles = base.tiles.map((tile, i) => {
    const [x, y] = [i % base.w, Math.floor(i / base.w)];
    if (tile.work !== undefined) return tile;
    const rim = x >= left && x <= right && y >= top && y <= bottom && (x === left || x === right || y === top || y === bottom);
    if (!rim || tile.t === 'water' || buildingAt(base, x, y)) return tile;
    return { ...tile, t: 'water', was: tile.was ?? tile.t };
  });
  // Die Lücke: ein Gang quer durch den Graben, wo davor und dahinter nichts steht. Gebäude am Rand würden sie sonst zustellen.
  for (const gap of gapsOf({ left, right, top, bottom })) {
    if (!gap.every(([x, y]) => x >= 0 && x < base.w && y >= 0 && y < base.h && !buildingAt(base, x, y) && tiles[y * base.w + x].work === undefined)) continue;
    for (const [x, y] of gap) {
      const i = y * base.w + x;
      const tile = tiles[i];
      if (tile.t === 'water') tiles[i] = { ...tile, t: tile.was && tile.was !== 'water' ? tile.was : 'ground', was: tile.was ?? 'water' };
    }
    break;
  }
  return tiles;
}

/** Mögliche Lücken: je drei Kacheln breit und von innen nach außen, zuerst im Osten, mittig vor den Ecken. */
function gapsOf({ left, right, top, bottom }) {
  const along = (from, to) => Array.from({ length: Math.max(0, to - from - 1) }, (_, k) => from + 1 + k).sort((a, b) => Math.abs(a - (from + to) / 2) - Math.abs(b - (from + to) / 2));
  const cross = (make, rim) => [-1, 0, 1].flatMap((d) => [-1, 0, 1].map((k) => make(rim + k, d)));
  return [
    ...along(top, bottom).map((m) => cross((r, d) => [r, m + d], right)),
    ...along(left, right).map((m) => cross((r, d) => [m + d, r], bottom)),
    ...along(top, bottom).map((m) => cross((r, d) => [r, m + d], left)),
    ...along(left, right).map((m) => cross((r, d) => [m + d, r], top)),
  ];
}
