// Transporter je Fraktion, von oben gesehen, 16 Grafik-Pixel je Kachel wie die Straße. Mit jeder
// Straßenstufe wird der Zug länger: Anhänger, mehr Drohnen, mehr Träger.
const LINE = '#0a0e17';

/** Zeichnet in Fahrtrichtung: a nach vorn, b zur Seite, la × lb Pixel groß, Mitte ist at. */
function pen(ctx, at, [dx, dy], u) {
  return (color, a, b, la, lb) => {
    ctx.fillStyle = color;
    // Rückwärts gemessen, damit nach links und oben dasselbe Bild gespiegelt entsteht.
    const fit = (v, length, sign) => (sign < 0 ? -v - length : v);
    if (dx) ctx.fillRect(at.x + fit(a, la, dx) * u, at.y + b * u, la * u, lb * u);
    else ctx.fillRect(at.x + b * u, at.y + fit(a, la, dy) * u, lb * u, la * u);
  };
}

/** Fahrzeug n eines Zugs (0 vorn). load: Farbe der Ladung oder null. */
const CAR = {
  // Schwebeschlitten mit Lichtkissen
  aurora(box, n, { load, lvl }) {
    box('#4fe3ff66', -5, -4, 10, 8);
    box(LINE, -4, -3, 8, 6);
    if (n === 0) {
      box('#eef6ff', -3, -2, 6, 4);
      box(lvl === 3 ? '#ffd34d' : '#4fe3ff', 2, -1, 1, 2);
      box('#1c6f86', 0, -1, 2, 2);
    } else {
      box('#eef6ff', -3, -2, 6, 4);
      box('#3a5068', -2, -1, 4, 2);
      if (lvl === 3) box('#ffd34d', -3, -2, 1, 4);
    }
    if (load) box(load, n ? -2 : -3, -1, n ? 4 : 2, 2);
  },
  // Panzerlaster auf Ketten
  kael(box, n, { load, lvl, frame }) {
    const hull = lvl === 3 ? '#a3adbb' : '#8b9a52';
    box(LINE, -5, -4, 9, 8);
    for (const side of [-4, 3]) for (let a = 0; a < 9; a += 2) box('#5b6472', -5 + ((a + frame) % 9), side, 1, 1);
    box(hull, -4, -2, 7, 4);
    if (n === 0) {
      box('#3d4722', 0, -2, 2, 4);
      box(lvl > 1 ? '#ffe9a0' : '#ff9a2e', 2, -2, 1, 1);
      box(lvl > 1 ? '#ffe9a0' : '#ff9a2e', 2, 1, 1, 1);
      box('#3d4722', -4, -2, 3, 4);
    } else box('#3d4722', -3, -1, 5, 2);
    if (load) box(load, n ? -3 : -4, -1, n ? 5 : 3, 2);
  },
  // Runde Drohne wie die Bewohner, die Last klemmt in der Mitte
  ferron(box, n, { load, lvl }) {
    box(LINE, -3, -2, 6, 4);
    box(LINE, -2, -3, 4, 6);
    box(lvl === 3 && n === 0 ? '#ffd34d' : '#b9a58a', -2, -2, 4, 4);
    box('#ff4040', 1, -1, 1, 2);
    if (load) box(load, -2, -1, 2, 2);
  },
  // Träger im Umhang mit einem Sack auf dem Rücken
  vanta(box, n, { load, lvl, frame }) {
    const step = (frame + n) % 2;
    box(LINE, -2, -3, 5, 6);
    box('#6f5da3', -1, -2, 3, 4);
    box('#8d5fd6', -1, step ? -2 : 1, 3, 1);
    box('#ffd34d', 2, -1, 1, 1);
    box('#ffd34d', 2, 1, 1, 1);
    if (lvl === 3) box('#ffd34d', -1, step ? 1 : -2, 1, 1);
    if (load) {
      box(LINE, -5, -2, 4, 4);
      box(load, -4, -1, 2, 2);
    }
  },
};

/** Wie viele Fahrzeuge je Stufe, ihr Abstand in Kacheln und, bei Schwärmen, der Versatz zur Seite in Pixeln. */
const TRAIN = {
  aurora: { count: [1, 2, 3], gap: 0.62 },
  kael: { count: [1, 2, 3], gap: 0.66 },
  ferron: { count: [1, 3, 5], gap: 0.5, side: 5 },
  vanta: { count: [2, 3, 5], gap: 0.55 },
};

/** Länge eines ganzen Zugs in Kacheln. */
export const trainLength = (look, lvl) => (TRAIN[look].count[lvl - 1] - 1) * TRAIN[look].gap;

/**
 * Ein Zug. place(back): Stelle back Kacheln hinter der Spitze als { x, y, dir } am Bildschirm oder null,
 * solange dieses Fahrzeug noch im Gebäude steckt.
 */
export function drawTrain(ctx, look, { lvl, load, frame }, place, tile) {
  const { count, gap, side = 0 } = TRAIN[look];
  // Weit weg nur Punkte, sonst wäre der Zug breiter als die Straße.
  const far = tile < 12;
  for (let n = count[lvl - 1] - 1; n >= 0; n--) {
    const at = place(n * gap);
    if (!at) continue;
    if (far) {
      ctx.fillStyle = LINE;
      ctx.fillRect(at.x - 2, at.y - 2, 4, 4);
      ctx.fillStyle = load ?? '#dbe4f0';
      ctx.fillRect(at.x - 1, at.y - 1, 2, 2);
      continue;
    }
    const u = tile / 16;
    const swing = side ? (n ? (n % 2 ? side : -side) : 0) + (((frame >> 2) + n) % 2) : 0;
    const [dx, dy] = at.dir;
    CAR[look](pen(ctx, { x: at.x + (dy ? swing * u : 0), y: at.y + (dx ? swing * u : 0) }, at.dir, u), n, { load, lvl, frame });
  }
}
