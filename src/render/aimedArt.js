import { PIVOT, TOWER_SIZE, shade, towerCells } from './baseTowers.js';

// Türme, die sich zum Ziel drehen: Sockel und Kopf aus baseTowers.js. Die Bilder sind schon fein
// gezeichnet (fineArt), fine.js lässt sie deshalb, wie sie sind.

const TURNS = 16;
/** Feine Pixel des Kopfbilds. Der Drehpunkt liegt in der Mitte, auch lange Rohre bleiben beim Drehen drin. */
const HEAD = 40;
/** Dasselbe in Grafik-Pixeln (16 je Kachel). */
export const HEAD_SIZE = HEAD / 2;
/** Vom Drehpunkt bis zur Mündung, als Anteil der Kachel. */
export const REACH = { plasma: 0.42, turret: 0.48 };

export const canAim = (type) => type in PIVOT;

const cache = new Map();
function remember(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function canvas(size) {
  const image = document.createElement('canvas');
  image.width = size;
  image.height = size;
  image.fineArt = true;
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

/** Sockel ohne Kopf, eine Kachel groß. */
export const socketSprite = (type, look, stage) =>
  remember(`${type}/${look}/${stage}/base`, () => paint(canvas(TOWER_SIZE), shade(towerCells(look, type, 'base', stage))));

/** Sockel und Kopf in Ruhe, für Baumenü, Baustelle und weit herausgezoomt. */
export const restSprite = (type, look, stage) =>
  remember(`${type}/${look}/${stage}/rest`, () => {
    const image = paint(canvas(TOWER_SIZE), shade(towerCells(look, type, 'base', stage)));
    return paint(image, shade(towerCells(look, type, 'head', stage)));
  });

/** Nummer der Drehstufe zu einem Winkel (0 = oben, im Uhrzeigersinn, Bogenmaß). */
export const turnOf = (angle) => ((Math.round((angle / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;

/** Zellen des Kopfs um den Drehpunkt gedreht, in harten Pixeln, HEAD × HEAD groß. */
export function turnedHead(type, look, stage, turn) {
  const head = towerCells(look, type, 'head', stage);
  const [px, py] = PIVOT[type];
  const real = (turn / TURNS) * 2 * Math.PI;
  const [sin, cos] = [Math.sin(real), Math.cos(real)];
  return Array.from({ length: HEAD * HEAD }, (_, n) => {
    const [dx, dy] = [(n % HEAD) + 0.5 - HEAD / 2, Math.floor(n / HEAD) + 0.5 - HEAD / 2];
    const [i, j] = [Math.floor(px + dx * cos + dy * sin), Math.floor(py - dx * sin + dy * cos)];
    return i >= 0 && j >= 0 && i < TOWER_SIZE && j < TOWER_SIZE ? head[j * TOWER_SIZE + i] : null;
  });
}

/** Kopf in Richtung angle. Das Licht kommt auch gedreht von links oben. */
export function headSprite(type, look, stage, angle) {
  const turn = turnOf(angle);
  return remember(`${type}/${look}/${stage}/${turn}`, () => paint(canvas(HEAD), shade(turnedHead(type, look, stage, turn))));
}

/** Drehpunkt eines Turms auf seiner Kachel, als Anteil der Kachel. */
export const pivotOf = (type) => PIVOT[type].map((v) => v / TOWER_SIZE);
