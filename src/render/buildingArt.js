import { BUILDINGS } from '../game/buildings.js';

// Gebäude als im Code gezeichnete Pixelbilder, 16 Grafik-Pixel je Kachel. Platzhalter bis zum
// Grafik-Pilot (Etappe 3). Draufsicht mit leichter Front, Licht von oben links.
// Links und rechts bleiben 2 Pixel frei: Gasse für die Figuren.
// Jedes Gebäude braucht eine eigene Umrissform und Farbe, damit man es ohne Text erkennt.

export const ART_TILE = 16;

const LINE = '#0a0e17';
const WHITE = '#f2f8ff';
const LIGHT = '#c3cfdf';
const STEEL = '#8595ad';
const DARK = '#55637d';
const DEEP = '#2f3b54';
const WINDOW = '#ffe9a0';
const GOLD = '#ffd34d';

/** Kern der Überladungsspule in Grafik-Pixeln. drawBase füllt ihn von unten mit der Ladung. */
export const COIL_CORE = { x: 6, y: 6, w: 4, h: 19 };
/** Wo welches Gebäude seine Ladung zeigt. Im Plasmakraftwerk steht die Spule rechts. */
export const CHARGE_CORES = { coil: COIL_CORE, plasmaplant: { x: 37, y: 6, w: 4, h: 19 } };

/** Sammelt Rechtecke [Farbe, x, y, Breite, Höhe]. */
function brush(ops) {
  const p = (color, x, y, w = 1, h = 1) => ops.push([color, x, y, w, h]);
  /** Körper mit Kontur, heller Dachkante, Dach und dunkler Front (front Pixel hoch). */
  const box = (x, y, w, h, front, roof = STEEL, edge = LIGHT, wall = DARK) => {
    p(LINE, x, y, w, h);
    p(roof, x + 1, y + 1, w - 2, h - front - 2);
    p(edge, x + 1, y + 1, w - 2, 1);
    p(edge, x + 1, y + 1, 1, h - front - 2);
    p(wall, x + 1, y + h - front - 1, w - 2, front);
  };
  /** Gefüllter Kreis um die Pixelecke (cx, cy). */
  const disc = (color, cx, cy, r) => {
    for (let y = -Math.ceil(r); y < r; y++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - (y + 0.5) * (y + 0.5))));
      if (half) p(color, cx - half, cy + y, half * 2, 1);
    }
  };
  return { p, box, disc };
}

const ART = {
  // Breite Plattform mit leuchtender Kuppel in der Fraktionsfarbe.
  core({ p, box, disc }, accent, look) {
    if (look === 0) {
      box(4, 9, 24, 22, 6);
      disc(LINE, 16, 17, 8);
      disc(DARK, 16, 17, 7);
      disc(accent, 16, 17, 5);
      disc(WHITE, 15, 15, 1.5);
      p(LINE, 13, 25, 6, 6);
      p(WINDOW, 14, 26, 4, 4);
      for (const x of [7, 23]) p(accent, x, 27, 2, 1);
      return;
    }
    const edge = look === 3 ? GOLD : LIGHT;
    box(2, 3, 28, 28, 6, STEEL, edge);
    if (look === 1) for (const x of [4, 25]) for (const y of [6, 19]) p(DEEP, x, y, 3, 3);
    disc(LINE, 16, 14, 10);
    disc(look === 3 ? GOLD : DARK, 16, 14, 9);
    disc(accent, 16, 14, look === 3 ? 8 : 7);
    if (look > 1) disc('#a8f1ff', 16, 14, 5);
    disc(WHITE, look > 1 ? 16 : 14, look > 1 ? 14 : 11, look === 3 ? 3.5 : 2.5);
    if (look > 1) {
      // Vier Ecktürme mit Fenstern
      for (const x of [2, 23]) {
        for (const y of [2, 17]) {
          box(x, y, 7, 11, 6, look === 3 ? WHITE : STEEL, edge);
          p(accent, x + 2, y + 2, 3, 2);
          for (const wx of [x + 2, x + 4]) p(WINDOW, wx, y + 6, 1, 3);
        }
      }
    }
    p(LINE, 15, 1, 2, 4);
    p(accent, 15, 0, 2, 2);
    if (look === 3) {
      // Lichtstrahl aus der Kuppel
      p(accent, 14, 0, 4, 11);
      p(WHITE, 15, 0, 2, 14);
    }
    p(LINE, 12, 25, 8, 6);
    p(WINDOW, 13, 26, 6, 4);
    for (const x of [5, 8, 22, 25]) p(accent, x, 29, 2, 1);
  },

  // Leitstand: achteckiger Bunker mit Radarschüssel und Antenne.
  command({ p, box, disc }, accent) {
    box(2, 8, 28, 23, 8, '#4a5a4e', '#8fa58f', '#2e3a32');
    for (const x of [3, 25]) p(DEEP, x, 9, 4, 4);
    disc(LINE, 13, 16, 8);
    disc(LIGHT, 13, 16, 7);
    disc(STEEL, 14, 17, 5.5);
    disc(accent, 13, 16, 2);
    p(LINE, 22, 1, 4, 16);
    p(LIGHT, 23, 2, 2, 14);
    p(accent, 22, 0, 4, 3);
    p(WHITE, 23, 0, 2, 1);
    for (const x of [6, 10, 19, 23]) p(WINDOW, x, 26, 3, 3);
  },

  // Geschützturm: Sockel mit drehbarer Kuppel und zwei Rohren.
  turret({ p, disc }, accent, look) {
    const heavy = look === 2;
    p(LINE, 2, 8, 12, 8);
    p(DARK, 3, 9, 10, 6);
    p(heavy ? GOLD : LIGHT, 3, 9, 10, 1);
    if (look === 0) {
      p(LINE, 6, 2, 4, 8);
      p(LIGHT, 7, 3, 2, 6);
      p('#ffb454', 7, 3, 2, 1);
      disc(LINE, 8, 11, 4);
      disc(STEEL, 8, 11, 3);
      p(accent, 7, 10, 2, 2);
      return;
    }
    for (const x of heavy ? [3, 7, 11] : [5, 9]) {
      p(LINE, x - 1, 0, 4, 9);
      p(LIGHT, x, 1, 2, 7);
      p(heavy ? accent : '#ffb454', x, 1, 2, heavy ? 3 : 2);
    }
    disc(LINE, 8, 10, heavy ? 6 : 5);
    disc(heavy ? GOLD : STEEL, 8, 10, heavy ? 5 : 4);
    if (heavy) disc(DARK, 8, 10, 4);
    p(accent, 6, 9, 4, heavy ? 3 : 2);
    p(WHITE, 6, heavy ? 9 : 8, 2, 1);
  },

  // Wachstube: flache Kaserne mit Satteldach, Tür und Fahne.
  guard({ p, box }, accent) {
    box(2, 9, 28, 22, 10, '#8a5a3c', '#d39a6a', '#54382a');
    for (let y = 12; y < 20; y += 3) p('#6e4630', 3, y, 26, 1);
    p(LINE, 13, 22, 7, 9);
    p(DEEP, 14, 23, 5, 8);
    p(WINDOW, 17, 26, 1, 2);
    for (const x of [5, 23]) {
      p(LINE, x - 1, 22, 6, 6);
      p(WINDOW, x, 23, 4, 4);
    }
    p(LINE, 6, 0, 3, 12);
    p(LIGHT, 7, 1, 1, 10);
    p(accent, 9, 1, 10, 6);
    p(WHITE, 9, 1, 10, 1);
  },

  // Schmaler, hoher Turm mit vielen hellen Fenstern.
  habitat({ p, box }, accent, look) {
    if (look < 2) {
      const top = look ? 5 : 9;
      box(3, top, 10, 16 - top, look ? 7 : 4, STEEL, LIGHT, '#3f4d68');
      if (look) p(accent, 5, 7, 6, 1);
      for (const x of [4, 10]) p(WINDOW, x, 12, 2, 2);
      if (look) for (const x of [5, 7, 10]) p(WINDOW, x, 9, 1, 2);
      p(LINE, 7, 12, 2, 3);
      p(accent, 7, 13, 2, 2);
      return;
    }
    const top = look === 3;
    box(top ? 2 : 3, top ? 0 : 1, top ? 12 : 10, top ? 16 : 15, 10, STEEL, top ? GOLD : LIGHT, '#3f4d68');
    if (top) {
      // Dachgarten und Lichtbänder an den Kanten
      p('#2f8a5b', 4, 2, 8, 2);
      p('#c4f59a', 5, 2, 2, 1);
      p('#7ddc6f', 9, 3, 2, 1);
      for (const x of [3, 12]) p(accent, x, 5, 1, 10);
    } else p(accent, 5, 3, 6, 1);
    for (const y of [6, 9, 12]) for (const x of top ? [5, 7, 8, 10] : [5, 7, 10]) p(WINDOW, x, y, 1, 2);
    p(LINE, 7, 12, 2, 3);
    p(accent, 7, 13, 2, 2);
  },

  // Gewächshaus: zwei Glasdächer mit grünen Beeten.
  hydro({ p, box }) {
    box(2, 2, 28, 28, 4, '#1f5a40', LIGHT, DARK);
    for (const x of [4, 17]) {
      p(LINE, x, 4, 11, 20);
      p('#2f8a5b', x + 1, 5, 9, 18);
      for (let y = 6; y < 23; y += 4) {
        p('#7ddc6f', x + 1, y, 9, 2);
        for (let i = 0; i < 9; i += 3) p('#c4f59a', x + 1 + i, y);
      }
      p('#d6fff0', x + 2, 5, 1, 18);
      p(LIGHT, x + 5, 5, 1, 18);
    }
    for (const x of [5, 12, 19, 26]) p('#7ddc6f', x, 27, 2, 1);
  },

  // Runder Wassertank mit Rohr.
  recycler({ p, disc }) {
    p(LINE, 2, 11, 12, 4);
    p(DARK, 3, 12, 10, 2);
    disc(LINE, 8, 7, 6);
    disc(LIGHT, 8, 7, 5);
    disc('#1d6fae', 8, 7, 4);
    p('#8fd0ff', 5, 5, 3, 1);
    p('#8fd0ff', 8, 8, 3, 1);
    p(LIGHT, 10, 12, 3, 1);
    p('#55a8ff', 4, 12, 2, 2);
  },

  // Bohrturm auf drei Beinen, violette Kristalle am Fuß.
  drill({ p }, accent, look) {
    p(LINE, 2, 12, 12, 4);
    p('#6b748a', 3, 13, 10, 2);
    const top = look ? 3 : 7;
    // Erst die dunkle Fläche, dann die beiden Streben, sonst zerfällt der Turm in Punkte.
    for (let i = 0; i < 13 - top; i++) {
      const out = Math.floor(i / 2);
      p(LINE, 6 - out, top + i, 4 + 2 * out, 1);
      p(look === 3 ? GOLD : LIGHT, 7 - out, top + i);
      p(look === 3 ? '#c98a12' : STEEL, 8 + out, top + i);
    }
    const head = look > 1 ? 8 : 6;
    p(LINE, 8 - head / 2, top - 3, head, 4);
    p(look === 3 ? GOLD : '#ffb454', 9 - head / 2, top - 2, head - 2, 2);
    p(accent, 9 - head / 2, top - 2, look > 1 ? head - 2 : 1, 1);
    p(look === 3 ? accent : WHITE, 7, top + 1, 1, 12 - top);
    p(look === 3 ? WHITE : DARK, 8, top + 1, 1, 12 - top);
    if (look) p(LIGHT, 5, 8, 6, 1);
    if (look > 1) {
      // Maschinenhaus am Fuß, dahinter ragt der Turm auf
      p(LINE, 2, 9, 12, 7);
      p(look === 3 ? GOLD : LIGHT, 3, 10, 10, 1);
      p(STEEL, 3, 11, 10, 1);
      p(DARK, 3, 12, 10, 3);
      p(LINE, 5, 11, 6, 4);
      p('#8b5cd6', 6, 12, 4, 3);
      p(look === 3 ? WHITE : '#ecd6ff', 7, 12, 2, look === 3 ? 3 : 1);
      for (const x of [3, 12]) p(look === 3 ? accent : WINDOW, x, 12, 1, 2);
      return;
    }
    for (const [x, y] of [[3, 12], [11, 12], [10, 14]].slice(0, look ? 3 : 1)) {
      p('#c58bff', x, y, 2, 2);
      p('#ecd6ff', x, y);
    }
  },

  // Hütte mit zwei Schloten und glühendem Ofenmaul.
  smelter({ p, box }, accent, look) {
    const hall = look ? 8 : 14;
    box(2, hall, 28, 31 - hall, look ? 12 : 10, '#6e5a58', look === 3 ? GOLD : '#a58d86', '#453a42');
    for (const x of [[7], [5, 13], [3, 10, 17], [2, 9, 17, 24]][look]) {
      const y = look ? 1 : 6;
      p(LINE, x, y, 6, 13);
      p('#8d7a78', x + 1, y + 1, 4, 11);
      p('#c2aaa2', x + 1, y + 1, 1, 11);
      p('#ff9a2e', x + 1, y + 1, 4, look > 1 ? 3 : 2);
      p('#ffe45c', x + 2, y + 1, 2, look > 1 ? 2 : 1);
    }
    if (look === 3) {
      // Glühende Rinne quer über das Dach
      p(LINE, 3, 14, 26, 4);
      p('#ff7a1a', 4, 15, 24, 2);
      p('#ffe45c', 6, 15, 20, 1);
    }
    for (const x of [[6], [6], [3, 17], [3, 17]][look]) {
      const small = look === 0;
      p(LINE, x, small ? 23 : 20, 12, small ? 7 : 10);
      p('#b8321f', x + 1, small ? 24 : 21, 10, small ? 6 : 9);
      p('#ff7a1a', x + 2, small ? 26 : 23, 8, small ? 4 : 7);
      p('#ffe45c', x + 4, look === 3 ? 24 : small ? 28 : 26, 4, look === 3 ? 6 : small ? 2 : 4);
      if (look === 3) p(WHITE, x + 5, 27, 2, 3);
    }
    // Fertige Barren
    for (const [x, y] of look > 1 ? [] : [[20, 26], [24, 22], [22, 19]].slice(0, look ? 3 : 1).concat(look ? [[20, 22]] : [])) {
      p(LINE, x - 1, y - 1, 5, 4);
      p(LIGHT, x, y, 3, 2);
      p(WHITE, x, y, 3, 1);
    }
    if (look === 1) p('#ff9a2e', 23, 12, 4, 2);
  },

  // Ring mit gleißendem Plasma und vier Spulen.
  reactor({ p, disc }, accent, look) {
    p(LINE, 2, 3, 28, 28);
    p(DEEP, 3, 4, 26, 26);
    p(look === 3 ? GOLD : DARK, 3, 4, 26, 1);
    if (look === 0) {
      disc(LINE, 16, 17, 9);
      disc(STEEL, 16, 17, 8);
      disc(LINE, 16, 17, 6);
      disc('#c98a12', 16, 17, 5);
      disc('#ffe45c', 16, 17, 3);
      for (const x of [5, 23]) {
        p(LINE, x - 1, 15, 6, 5);
        p(accent, x, 16, 4, 3);
      }
      return;
    }
    disc(LINE, 16, 17, 13);
    disc(look === 3 ? GOLD : LIGHT, 16, 16, 12);
    disc(STEEL, 16, 17, 11);
    disc(LINE, 16, 17, look > 1 ? 9 : 8);
    disc(look === 3 ? accent : '#c98a12', 16, 17, look > 1 ? 8 : 7);
    disc('#ffe45c', 16, 17, look > 1 ? 6 : 5);
    disc(WHITE, 16, 17, look === 3 ? 4.5 : look === 2 ? 3.5 : 2.5);
    for (const [x, y, w, h] of [[13, 3, 6, 6], [13, 25, 6, 6], [3, 14, 6, 6], [23, 14, 6, 6]]) {
      p(LINE, x, y, w, h);
      p(accent, x + 1, y + 1, w - 2, h - 2);
      p(WHITE, x + 1, y + 1, w - 2, 1);
    }
    if (look < 2) return;
    // Kühltürme in den Ecken, auf der letzten Stufe mit Plasmabögen
    for (const x of [2, 22]) {
      for (const y of [1, 22]) {
        p(LINE, x, y, 8, 9);
        p(look === 3 ? GOLD : LIGHT, x + 1, y + 1, 6, 3);
        p(accent, x + 2, y + 2, 4, 1);
        p(DARK, x + 1, y + 4, 6, 4);
        if (look === 3) p(WHITE, x + 3, y + 5, 2, 2);
      }
    }
    if (look === 3) for (const [x, y] of [[10, 10], [11, 11], [21, 10], [20, 11], [10, 23], [11, 22], [21, 23], [20, 22]]) p(WHITE, x, y);
  },

  // Vier Wohntürme, mit Brücken verbunden, Dachgärten obenauf.
  arcology({ p, box, disc }, accent, look) {
    const low = look === 0 ? 5 : 0;
    const edge = look === 3 ? GOLD : LIGHT;
    for (const [x, y] of [[2, 0], [20, 0], [2, 16], [20, 16]]) {
      box(x, y + low, 10, 15 - low, 8 - low, STEEL, edge, '#3f4d68');
      p('#2f8a5b', x + 2, y + low + 2, 6, 3);
      p('#c4f59a', x + 3, y + low + 2, 1, 2);
      if (look) p('#7ddc6f', x + 5, y + 3, 2, 1);
      for (const wx of [x + 2, x + 4, x + 7]) p(WINDOW, wx, y + (look ? 9 : 12), 1, look ? 3 : 2);
      if (look > 1) for (const wx of [x + 1, x + 8]) p(accent, wx, y + 7, 1, 7);
    }
    // Brücken und Atrium
    for (const [x, y, w, h] of look ? [[11, 5, 10, 4], [11, 21, 10, 4], [5, 14, 4, 3], [23, 14, 4, 3]] : [[11, 7, 10, 4], [11, 25, 10, 4], [5, 14, 4, 8], [23, 14, 4, 8]]) {
      p(LINE, x, y, w, h);
      p(accent, x + 1, y + 1, w - 2, h - 2);
    }
    if (look < 2) {
      p(LINE, 12, 11, 8, 9);
      p('#2f8a5b', 13, 12, 6, 7);
      p('#c4f59a', 14, 13, 2, 2);
      p('#7ddc6f', 16, 15, 2, 3);
      return;
    }
    // Gläserne Gartenkuppel über der Mitte
    p(LINE, 9, 13, 14, 12);
    p('#3f4d68', 10, 19, 12, 5);
    for (const x of [11, 14, 17, 20]) p(WINDOW, x, 20, 1, 3);
    for (const [color, less] of [[LINE, 0], [edge, 1], ['#2f8a5b', 2]]) disc(color, 16, 13, (look === 3 ? 9 : 7) - less);
    p('#7ddc6f', 12, 13, 3, 2);
    p('#c4f59a', 17, 10, 2, 3);
    p('#d6fff0', 13, 9, 2, 1);
    if (look === 3) {
      p(LINE, 14, 0, 4, 9);
      p(accent, 15, 0, 2, 8);
      p(WHITE, 15, 0, 1, 8);
    }
  },

  // Zwei Öfen mit gemeinsamer Halle.
  megasmelter({ p, box }) {
    box(2, 9, 60, 22, 11, '#6e5a58', '#a58d86', '#453a42');
    for (const x of [5, 13, 45, 53]) {
      p(LINE, x, 1, 6, 14);
      p('#8d7a78', x + 1, 2, 4, 12);
      p('#c2aaa2', x + 1, 2, 1, 12);
      p('#ff9a2e', x + 1, 2, 4, 2);
      p('#ffe45c', x + 2, 2, 2, 1);
    }
    for (const x of [6, 46]) {
      p(LINE, x, 20, 12, 10);
      p('#b8321f', x + 1, 21, 10, 9);
      p('#ff7a1a', x + 2, 23, 8, 7);
      p('#ffe45c', x + 4, 26, 4, 4);
    }
    // Gemeinsames Förderband mit glühenden Barren
    p(LINE, 19, 4, 26, 24);
    p(STEEL, 20, 5, 24, 22);
    p(LIGHT, 20, 5, 24, 1);
    p(DEEP, 22, 12, 20, 9);
    for (const x of [24, 31, 38]) {
      p('#ff9a2e', x, 14, 4, 5);
      p('#ffe45c', x, 14, 4, 2);
    }
    for (let x = 22; x < 42; x += 4) p(WINDOW, x, 24, 2, 2);
  },

  // Kuppel mit Plasma links, Spulenring rechts, dicke Leitung dazwischen.
  plasmaplant({ p, box, disc }, accent) {
    box(2, 4, 44, 27, 7);
    disc(LINE, 17, 17, 13);
    disc(LIGHT, 17, 16, 12);
    disc(STEEL, 17, 17, 11);
    disc(LINE, 17, 17, 8);
    disc('#c98a12', 17, 17, 7);
    disc('#ffe45c', 17, 17, 5);
    disc(WHITE, 17, 17, 2.5);
    p(LINE, 29, 14, 7, 6);
    p(accent, 29, 15, 7, 4);
    p(WHITE, 29, 15, 7, 1);
    p(LINE, 35, 2, 8, 27);
    p('#1a1230', 37, 6, 4, 19);
    for (const y of [8, 14, 20]) {
      for (const x of [34, 41]) {
        p(LINE, x - 1, y - 1, 5, 5);
        p('#d9803a', x, y, 3, 3);
        p('#ffc27a', x, y, 3, 1);
      }
    }
    p(accent, 37, 3, 4, 2);
  },

  // Kühlrippen auf einem Sockel, dickes oranges Rohr ins Wasser.
  pump({ p }) {
    p(LINE, 2, 2, 12, 8);
    for (let x = 3; x < 13; x += 3) {
      p('#d8f6ff', x, 3, 2, 6);
      p(WHITE, x, 3, 1, 6);
    }
    p(LINE, 3, 9, 10, 3);
    p(STEEL, 4, 10, 8, 1);
    p(LINE, 5, 11, 6, 4);
    p('#ff9a2e', 6, 11, 4, 3);
    p('#ffd08a', 6, 11, 1, 3);
    p('#8fd0ff', 2, 14, 3, 1);
    p('#8fd0ff', 11, 14, 3, 1);
    p('#8fd0ff', 4, 15, 8, 1);
  },

  // Lange Halle mit offenem Druckfeld, Greifarm und halb gedrucktem Bauteil.
  fabricator({ p, box }, accent) {
    box(2, 2, 28, 45, 8, '#2f6f73', '#7fc9c4', '#1f4447');
    // Druckfeld
    p(LINE, 5, 9, 22, 28);
    p('#0d2230', 6, 10, 20, 26);
    for (let y = 13; y < 36; y += 4) p('#1d4a5e', 6, y, 20, 1);
    for (let x = 10; x < 26; x += 5) p('#1d4a5e', x, 10, 1, 26);
    // Bauteil
    p(accent, 11, 24, 10, 8);
    p(WHITE, 11, 24, 10, 1);
    p('#1d4a5e', 14, 27, 4, 3);
    // Greifarm auf Schiene
    p(LINE, 3, 14, 26, 5);
    p(LIGHT, 4, 15, 24, 2);
    p(LINE, 13, 13, 7, 8);
    p('#ffb454', 14, 14, 5, 6);
    p(LINE, 15, 20, 3, 4);
    p(WHITE, 16, 21, 1, 3);
    for (const x of [6, 12, 18, 24]) p(WINDOW, x, 41, 3, 3);
  },

  // Hoher Turm aus Kupferringen um einen Kern.
  coil({ p }, accent) {
    p(LINE, 2, 26, 12, 6);
    p(DARK, 3, 27, 10, 4);
    p(LIGHT, 3, 27, 10, 1);
    p(LINE, 4, 4, 8, 23);
    p('#1a1230', COIL_CORE.x, COIL_CORE.y, COIL_CORE.w, COIL_CORE.h);
    for (const y of [7, 13, 19]) {
      p(LINE, 2, y - 1, 4, 5);
      p(LINE, 10, y - 1, 4, 5);
      for (const x of [3, 10]) {
        p('#d9803a', x, y, 3, 3);
        p('#ffc27a', x, y, 3, 1);
      }
    }
    p(LINE, 5, 0, 6, 5);
    p(accent, 6, 1, 4, 3);
    p(WHITE, 6, 1, 2, 1);
  },

  // Lange Halle mit Rippendach, Rolltor und Kisten.
  depot({ p, box }, accent) {
    box(2, 2, 28, 45, 14, '#7a6a4c', '#c9b27e', '#4d4433');
    for (let y = 7; y < 30; y += 5) {
      p('#5b4f39', 3, y, 26, 1);
      p('#a08c62', 3, y + 1, 26, 1);
    }
    p(LINE, 14, 3, 4, 28);
    p(accent, 15, 4, 2, 26);
    p(LINE, 5, 34, 13, 12);
    for (let y = 35; y < 46; y += 2) {
      p(LIGHT, 6, y, 11, 1);
      p(STEEL, 6, y + 1, 11, 1);
    }
    for (const [x, y] of [[20, 39], [24, 34]]) {
      p(LINE, x - 1, y - 1, 8 - (x === 24 ? 2 : 0), 8);
      p('#d9953f', x, y, x === 24 ? 4 : 6, 6);
      p('#ffd08a', x, y, x === 24 ? 4 : 6, 1);
      p('#8a5a20', x, y + 3, x === 24 ? 4 : 6, 1);
    }
  },
};

/** Rechtecke [Farbe, x, y, Breite, Höhe] eines Gebäudes, null ohne eigenes Bild. */
export function buildingOps(type, accent, look = 1) {
  if (!ART[type]) return null;
  const ops = [];
  ART[type](brush(ops), accent, look);
  return ops;
}

const cache = new Map();

/** Einmal vorgezeichnetes Bild je Typ und Fraktionsfarbe. */
export function buildingSprite(type, accent, look = 1) {
  const key = `${type}/${accent}/${look}`;
  if (!cache.has(key)) {
    const { w, h, letter } = BUILDINGS[type];
    const canvas = document.createElement('canvas');
    canvas.width = w * ART_TILE;
    canvas.height = h * ART_TILE;
    const ctx = canvas.getContext('2d');
    const ops = buildingOps(type, accent, look);
    for (const [color, x, y, width, height] of ops ?? [[DEEP, 2, 1, canvas.width - 4, canvas.height - 2]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    }
    // Noch kein Bild: Kasten mit Buchstabe.
    if (!ops) {
      ctx.fillStyle = WHITE;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(letter, canvas.width / 2, canvas.height / 2);
    }
    cache.set(key, canvas);
  }
  return cache.get(key);
}
