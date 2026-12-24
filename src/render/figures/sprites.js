// Figuren als Pixelmuster, 7 breit und 9 hoch. Jedes Zeichen ist eine Farbe der Palette,
// '.' ist durchsichtig. Die Fraktion erkennt man an Umriss und Gang, nicht nur an der Farbe.

export const FIGURE_W = 7;
export const FIGURE_H = 9;

export const FACTIONS = {
  aurora: {
    name: 'Aurora',
    accent: '#4fe3ff',
    // o Kontur, a Anzug, b Schatten, v Visier
    palette: { o: '#0a0e17', a: '#eef6ff', b: '#9fb4cc', v: '#4fe3ff' },
    body: ['..ooo..', '.oaaao.', '.oavvo.', '.oaaao.', '..obo..', '.oaaao.', '.oabao.'],
    legs: { stand: ['..a.a..', '..b.b..'], walkA: ['..a.a..', '.b...b.'], walkB: ['...aa..', '...bb..'] },
  },
  ferron: {
    name: 'Ferron',
    accent: '#ffb454',
    // Drohne: keine Beine, schwebt, rotes Auge, Antenne
    palette: { o: '#0a0e17', a: '#b9a58a', b: '#6f604c', v: '#ff4040' },
    body: ['...v...', '...b...', '.ooooo.', 'oaaaaao', 'oabvvbo', 'oaaaaao', '.obbbo.'],
    legs: { stand: ['..v.v..', '.......'], walkA: ['...v...', '.......'], walkB: ['..v.v..', '.......'] },
    hover: true,
  },
  vanta: {
    name: 'Vanta',
    accent: '#b18cff',
    // Kapuze und Umhang, goldene Augen, violetter Saum
    palette: { o: '#0a0e17', a: '#3d3357', b: '#8d5fd6', v: '#ffd34d' },
    body: ['...o...', '..oao..', '.oaaao.', '.ovavo.', '..aaa..', '.oaaao.', 'oaaaaao'],
    legs: { stand: ['obbbbbo', '..o.o..'], walkA: ['.bbbbbb', '.o...o.'], walkB: ['bbbbbb.', '...o...'] },
  },
  kael: {
    name: 'Kael',
    accent: '#ff7a59',
    // Breite Panzerung im Oliv der Gebäude, Schulterplatten aus Stahl, oranges Visier
    palette: { o: '#0a0e17', a: '#7f8d46', b: '#a3adbb', v: '#ff9a2e' },
    body: ['..ooo..', '..aaa..', '..vvv..', 'bbaaabb', 'bbaaabb', 'o.aaa.o', '..aaa..'],
    legs: { stand: ['.aa.aa.', '.oo.oo.'], walkA: ['.aa.aa.', 'oo...oo'], walkB: ['..aaa..', '..ooo..'] },
  },
};

export const POSES = ['stand', 'walkA', 'walkB', 'buildA', 'buildB', 'shoot'];

// Werkzeug und Waffe rechts am Körper: [x, y, Farbe]
const TOOLS = {
  buildA: [[6, 3, '#c3cfdf'], [6, 4, '#8a7a5c'], [5, 5, '#8a7a5c'], [5, 3, '#c3cfdf']],
  buildB: [[5, 6, '#8a7a5c'], [6, 6, '#8a7a5c'], [6, 7, '#c3cfdf'], [6, 5, '#c3cfdf']],
  shoot: [[4, 5, '#c3cfdf'], [5, 5, '#c3cfdf'], [6, 5, '#c3cfdf'], [4, 6, '#4a5266']],
};

export function figureRows(faction, pose) {
  const { body, legs } = FACTIONS[faction];
  return [...body, ...(legs[pose] ?? legs.stand)];
}

/** Die kleine Kreatur der Kampf-Vorführung. */
export const BEAST = {
  palette: { o: '#0a0e17', a: '#4d7a3a', v: '#ff6b81' },
  walkA: ['.o...o.', '.oaaao.', 'oavavao', 'oaaaaao', 'o.o.o.o'],
  walkB: ['.o...o.', '.oaaao.', 'oavavao', 'oaaaaao', '.o.o.o.'],
  sleep: ['.......', '.......', '.oaaao.', 'oaoaoao', 'ooooooo'],
};

function paint(rows, palette, extra, mirrored) {
  const canvas = document.createElement('canvas');
  canvas.width = FIGURE_W;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  const dot = (x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(mirrored ? FIGURE_W - 1 - x : x, y, 1, 1);
  };
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && dot(x, y, palette[c])));
  for (const [x, y, color] of extra) dot(x, y, color);
  return canvas;
}

const cache = new Map();

/** Einmal vorgezeichnet. left = gespiegelt. */
export function figureSprite(faction, pose, left) {
  const key = `${faction}/${pose}/${left}`;
  if (!cache.has(key)) {
    cache.set(key, paint(figureRows(faction, pose), FACTIONS[faction].palette, TOOLS[pose] ?? [], left));
  }
  return cache.get(key);
}

export function beastSprite(pose) {
  const key = `beast/${pose}`;
  if (!cache.has(key)) cache.set(key, paint(BEAST[pose], BEAST.palette, [], false));
  return cache.get(key);
}
