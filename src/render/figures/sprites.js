import { glows } from '../fine.js';
import { isLightOff } from '../light.js';
import { ART, figureCells, FOOT, MID } from './figureArt.js';

// Bilder der Figuren. Gezeichnet sind sie in figureArt.js, doppelt so fein wie die Grafik-Pixel:
// Ein Bildpunkt hier ist so groß wie ein halber Grafik-Pixel (FINE), wie bei den veredelten Bauten.

export const FINE = 2;
/** Zeilen bis zur Kontur unter den Füßen. */
const HEIGHT = FOOT + 1;
/** Dämmerung auf den Figuren, passend zur Karte. Leuchtendes (Visiere, Augen, Flammen) bleibt. */
const DUSK = [0.8, 0.8, 0.94];

export const FACTIONS = {
  aurora: {
    name: 'Aurora',
    accent: '#4fe3ff',
    palette: { o: '#0a0e17', a: '#eef6ff', b: '#9fb4cc', v: '#4fe3ff' },
  },
  ferron: {
    name: 'Ferron',
    accent: '#ffb454',
    palette: { o: '#0a0e17', a: '#b9a58a', b: '#6f604c', v: '#ff4040' },
  },
  vanta: {
    name: 'Vanta',
    accent: '#b18cff',
    palette: { o: '#0a0e17', a: '#3d3357', b: '#8d5fd6', v: '#ffd34d' },
  },
  kael: {
    name: 'Kael',
    accent: '#ff7a59',
    palette: { o: '#0a0e17', a: '#7f8d46', b: '#a3adbb', v: '#ff9a2e' },
  },
};

/** Ältere Namen der Posen. */
const ALIAS = { walkA: 'walk0', walkB: 'walk2', buildA: 'build0', buildB: 'build1', shoot: 'aim' };

const shade = (color, dusk) => {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  if (!dusk || glows(...rgb)) return color;
  return `rgb(${rgb.map((v, i) => Math.round(v * DUSK[i])).join(',')})`;
};

const cache = new Map();

/** Einmal vorgezeichnet. left = gespiegelt. role: resident, resident2, builder oder guard. */
export function figureSprite(faction, pose, left, role = 'resident') {
  const name = ALIAS[pose] ?? pose;
  const dusk = !isLightOff();
  const key = `${faction}/${role}/${name}/${left}/${dusk}`;
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = ART;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    figureCells(faction, role, name).forEach((color, i) => {
      if (!color) return;
      const [x, y] = [i % ART, Math.floor(i / ART)];
      ctx.fillStyle = shade(color, dusk);
      // Die Mitte der Figur liegt auch gespiegelt in der Bildmitte.
      ctx.fillRect(left ? 2 * MID - x : x, y, 1, 1);
    });
    cache.set(key, canvas);
  }
  return cache.get(key);
}

/**
 * Zeichnet eine Figur mit den Füßen bei (x, y). unit: Größe eines Grafik-Pixels auf dem Ziel.
 * show: nur dieser obere Anteil, für Geduckte.
 */
export function paintFigure(ctx, image, x, y, unit, show = 1) {
  const [w, h] = [(image.width / FINE) * unit, (image.height / FINE) * unit];
  ctx.drawImage(image, 0, 0, image.width, image.height * show, x - ((MID + 0.5) / FINE) * unit, y - h * show, w, h * show);
}
