import { decay } from './decay.js';
import { fine } from './fine.js';
import { unlit } from './roadArt.js';
import { grid } from './siteArt.js';

// Einfahrten: Hier verschwindet die Straße in einer Station. Je Fraktion eigen und je Richtung eigens
// gezeichnet, weil man Gebäude immer von vorn sieht: von unten schaut man in das Tor hinein, von der
// Seite sieht man es im Profil, von oben nur sein Dach. Ein überdachter Gang führt von dort ins Gebäude.

const SIZE = 56;
const C = SIZE / 2; // Mitte der Straße auf dem Rand der Station
const LINE = '#0a0e17';
const GOLD = '#ffd34d';
const REACH = 24; // so weit reicht der Gang unter das Gebäude

const STYLE = {
  aurora: { roof: '#eef6ff', wall: '#9fb4cc', dark: '#5f7f9f', light: '#4fe3ff', half: 5 },
  ferron: { roof: '#b9a58a', wall: '#6f604c', dark: '#3a4152', light: '#ff4040', half: 4 },
  vanta: { roof: '#4f427a', wall: '#241b40', dark: '#120d1f', light: '#b18cff', half: 4 },
  kael: { roof: '#7a8947', wall: '#4b5629', dark: '#3d4722', light: '#ff9a2e', half: 6 },
};

/** Der Gang vom Tor zum Gebäude. */
function passage(g, look, view, trim) {
  const { rect } = g;
  const { roof, wall, dark, light, half } = STYLE[look];
  if (view === 'side') {
    rect(roof, C, C - half - 1, REACH, half + 3);
    rect(wall, C, C + 2, REACH, half - 1);
  } else {
    rect(roof, C - half, C, half * 2, REACH);
    rect(wall, C + half - 2, C, 2, REACH);
  }
  g.outline();
  for (let n = 3; n < REACH; n += 5) {
    if (view === 'side') rect(dark, C + n, C - half - 1, 1, half * 2 + 2);
    else rect(dark, C - half, C + n, half * 2, 1);
  }
  // Leuchtband auf dem Dach
  for (let n = 0; n < REACH; n += look === 'aurora' ? 1 : 5) {
    const long = look === 'aurora' ? 1 : 2;
    if (view === 'side') rect(trim ?? light, C + n, C - 2, long, 1);
    else rect(trim ?? light, C - 1, C + n, 1, long);
  }
}

const hazard = ({ rect }, x, y, w, h, down = false) => {
  for (let i = 0; i < (down ? h : w); i++) rect((i >> 1) % 2 ? '#26220f' : '#ff9a2e', down ? x : x + i, down ? y + i : y, down ? w : 1, down ? 1 : h);
};

/** Umriss des Tors, danach die Einzelheiten. Jeweils: front (Öffnung zum Betrachter), side (Öffnung links), back (Dach). */
const PORTAL = {
  // Weißer Bogen mit Lichtvorhang
  aurora: {
    front(g, light) {
      g.rect('#eef6ff', C - 10, C - 9, 20, 15);
      g.rect('#ffffff', C - 8, C - 11, 16, 2);
      g.rect('#9fb4cc', C + 7, C - 9, 3, 15);
      g.outline();
      g.rect('#1c6f86', C - 6, C - 6, 12, 12);
      g.rect('#4fe3ff', C - 6, C - 6, 12, 1);
      for (const x of [-5, -1, 3]) g.rect('#4fe3ff', C + x, C - 5, 2, 8);
      g.rect(light, C - 4, C - 9, 8, 1);
    },
    side(g, light) {
      g.rect('#ffffff', C - 7, C - 13, 11, 8);
      g.rect('#9fb4cc', C - 7, C - 5, 11, 13);
      g.outline();
      g.rect('#1c6f86', C - 7, C - 6, 3, 14);
      g.rect('#4fe3ff', C - 7, C - 6, 1, 14);
      g.rect(light, C - 6, C - 10, 9, 1);
      g.rect('#5f7f9f', C, C - 2, 2, 6);
    },
    back(g, light) {
      g.rect('#ffffff', C - 10, C - 8, 20, 9);
      g.rect('#9fb4cc', C - 10, C + 1, 20, 4);
      g.outline();
      g.rect('#4fe3ff', C - 6, C - 8, 12, 1);
      g.rect('#1c6f86', C - 6, C - 9, 12, 1);
      g.rect(light, C - 8, C - 4, 16, 1);
    },
  },
  // Drohnenstock mit rundem Einflugloch
  ferron: {
    front(g, light) {
      g.oval('#6f604c', C, C - 2, 11, 9);
      g.oval('#b9a58a', C - 1.5, C - 4, 8.5, 6.5);
      g.outline();
      g.oval(light, C, C - 1, 6.5, 6);
      g.oval('#1b1012', C, C - 1, 5.2, 4.8);
      g.rect('#ff4040', C - 1, C - 2, 2, 2);
      g.rect('#8595ad', C - 1, C - 14, 1, 4);
      g.rect('#ff4040', C - 1, C - 14, 1, 1);
    },
    side(g, light) {
      g.oval('#6f604c', C, C - 1, 9, 9.5);
      g.oval('#b9a58a', C, C - 4, 7, 6);
      g.outline();
      g.oval(light, C - 6.5, C, 2.6, 5.5);
      g.oval('#1b1012', C - 7, C, 1.8, 4.4);
      for (const x of [-1, 3]) g.rect('#1b1012', C + x, C - 5, 2, 2);
      g.rect('#8595ad', C, C - 14, 1, 4);
      g.rect('#ff4040', C, C - 14, 1, 1);
    },
    back(g, light) {
      g.oval('#6f604c', C, C - 1, 11, 7.5);
      g.oval('#b9a58a', C - 1, C - 2.5, 8.5, 5);
      g.outline();
      g.rect(light, C - 4, C - 8, 8, 1);
      g.rect('#1b1012', C - 3, C - 9, 6, 1);
      for (const x of [-5, 0, 4]) g.rect('#1b1012', C + x, C - 2, 2, 2);
    },
  },
  // Schlupfloch im Fels
  vanta: {
    front(g, light) {
      g.poly('#241b40', [[C - 11, C + 6], [C - 8, C - 6], [C - 2, C - 12], [C + 5, C - 8], [C + 11, C + 6]]);
      g.poly('#4f427a', [[C - 11, C + 6], [C - 8, C - 6], [C - 2, C - 12], [C - 3, C - 5], [C - 6, C + 6]]);
      g.outline();
      g.poly('#8d5fd6', [[C - 6, C + 6], [C - 4, C - 4], [C + 1, C - 7], [C + 5, C - 3], [C + 6, C + 6]]);
      g.poly('#070410', [[C - 5, C + 6], [C - 3, C - 3], [C + 1, C - 5], [C + 4, C - 2], [C + 5, C + 6]]);
      for (const x of [-9, 7]) g.rect(light, C + x, C, 2, 3);
    },
    side(g, light) {
      g.poly('#241b40', [[C - 9, C + 8], [C - 6, C - 6], [C, C - 13], [C + 7, C - 5], [C + 8, C + 8]]);
      g.poly('#4f427a', [[C - 6, C - 6], [C, C - 13], [C + 7, C - 5], [C + 1, C - 2]]);
      g.outline();
      g.poly('#8d5fd6', [[C - 9, C + 8], [C - 7, C - 5], [C - 3, C + 1], [C - 4, C + 8]]);
      g.poly('#070410', [[C - 9, C + 8], [C - 7, C - 3], [C - 4, C + 2], [C - 5, C + 8]]);
      g.rect(light, C + 2, C + 1, 2, 3);
    },
    back(g, light) {
      g.poly('#241b40', [[C - 11, C + 5], [C - 8, C - 7], [C + 7, C - 8], [C + 11, C + 5]]);
      g.poly('#4f427a', [[C - 8, C - 7], [C + 7, C - 8], [C + 3, C], [C - 6, C + 1]]);
      g.outline();
      g.rect('#070410', C - 4, C - 9, 8, 2);
      g.rect('#8d5fd6', C - 4, C - 7, 8, 1);
      for (const x of [-7, 6]) g.rect(light, C + x, C + 1, 2, 2);
    },
  },
  // Panzertor mit Warnstreifen
  kael: {
    front(g, light) {
      g.rect('#7a8947', C - 11, C - 10, 22, 16);
      g.rect('#a3b262', C - 11, C - 10, 22, 2);
      g.rect('#4b5629', C + 8, C - 8, 3, 14);
      g.outline();
      hazard(g, C - 9, C - 7, 18, 2);
      g.rect(LINE, C - 7, C - 5, 14, 11);
      g.rect('#474f5c', C - 6, C - 5, 12, 3);
      g.rect('#77808f', C - 6, C - 4, 12, 1);
      for (const x of [-10, 9]) g.rect(light, C + x, C - 3, 1, 2);
    },
    side(g, light) {
      g.rect('#7a8947', C - 8, C - 13, 13, 9);
      g.rect('#a3b262', C - 8, C - 13, 13, 2);
      g.rect('#4b5629', C - 8, C - 4, 13, 12);
      g.outline();
      g.rect(LINE, C - 8, C - 5, 3, 13);
      hazard(g, C - 5, C - 5, 2, 13, true);
      g.rect(light, C, C - 1, 3, 2);
      g.rect('#474f5c', C - 5, C - 9, 8, 1);
    },
    back(g, light) {
      g.rect('#7a8947', C - 11, C - 8, 22, 9);
      g.rect('#4b5629', C - 11, C + 1, 22, 5);
      g.outline();
      g.rect(LINE, C - 7, C - 9, 14, 1);
      hazard(g, C - 9, C - 8, 18, 2);
      g.rect('#a3b262', C - 9, C - 4, 18, 1);
      for (const x of [-9, 6]) g.rect(light, C + x, C + 3, 3, 1);
    },
  },
};

const VIEW = { '0,-1': 'front', '1,0': 'side', '-1,0': 'side', '0,1': 'back' };
/** Liegt die Einfahrt vor dem Gebäude? Alle anderen verdeckt es zum Teil. */
export const isFront = ([, dy]) => dy < 0;

/** Pixel einer Einfahrt, SIZE × SIZE, Straße von links bei side. roofed: mit dem Gang zum Gebäude. */
export function dockPixels(look, lvl, view, roofed = true) {
  const trim = lvl === 3 ? GOLD : null;
  const under = grid(SIZE);
  if (roofed && view !== 'front') passage(under, look, view, trim);
  const portal = grid(SIZE);
  PORTAL[look][view](portal, trim ?? STYLE[look].light);
  return under.cells.map((color, i) => portal.cells[i] ?? color);
}

const cache = new Map();
function dockImage(look, lvl, lit, dir, roofed) {
  const key = `${look}/${lvl}/${lit}/${dir}/${roofed}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d');
  dockPixels(look, lvl, VIEW[dir], roofed).forEach((color, i) => {
    if (!color) return;
    const x = i % SIZE;
    pen.fillStyle = lit ? color : unlit(color);
    pen.fillRect(dir[0] < 0 ? SIZE - 1 - x : x, Math.floor(i / SIZE), 1, 1);
  });
  cache.set(key, canvas);
  return canvas;
}

/**
 * Eine Einfahrt. at: Mitte der Straße auf dem Rand der Station, dir: von der Straße hinein, style:
 * { look, lit, lvl } wie bei drawRoadTile und worn (Schaden der Station für decay).
 */
export function drawDock(ctx, { look, lit, lvl = 1, worn }, at, tile, dir, roofed = true) {
  const size = (SIZE / 16) * tile;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fine(decay(dockImage(look, lvl, lit, dir, roofed), worn)), at.x - size / 2, at.y - size / 2, size, size);
}
