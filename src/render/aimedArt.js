import { PIVOT, TOWER_SIZE, shade, towerCells } from './baseTowers.js';
import { BIG, BIG_PIVOT, bigCells, RISE } from './bigTowers.js';

// Türme, die sich zum Ziel drehen: Sockel und Kopf aus bigTowers.js (Plasmaturm, 2 × 2 Kacheln) und
// baseTowers.js (Geschützturm im Außenposten, 1 × 1). Die Bilder sind schon fein gezeichnet (fineArt),
// fine.js lässt sie deshalb, wie sie sind. image.up: so viele feine Pixel ragt ein Bild oben über seine
// Kacheln hinaus.

const TURNS = 16;
/** Feine Pixel je Kachel. */
const FINE = 32;

/**
 * Maße je Turm: tiles (Kacheln je Seite), up (Überstand), pivot (Drehpunkt im Sockelbild), art (Zeichenfläche
 * des Kopfs), turned (Kantenlänge des gedrehten Kopfs, mit Platz für lange Rohre), center (Drehpunkt auf der
 * Zeichenfläche).
 */
const SHAPES = {
  plasma: { tiles: 2, up: RISE, pivot: BIG_PIVOT, art: BIG, turned: BIG + 2, center: [BIG / 2, BIG / 2] },
  turret: { tiles: 1, up: 0, pivot: PIVOT.turret, art: TOWER_SIZE, turned: 40, center: PIVOT.turret },
};

export const shapeOf = (type) => SHAPES[type];
export const canAim = (type) => type in SHAPES;
/** Vom Drehpunkt bis zur Mündung, als Anteil der Kantenlänge des Turms. */
export const REACH = { plasma: 0.42, turret: 0.48 };
/** Ferrons Türme haben kein Rohr: Die Drohnen starten von der Deckmitte. */
export const DECK_LOOK = 'ferron';

const cellsOf = (look, type, part, stage) => (type === 'plasma' ? bigCells(look, part, stage) : towerCells(look, type, part, stage));

const cache = new Map();
function remember(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function canvas(width, height = width, up = 0) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  image.fineArt = true;
  image.up = up;
  return image;
}

function paint(image, cells) {
  const ctx = image.getContext('2d');
  cells.forEach((color, i) => {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(i % image.width, Math.floor(i / image.width), 1, 1);
  });
  return image;
}

/** Sockel ohne Kopf: so breit wie der Turm, um up höher. */
export const socketSprite = (type, look, stage) =>
  remember(`${type}/${look}/${stage}/base`, () => {
    const { tiles, up } = shapeOf(type);
    const wide = tiles * FINE;
    return paint(canvas(wide, wide + up, up), shade(cellsOf(look, type, 'base', stage), wide));
  });

/** Sockel und Kopf in Ruhe, für Baumenü, Baustelle und weit herausgezoomt. */
export const restSprite = (type, look, stage) =>
  remember(`${type}/${look}/${stage}/rest`, () => {
    const { pivot, turned, up } = shapeOf(type);
    const base = socketSprite(type, look, stage);
    // Rohre und Spitzen ragen in Ruhe noch über den Sockel hinaus.
    const more = Math.max(0, turned / 2 - pivot[1]);
    const image = canvas(base.width, base.height + more, up + more);
    const ctx = image.getContext('2d');
    ctx.drawImage(base, 0, more);
    ctx.drawImage(headSprite(type, look, stage, 0), pivot[0] - turned / 2, more + pivot[1] - turned / 2);
    return image;
  });

/** Nummer der Drehstufe zu einem Winkel (0 = oben, im Uhrzeigersinn, Bogenmaß). */
export const turnOf = (angle) => ((Math.round((angle / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;

/** Zellen des Kopfs um den Drehpunkt gedreht, in harten Pixeln, turned × turned groß. */
export function turnedHead(type, look, stage, turn) {
  const head = cellsOf(look, type, 'head', stage);
  const { art, turned, center } = shapeOf(type);
  const [px, py] = center;
  const real = (turn / TURNS) * 2 * Math.PI;
  const [sin, cos] = [Math.sin(real), Math.cos(real)];
  return Array.from({ length: turned * turned }, (_, n) => {
    const [dx, dy] = [(n % turned) + 0.5 - turned / 2, Math.floor(n / turned) + 0.5 - turned / 2];
    const [i, j] = [Math.floor(px + dx * cos + dy * sin), Math.floor(py - dx * sin + dy * cos)];
    return i >= 0 && j >= 0 && i < art && j < art ? head[j * art + i] : null;
  });
}

/** Kopf in Richtung angle. Das Licht kommt auch gedreht von links oben. */
export function headSprite(type, look, stage, angle) {
  const turn = turnOf(angle);
  return remember(`${type}/${look}/${stage}/${turn}`, () => paint(canvas(shapeOf(type).turned), shade(turnedHead(type, look, stage, turn))));
}
