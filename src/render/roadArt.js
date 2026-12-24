import { decayRoad } from './decay.js';
import { breakRoad } from './roadBreak.js';

// Straßen und Transporter je Fraktion als Pixelbilder, 16 Grafik-Pixel je Kachel wie Gebäude und Gelände.
const LINE = '#0a0e17';
const hash = (a, b, c = 0) => ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0;
const hex = (color, alpha) => color + Math.round(alpha * 255).toString(16).padStart(2, '0');

// d: Abstand zur Mittellinie (0 = Mitte), t: Pixel entlang der Straße, i: Kachel, water: auf Wasser, lvl: Ausbaustufe 1 bis 3,
// plain: ohne Boje oder Luke, weil dort eine Einfahrt steht
const SURFACE = {
  // Weiße Platten mit leuchtender Ader, auf Wasser ein Glassteg. Licht fällt auf den Boden daneben.
  aurora({ d, t, water, lvl }) {
    const plate = t % 8 === 7 ? '#8fb0cc' : water ? '#9fdcf0' : '#eef6ff';
    if (lvl === 2) {
      // Breiter, mit einem zweiten Band aus Lichtstreifen.
      if (d < 1) return '#ffffff';
      if (d < 2) return '#4fe3ff';
      if (d < 3) return '#eef6ff';
      if (d < 4) return t % 8 < 5 ? '#4fe3ff' : '#c3d4e8';
      if (d < 6) return plate;
      if (d < 7) return t % 8 < 2 ? '#ffffff' : '#5f7f9f';
      return hex('#4fe3ff', 0.45);
    }
    if (lvl === 3) {
      // Volle Lichtbahn mit goldenen Kanten.
      if (d < 1) return '#ffffff';
      if (d < 2) return '#b8f5ff';
      if (d < 3) return '#4fe3ff';
      if (d < 4) return '#ffffff';
      if (d < 5) return plate;
      if (d < 6) return '#ffd34d';
      if (d < 7) return t % 8 < 3 ? '#ffffff' : '#4fe3ff';
      return t % 8 < 3 ? '#4fe3ff' : hex('#4fe3ff', 0.6);
    }
    if (d < 1) return t % 8 < 6 ? '#e8fbff' : '#4fe3ff';
    if (d < 2) return '#4fe3ff';
    if (d < 5) return t % 8 === 7 ? '#8fb0cc' : water ? '#9fdcf0' : d < 4 ? '#eef6ff' : '#c3d4e8';
    if (d < 6) return '#5f7f9f';
    return hex('#4fe3ff', d < 7 ? 0.28 : 0.12);
  },
  // Keine Straße, nur eine Flugbahn: rote Striche in der Luft, auf jeder zweiten Kachel eine Boje.
  ferron({ d, t, x, y, i, lvl, plain }) {
    // Ab Stufe 2 eine Boje auf jeder Kachel, auf Stufe 3 mit goldenem Ring und zweiter Spur.
    if (!plain && (i % 2 === 0 || lvl > 1)) {
      const [dx, dy] = [Math.abs(x - 7.5), Math.abs(y - 7.5)];
      if (dx < 1 && y >= 1 && y < 4) return y < 2 ? '#ff4040' : '#8595ad';
      if (dx < 1 && dy < 1) return '#ffd0a0';
      if (dx + dy < 3.5) return '#ff4040';
      if (lvl === 3 && dx + dy < 4.5) return '#ffd34d';
      if (dx + dy < 5.5) return y < 8 ? '#dbe4f0' : '#8595ad';
      if (dx + dy < 6.5) return LINE;
      if (dx < 6 && y >= 14) return hex(LINE, 0.55);
      if (dx + dy < 8.5) return hex('#ff4040', 0.2);
    }
    if (d < 1) return t % 8 >= 2 && t % 8 < 5 ? '#ff6a4a' : null;
    if (lvl > 1 && d >= 5 && d < 6) return lvl === 3 || t % 4 < 2 ? '#ff4040' : null;
    if (lvl === 3 && d >= 6 && d < 7) return hex('#ff4040', 0.35);
    return null;
  },
  // Kaum mehr als ein Riss im Boden mit violettem Schimmer, alle vier Kacheln eine Luke.
  vanta({ d, t, x, y, i, water, lvl, plain }) {
    // Je Stufe mehr Luken und hellere Adern, am Ende mit goldenen Splittern.
    if (!plain && i % [4, 2, 2][lvl - 1] === 0) {
      const m = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (m < 2) return '#1b1230';
      if (m < 3) return '#b18cff';
      if (m < 4) return '#c79a2e';
      if (m < 5) return LINE;
    }
    const wide = 2 + (hash(x >> 1, y >> 1, i) % 3);
    if (d < 1 && hash(t >> 1, i) % [5, 2, 1][lvl - 1] === 0) return lvl === 3 ? '#b18cff' : '#8d5fd6';
    if (lvl > 1 && d < 2 && hash(t, i, 3) % 3 === 0) return lvl === 3 ? '#ffd34d' : '#8d5fd6';
    if (d < wide - 1) return water ? hex('#0b0714', 0.75) : '#070410';
    if (d < wide) return water ? hex('#241a3d', 0.7) : '#3d2f63';
    if (lvl === 3 && d < wide + 1) return hex('#b18cff', 0.35);
    return null;
  },
  // Breite Panzerplatten mit Kettenspuren und Warnstreifen, auf Wasser Stahlpontons.
  kael({ d, t, water, lvl }) {
    const [plate, dark, light] = water || lvl === 3 ? ['#77808f', '#474f5c', '#a3adbb'] : ['#66733c', '#3d4722', '#8b9a52'];
    if (d >= 7) return LINE;
    // Stufe 2: Leitschiene in der Mitte. Stufe 3: Stahldecke mit Lampen.
    if (d >= 5) return (t >> (lvl === 3 ? 1 : 2)) % 2 ? '#ff9a2e' : '#26220f';
    if (lvl > 1 && d < 1) return lvl === 3 && t % 8 >= 3 && t % 8 < 6 ? '#ffe9a0' : '#a3adbb';
    if (lvl > 1 && d < 2) return LINE;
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

/** Farben einer Straßenkachel, 16 × 16. */
export function roadPixels({ look, lit, lvl = 1, plain = false }, links, water, i) {
  return Array.from({ length: 256 }, (_, at) => {
    const [x, y] = [at % 16, at >> 4];
    const [cx, cy] = [x - 7.5, y - 7.5];
    let d = Infinity;
    let t = 0;
    for (const [dx, dy] of links) {
      const along = dx ? cx * dx : cy * dy;
      const off = Math.abs(dx ? cy : cx);
      if (along > 0 && off < d) [d, t] = [off, dx ? x : y];
    }
    if (d === Infinity) [d, t] = Math.abs(cx) > Math.abs(cy) ? [Math.abs(cx), y] : [Math.abs(cy), x];
    const color = SURFACE[look]({ d: d - 0.5 + 1e-6, t, x, y, i, water, lvl, plain });
    return (color && !lit ? unlit(color) : color) ?? null;
  });
}

const cache = new Map();
function tileImage(style, links, water, i, broken) {
  const { look, lit, lvl = 1, plain = false, glow = [] } = style;
  const key = `${look}/${lvl}/${lit}/${links.map((l) => l.join()).sort().join('|')}/${water}/${i}/${plain}/${broken && glow.join('|')}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  let whole = roadPixels(style, links, water, i);
  if (broken && glow.length) {
    // An der Bruchstelle leuchtet noch die Seite, die an der Basis hängt.
    const lively = roadPixels({ ...style, lit: true }, links, water, i);
    const shines = (x, y) => glow.some(([dx, dy]) => (dx ? x * dx : y * dy) >= Math.max(Math.abs(x), Math.abs(y)));
    whole = whole.map((color, at) => (shines((at % 16) - 7.5, (at >> 4) - 7.5) ? lively[at] : color));
  }
  (broken ? breakRoad(whole, look, lvl, links, i) : whole).forEach((color, at) => {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(at % 16, at >> 4, 1, 1);
  });
  cache.set(key, canvas);
  return canvas;
}

/** Weit weg zählt nur Farbe und Rhythmus: durchgezogen, gepunktet, gestrichelt oder breit. */
function far(ctx, { look, lit, stage = 0, lvl = 1 }, at, tile, links, n) {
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
    if (lit) bar(4 + lvl, lvl === 1 ? '#4fe3ff66' : '#4fe3ffaa');
    if (lvl === 3) bar(5, '#ffd34d');
    bar(3, '#ffffff');
    if (lvl > 1) bar(1, '#4fe3ff');
  } else if (look === 'ferron') {
    if (lvl > 1) bar(1, '#ff4040');
    if (n % 2 === 0 || lvl > 1) {
      dot(6, LINE);
      dot(4, lvl === 3 ? '#ffd34d' : '#ff4040');
    }
  } else if (look === 'vanta') {
    bar(2 + lvl, '#070410');
    if (lvl > 1) bar(1, '#a678f0');
    if (n % 3 === 0 || (lvl > 1 && n % 2 === 0)) dot(3.5, lvl === 3 ? '#ffd34d' : '#a678f0');
  } else {
    bar(7, LINE);
    bar(6, '#ff9a2e');
    bar(3, lvl === 3 ? '#a3adbb' : '#66733c');
    if (lvl > 1) bar(1, LINE);
  }
  // Schäden als dunkle Lücke.
  if (stage > 1) dot(stage === 3 ? tile : tile * 0.6, LINE);
}

/**
 * Eine Straßenkachel mit Mitte at. style: { look (Fraktion), lit (hängt an der Basis), stage (Schaden), lvl (Ausbaustufe), plain (Einfahrt),
 * glow (Richtungen, aus denen eine zerrissene Straße noch Licht bekommt) }, links:
 * Richtungen, in die sie weiterführt, n: feste Nummer der Kachel für wiederkehrende Teile.
 */
export function drawRoadTile(ctx, style, at, tile, links, water, n) {
  if (tile < 10) return far(ctx, style, at, tile, links, n);
  ctx.imageSmoothingEnabled = false;
  // Schwer beschädigt zerreißt die Straße, jede Fraktion auf ihre Art.
  const broken = style.stage === 3;
  const image = tileImage(style, links, water, n % 4, broken);
  ctx.drawImage(broken ? image : decayRoad(image, style.stage, n), at.x - tile / 2, at.y - tile / 2, tile, tile);
}

// Platz unter einer Station, 48 × 48, aus demselben Belag wie die Straße. e: Pixel vom Rand nach innen.
const YARD = {
  aurora({ e, x, y, lvl }) {
    if (e < 1) return hex('#4fe3ff', 0.3);
    if (e < 2) return '#5f7f9f';
    if (e < 3) return ['#eef6ff', '#4fe3ff', '#ffd34d'][lvl - 1];
    return x % 8 === 7 || y % 8 === 7 ? '#8fa9c4' : '#b4c8de';
  },
  // Kein Boden, nur ein markierter Landeplatz mit Bojen an den Ecken.
  ferron({ e, x, y, lvl }) {
    const m = Math.abs(Math.abs(x - 23.5) - 15) + Math.abs(Math.abs(y - 23.5) - 15);
    if (m < 2) return lvl === 3 ? '#ffd34d' : '#ff4040';
    if (m < 3.5) return '#dbe4f0';
    if (m < 4.5) return LINE;
    if (e >= 2 && e < 3 && ((x + y) >> 2) % 2) return '#ff6a4a';
    if (lvl > 1 && e >= 5 && e < 6 && (lvl === 3 || (x + y) % 4 < 2)) return '#ff4040';
    return hex('#ff4040', 0.1);
  },
  // Ausgefranster Schatten, aus dem es violett schimmert.
  vanta({ e, x, y, lvl }) {
    const deep = e - (hash(x >> 1, y >> 1, 9) % 5);
    if (deep < 0) return null;
    if (deep < 1) return '#3d2f63';
    if (deep < 2 && lvl > 1) return lvl === 3 && hash(x, y) % 4 === 0 ? '#ffd34d' : '#8d5fd6';
    return hash(x, y, 5) % 23 === 0 ? '#5a3f92' : '#0b0714';
  },
  kael({ e, x, y, lvl }) {
    if (e < 1) return LINE;
    if (e < 3) return ((x + y) >> 2) % 2 ? '#ff9a2e' : '#26220f';
    const [plate, seam] = lvl === 3 ? ['#5b6472', '#3a414d'] : ['#4b5530', '#343d1c'];
    return x % 12 === 0 || y % 12 === 0 ? seam : plate;
  },
};
/** So weit reicht der Straßenbelag auf den Platz, in Pixeln. */
const RAMP = 13;

/** Farbe eines Pixels des Platzes. gates: [{ dir (von der Straße zum Platz), at (Kachel 0 bis 2 an der Seite) }]. */
export function yardColor(look, lvl, gates, x, y) {
  const [cx, cy] = [Math.abs(x - 23.5), Math.abs(y - 23.5)];
  // Rechteck mit runden Ecken
  const [qx, qy] = [Math.max(0, cx - 11), Math.max(0, cy - 11)];
  const e = 12.5 - Math.sqrt(qx * qx + qy * qy);
  for (const { dir: [dx, dy], at } of gates) {
    const along = dx ? (dx > 0 ? x : 47 - x) : dy > 0 ? y : 47 - y;
    const d = Math.abs((dx ? y : x) - (at * 16 + 7.5)) - 0.5 + 1e-6;
    const width = look === 'vanta' ? 4 : 7;
    if (along < RAMP && d < width) {
      const color = SURFACE[look]({ d, t: (dx ? x : y) % 16, x: x % 16, y: y % 16, i: 1, water: false, lvl: look === 'ferron' ? 1 : lvl });
      if (color) return color;
    }
  }
  return e < 0 ? null : YARD[look]({ e, x, y, lvl });
}

const yards = new Map();
/** Platz unter einer 3 × 3 Station mit Mitte at. style wie bei drawRoadTile. */
export function drawYard(ctx, { look, lit, lvl = 1 }, at, tile, gates) {
  const key = `${look}/${lvl}/${lit}/${gates.map((g) => `${g.dir}:${g.at}`).sort().join('|')}`;
  if (!yards.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const pen = canvas.getContext('2d');
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const lively = yardColor(look, lvl, gates, x, y);
        const color = lively && !lit ? unlit(lively) : lively;
        if (!color) continue;
        pen.fillStyle = color;
        pen.fillRect(x, y, 1, 1);
      }
    }
    yards.set(key, canvas);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(yards.get(key), at.x - tile * 1.5, at.y - tile * 1.5, tile * 3, tile * 3);
}

const POST = { aurora: ['#ffffff', '#4fe3ff'], ferron: ['#b9a58a', '#ff4040'], vanta: ['#4a3d6e', '#ffd34d'], kael: ['#8b9a52', '#ff9a2e'] };
/** Zwei Pfosten am Rand eines Baufelds. at: Mitte der Straße auf dem Rand, dir: Richtung der Straße. */
export function drawGate(ctx, look, at, tile, [dx]) {
  const u = tile / 16;
  const [body, light] = POST[look];
  for (const side of [-1, 1]) {
    const [x, y] = [at.x + (dx ? 0 : side * 8 * u), at.y + (dx ? side * 8 * u : 0)];
    const box = (color, px, py, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + px * u, y + py * u, w * u, h * u);
    };
    box(LINE, -3, -5, 6, 9);
    box(body, -2, -4, 4, 7);
    box(light, -1, -3, 2, 2);
  }
}

/** Farbe der Straße als Punkte im Ring. */
export const ROAD_MARK = { aurora: '#e8fbff', ferron: '#ff6a4a', vanta: '#a678f0', kael: '#ff9a2e' };
