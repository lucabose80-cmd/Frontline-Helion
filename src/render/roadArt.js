import { decayRoad } from './decay.js';

// Straßen und Transporter je Fraktion als Pixelbilder, 16 Grafik-Pixel je Kachel wie Gebäude und Gelände.
const LINE = '#0a0e17';
const hash = (a, b, c = 0) => ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0;
const hex = (color, alpha) => color + Math.round(alpha * 255).toString(16).padStart(2, '0');

// d: Abstand zur Mittellinie (0 = Mitte), t: Pixel entlang der Straße, i: Kachel, water: auf Wasser
const SURFACE = {
  // Weiße Platten mit leuchtender Ader, auf Wasser ein Glassteg. Licht fällt auf den Boden daneben.
  aurora({ d, t, water }) {
    if (d < 1) return t % 8 < 6 ? '#e8fbff' : '#4fe3ff';
    if (d < 2) return '#4fe3ff';
    if (d < 5) return t % 8 === 7 ? '#8fb0cc' : water ? '#9fdcf0' : d < 4 ? '#eef6ff' : '#c3d4e8';
    if (d < 6) return '#5f7f9f';
    return hex('#4fe3ff', d < 7 ? 0.28 : 0.12);
  },
  // Keine Straße, nur eine Flugbahn: rote Striche in der Luft, auf jeder zweiten Kachel eine Boje.
  ferron({ d, t, x, y, i }) {
    if (i % 2 === 0) {
      const [dx, dy] = [Math.abs(x - 7.5), Math.abs(y - 7.5)];
      if (dx < 1 && y >= 1 && y < 4) return y < 2 ? '#ff4040' : '#8595ad';
      if (dx < 1 && dy < 1) return '#ffd0a0';
      if (dx + dy < 3.5) return '#ff4040';
      if (dx + dy < 5.5) return y < 8 ? '#dbe4f0' : '#8595ad';
      if (dx + dy < 6.5) return LINE;
      if (dx < 6 && y >= 14) return hex(LINE, 0.55);
      if (dx + dy < 8.5) return hex('#ff4040', 0.2);
    }
    if (d < 1) return t % 8 >= 2 && t % 8 < 5 ? '#ff6a4a' : null;
    return null;
  },
  // Kaum mehr als ein Riss im Boden mit violettem Schimmer, alle vier Kacheln eine Luke.
  vanta({ d, t, x, y, i, water }) {
    if (i % 4 === 0) {
      const m = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (m < 2) return '#1b1230';
      if (m < 3) return '#b18cff';
      if (m < 4) return '#c79a2e';
      if (m < 5) return LINE;
    }
    const wide = 2 + (hash(x >> 1, y >> 1, i) % 3);
    if (d < 1 && hash(t >> 1, i) % 5 === 0) return '#8d5fd6';
    if (d < wide - 1) return water ? hex('#0b0714', 0.75) : '#070410';
    if (d < wide) return water ? hex('#241a3d', 0.7) : '#3d2f63';
    return null;
  },
  // Breite Panzerplatten mit Kettenspuren und Warnstreifen, auf Wasser Stahlpontons.
  kael({ d, t, water }) {
    const [plate, dark, light] = water ? ['#77808f', '#474f5c', '#a3adbb'] : ['#66733c', '#3d4722', '#8b9a52'];
    if (d >= 7) return LINE;
    if (d >= 5) return (t >> 2) % 2 ? '#ff9a2e' : '#26220f';
    if (t % 8 === 0) return LINE;
    if (d >= 2 && d < 4) return t % 2 ? dark : plate;
    return t % 8 === 1 ? light : plate;
  },
};

const DARK = [16, 21, 34];
/** Ohne Verbindung zur Basis erlischt die Straße: kein Lichtschein, alles gedämpft. */
export function unlit(color) {
  if (color.length > 7) return null;
  const mixed = DARK.map((dark, n) => Math.round(dark * 0.6 + parseInt(color.slice(1 + 2 * n, 3 + 2 * n), 16) * 0.4));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const cache = new Map();
function tileImage({ look, lit }, links, water, i) {
  const key = `${look}/${lit}/${links.map((l) => l.join()).sort().join('|')}/${water}/${i}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const [cx, cy] = [x - 7.5, y - 7.5];
      let d = Infinity;
      let t = 0;
      for (const [dx, dy] of links) {
        const along = dx ? cx * dx : cy * dy;
        const off = Math.abs(dx ? cy : cx);
        if (along > 0 && off < d) [d, t] = [off, dx ? x : y];
      }
      if (d === Infinity) [d, t] = Math.abs(cx) > Math.abs(cy) ? [Math.abs(cx), y] : [Math.abs(cy), x];
      let color = SURFACE[look]({ d: d - 0.5 + 1e-6, t, x, y, i, water });
      if (color && !lit) color = unlit(color);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  cache.set(key, canvas);
  return canvas;
}

/** Weit weg zählt nur Farbe und Rhythmus: durchgezogen, gepunktet, gestrichelt oder breit. */
function far(ctx, { look, lit, stage = 0 }, at, tile, links, n) {
  const tone = (color) => (lit ? color : unlit(color));
  const bar = (width, color) => {
    ctx.fillStyle = tone(color);
    ctx.fillRect(at.x - width / 2, at.y - width / 2, width, width);
    for (const [dx, dy] of links) {
      if (dx) ctx.fillRect(dx > 0 ? at.x : at.x - tile / 2, at.y - width / 2, tile / 2, width);
      else ctx.fillRect(at.x - width / 2, dy > 0 ? at.y : at.y - tile / 2, width, tile / 2);
    }
  };
  const dot = (size, color) => {
    ctx.fillStyle = tone(color);
    ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
  };
  if (look === 'aurora') {
    if (lit) bar(5, '#4fe3ff66');
    bar(3, '#ffffff');
  } else if (look === 'ferron') {
    if (n % 2 === 0) {
      dot(6, LINE);
      dot(4, '#ff4040');
    }
  } else if (look === 'vanta') {
    bar(3, '#070410');
    if (n % 3 === 0) dot(3.5, '#a678f0');
  } else {
    bar(7, LINE);
    bar(6, '#ff9a2e');
    bar(3, '#66733c');
  }
  // Schäden als dunkle Lücke.
  if (stage > 1) dot(stage === 3 ? tile : tile * 0.6, LINE);
}

/**
 * Eine Straßenkachel mit Mitte at. style: { look (Fraktion), lit (hängt an der Basis), stage (Schaden) }, links:
 * Richtungen, in die sie weiterführt, n: feste Nummer der Kachel für wiederkehrende Teile.
 */
export function drawRoadTile(ctx, style, at, tile, links, water, n) {
  if (tile < 10) return far(ctx, style, at, tile, links, n);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(decayRoad(tileImage(style, links, water, n % 4), style.stage, n), at.x - tile / 2, at.y - tile / 2, tile, tile);
}

/** Transporter je Fraktion um (x, y). cargo: Farbe der Ladung oder null, wenn er leer fährt. */
export function drawTruck(ctx, look, p, tile, cargo) {
  const u = Math.max(1, tile / 16);
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(p.x + x * u, p.y + y * u, w * u, h * u);
  };
  if (look === 'aurora') {
    box(LINE, -4, -5, 8, 10);
    box('#ffffff', -3, -4, 6, 8);
    box('#4fe3ff', -2, -2, 4, 3);
  } else if (look === 'ferron') {
    for (const [x, y] of [[-6, -7], [3, -10], [0, -3]]) {
      box(LINE, x - 1, y - 1, 7, 5);
      box('#b9a58a', x, y, 5, 3);
      box('#ff4040', x + 2, y + 1, 1, 1);
    }
  } else if (look === 'vanta') {
    ctx.globalAlpha = 0.6;
    box('#2c2148', -3, -4, 6, 8);
    box('#ffd34d', -2, -1, 1, 1);
    box('#ffd34d', 1, -1, 1, 1);
    ctx.globalAlpha = 1;
  } else {
    box(LINE, -5, -6, 10, 12);
    box('#8b9a52', -4, -5, 8, 10);
    box('#3d4722', -4, -5, 1, 10);
    box('#3d4722', 3, -5, 1, 10);
    box('#ff9a2e', -2, -3, 4, 4);
  }
  if (cargo) {
    box(LINE, -3, 2, 6, 4);
    box(cargo, -2, 3, 4, 2);
  }
}

/** Farbe der Straße als Punkte im Ring. */
export const ROAD_MARK = { aurora: '#e8fbff', ferron: '#ff6a4a', vanta: '#a678f0', kael: '#ff9a2e' };
