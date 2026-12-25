import { BUILDINGS } from '../game/buildings.js';
import { factionPixels } from './factionArt.js';
import { FACTIONS } from './figures/sprites.js';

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

/** Wo im Bild einer Fraktion die Ladung steht, wenn nicht an derselben Stelle wie bei allen. */
export const chargeCore = (type, look) => (look === 'ferron' && type === 'plasmaplant' ? { x: 35, y: 11, w: 4, h: 16 } : CHARGE_CORES[type]);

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
  core({ p, box, disc }, accent, stage) {
    if (stage === 0) {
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
    const edge = stage === 3 ? GOLD : LIGHT;
    box(2, 3, 28, 28, 6, STEEL, edge);
    if (stage === 1) for (const x of [4, 25]) for (const y of [6, 19]) p(DEEP, x, y, 3, 3);
    disc(LINE, 16, 14, 10);
    disc(stage === 3 ? GOLD : DARK, 16, 14, 9);
    disc(accent, 16, 14, stage === 3 ? 8 : 7);
    if (stage > 1) disc('#a8f1ff', 16, 14, 5);
    disc(WHITE, stage > 1 ? 16 : 14, stage > 1 ? 14 : 11, stage === 3 ? 3.5 : 2.5);
    if (stage > 1) {
      // Vier Ecktürme mit Fenstern
      for (const x of [2, 23]) {
        for (const y of [2, 17]) {
          box(x, y, 7, 11, 6, stage === 3 ? WHITE : STEEL, edge);
          p(accent, x + 2, y + 2, 3, 2);
          for (const wx of [x + 2, x + 4]) p(WINDOW, wx, y + 6, 1, 3);
        }
      }
    }
    p(LINE, 15, 1, 2, 4);
    p(accent, 15, 0, 2, 2);
    if (stage === 3) {
      // Lichtstrahl aus der Kuppel
      p(accent, 14, 0, 4, 11);
      p(WHITE, 15, 0, 2, 14);
    }
    p(LINE, 12, 25, 8, 6);
    p(WINDOW, 13, 26, 6, 4);
    for (const x of [5, 8, 22, 25]) p(accent, x, 29, 2, 1);
  },

  // Leitstand: achteckiger Bunker mit Radarschüssel und Antenne.
  command({ p, box, disc }, accent, stage) {
    const edge = stage === 2 ? GOLD : '#8fa58f';
    if (stage === 0) {
      box(4, 14, 24, 17, 7, '#4a5a4e', edge, '#2e3a32');
      disc(LINE, 12, 18, 5);
      disc(LIGHT, 12, 18, 4);
      disc(accent, 12, 18, 1.5);
    } else {
      box(2, 8, 28, 23, 8, '#4a5a4e', edge, '#2e3a32');
      for (const x of [3, 25]) p(DEEP, x, 9, 4, 4);
      disc(LINE, 13, 16, 8);
      disc(stage === 2 ? GOLD : LIGHT, 13, 16, 7);
      disc(stage === 2 ? LIGHT : STEEL, stage === 2 ? 13 : 14, stage === 2 ? 16 : 17, 5.5);
      disc(accent, 13, 16, stage === 2 ? 3 : 2);
      if (stage === 2) disc(WHITE, 13, 16, 1);
    }
    const top = stage ? 0 : 6;
    p(LINE, 22, top + 1, 4, 16);
    p(LIGHT, 23, top + 2, 2, 14);
    p(accent, 22, top, 4, 3);
    p(WHITE, 23, top, 2, 1);
    if (stage === 2) {
      // Zweite Antenne und Lichtband
      p(LINE, 3, 1, 4, 12);
      p(LIGHT, 4, 2, 2, 10);
      p(accent, 3, 0, 4, 3);
      p(accent, 3, 23, 26, 1);
    }
    for (const x of stage ? [6, 10, 19, 23] : [7, 15, 21]) p(WINDOW, x, 26, 3, 3);
  },

  // Geschützturm: Sockel mit drehbarer Kuppel und zwei Rohren.
  turret({ p, disc }, accent, stage) {
    const heavy = stage === 2;
    p(LINE, 2, 8, 12, 8);
    p(DARK, 3, 9, 10, 6);
    p(heavy ? GOLD : LIGHT, 3, 9, 10, 1);
    if (stage === 0) {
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

  // Prismenturm: schlanke weiße Säule, oben ein Dreieckskristall, der nach allen Seiten strahlt.
  plasma({ p }, accent, stage) {
    const trim = stage === 3 ? GOLD : LIGHT;
    const top = [5, 3, 1, 0][stage];
    const size = [6, 8, 8, 10][stage];
    p(LINE, stage > 1 ? 2 : 3, 12, stage > 1 ? 12 : 10, 4);
    p(DARK, stage > 1 ? 3 : 4, 13, stage > 1 ? 10 : 8, 2);
    p(trim, stage > 1 ? 3 : 4, 13, stage > 1 ? 10 : 8, 1);
    p(LINE, 5, top + 4, 6, 10 - top);
    p(WHITE, 6, top + 4, 2, 9 - top);
    p(STEEL, 8, top + 4, 2, 9 - top);
    if (stage > 0) p(accent, 6, 11, 4, 1);
    if (stage > 1) {
      for (const x of [2, 12]) {
        p(LINE, x, 9, 2, 5);
        p(stage === 3 ? GOLD : accent, x, 9, 2, 2);
      }
    }
    // Der Kristall, Zeile für Zeile breiter
    for (let row = 0; row < size; row++) {
      const half = 1 + Math.floor((row * (size / 2)) / size);
      p(LINE, 8 - half - 1, top + row, half * 2 + 2, 1);
      p(accent, 8 - half, top + row, half * 2, 1);
      p(WHITE, 8 - half, top + row, Math.max(1, half - 1), 1);
    }
    p(LINE, 8 - size / 2 - 1, top + size, size + 2, 1);
    p('#a8f1ff', 8, top + size - 2, 1, 1);
  },

  // Wachstube: gepanzerte Kaserne mit Kuppel, Sichtschlitz, Schleusentür und Standarte.
  guard({ p, box, disc }, accent, stage) {
    const flag = (x, y) => {
      p(LINE, x, y, 3, 12);
      p(LIGHT, x + 1, y + 1, 1, 10);
      p(accent, x + 3, y + 1, stage > 1 ? 6 : 10, 6);
      p(WHITE, x + 3, y + 1, stage > 1 ? 6 : 10, 1);
    };
    const top = stage ? 9 : 15;
    const [left, wide] = stage ? [2, 28] : [4, 24];
    // Die Kuppel sitzt hinter dem Dach, nur ihre obere Hälfte schaut heraus.
    disc(LINE, 17, top + 1, stage ? 8 : 7);
    disc(LIGHT, 17, top + 1, stage ? 7 : 6);
    disc(WHITE, 15, top - 2, 2);
    box(left, top, wide, 31 - top, stage ? 10 : 8, STEEL, stage > 1 ? GOLD : LIGHT, DARK);
    // Leuchtender Sichtschlitz und Fugen der Panzerplatten
    p(LINE, left + 2, top + 2, wide - 4, 4);
    p(accent, left + 3, top + 3, wide - 6, 2);
    p(WHITE, left + 3, top + 3, stage ? 8 : 6, 1);
    for (let x = left + 7; x < left + wide - 2; x += 7) p(DARK, x, top + 7, 1, 31 - top - (stage ? 17 : 15));
    p(LINE, 13, stage ? 22 : 24, 7, stage ? 9 : 7);
    p(DEEP, 14, stage ? 23 : 25, 5, stage ? 8 : 6);
    p(WINDOW, 17, 26, 1, 2);
    if (stage < 2) {
      for (const x of stage ? [5, 23] : [7, 21]) {
        p(LINE, x - 1, stage ? 22 : 24, 6, stage ? 6 : 5);
        p(WINDOW, x, stage ? 23 : 25, 4, stage ? 4 : 3);
      }
      flag(6, stage ? 0 : 6);
      return;
    }
    // Zwei Wachtürme an den Ecken, dazwischen Fahnen
    for (const x of [2, 21]) {
      box(x, 6, 9, 25, 15, STEEL, GOLD, DARK);
      for (const y of [18, 24]) p(WINDOW, x + 3, y, 3, 3);
      for (const wx of [x, x + 3, x + 6]) p(LINE, wx, 4, 2, 3);
    }
    flag(4, 0);
    flag(18, 0);
    if (stage < 3) return;
    // Leuchtendes Tor und Lichtband auf dem Dach
    p(accent, 12, 10, 8, 2);
    p(WHITE, 14, 10, 4, 1);
    p(accent, 14, 23, 5, 1);
    for (const x of [13, 19]) p(GOLD, x, 23, 1, 8);
  },

  // Schmaler, hoher Turm mit vielen hellen Fenstern.
  habitat({ p, box }, accent, stage) {
    if (stage < 2) {
      const top = stage ? 5 : 9;
      box(3, top, 10, 16 - top, stage ? 7 : 4, STEEL, LIGHT, '#3f4d68');
      if (stage) p(accent, 5, 7, 6, 1);
      for (const x of [4, 10]) p(WINDOW, x, 12, 2, 2);
      if (stage) for (const x of [5, 7, 10]) p(WINDOW, x, 9, 1, 2);
      p(LINE, 7, 12, 2, 3);
      p(accent, 7, 13, 2, 2);
      return;
    }
    const top = stage === 3;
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
  hydro({ p, box, disc }, accent, stage) {
    if (stage === 0) {
      // Ein Glashaus, daneben offene Beete
      box(2, 8, 28, 23, 3, '#1b4a37', DARK, DEEP);
      p(LINE, 4, 10, 12, 17);
      p('#2f8a5b', 5, 11, 10, 15);
      for (let y = 12; y < 25; y += 4) p('#7ddc6f', 5, y, 10, 2);
      p('#d6fff0', 6, 11, 1, 15);
      for (let y = 11; y < 26; y += 5) {
        p('#5b4630', 18, y, 10, 3);
        for (let x = 19; x < 28; x += 3) p('#7ddc6f', x, y, 1, 2);
      }
      return;
    }
    box(2, 2, 28, 28, 4, '#1f5a40', stage === 3 ? GOLD : LIGHT, DARK);
    for (const x of [4, 17]) {
      p(LINE, x, 4, 11, 20);
      p('#2f8a5b', x + 1, 5, 9, 18);
      for (let y = 6; y < 23; y += 4) {
        p('#7ddc6f', x + 1, y, 9, 2);
        for (let i = 0; i < 9; i += 3) p(stage > 1 && (i + y) % 2 ? '#ffb454' : '#c4f59a', x + 1 + i, y, 1, stage > 1 ? 2 : 1);
      }
      p('#d6fff0', x + 2, 5, 1, 18);
      p(LIGHT, x + 5, 5, 1, 18);
      // Pflanzenlicht über den Beeten
      if (stage > 1) for (const y of [4, 14]) p(accent, x + 1, y, 9, 1);
    }
    if (stage === 3) {
      disc(LINE, 16, 14, 9);
      disc(GOLD, 16, 14, 8);
      disc('#2f8a5b', 16, 14, 7);
      disc('#7ddc6f', 16, 15, 4.5);
      disc('#c4f59a', 15, 13, 2.5);
      p('#d6fff0', 11, 10, 3, 1);
      p(WHITE, 11, 11, 1, 2);
    }
    for (const x of [5, 12, 19, 26]) p(stage > 1 ? accent : '#7ddc6f', x, 27, 2, 1);
  },

  // Runder Wassertank mit Rohr.
  recycler({ p, disc }, accent, stage) {
    p(LINE, 2, 11, 12, 4);
    p(stage === 3 ? GOLD : DARK, 3, 12, 10, 2);
    const y = stage ? 7 : 8;
    disc(LINE, 8, y, stage ? 6 : 5);
    disc(stage === 3 ? GOLD : LIGHT, 8, y, stage ? 5 : 4);
    disc(stage === 3 ? '#2f9fe0' : '#1d6fae', 8, y, stage ? 4 : 3);
    if (stage < 3) {
      p('#8fd0ff', stage ? 5 : 6, y - 2, stage ? 3 : 2, 1);
      if (stage) p('#8fd0ff', 8, 8, 3, 1);
    } else {
      // Fontäne in der Mitte
      disc('#8fd0ff', 8, 7, 2.5);
      p(WHITE, 7, 6, 2, 2);
    }
    if (stage > 1) {
      // Filtersäulen links und rechts
      for (const x of [2, 11]) {
        p(LINE, x, 4, 3, 10);
        p(accent, x + 1, 5, 1, 7);
        p(WHITE, x + 1, 5);
      }
      return;
    }
    p(LIGHT, 10, 12, 3, 1);
    p('#55a8ff', 4, 12, 2, 2);
  },

  // Bohrturm auf drei Beinen, violette Kristalle am Fuß.
  drill({ p }, accent, stage) {
    p(LINE, 2, 12, 12, 4);
    p('#6b748a', 3, 13, 10, 2);
    const top = stage ? 3 : 7;
    // Erst die dunkle Fläche, dann die beiden Streben, sonst zerfällt der Turm in Punkte.
    for (let i = 0; i < 13 - top; i++) {
      const out = Math.floor(i / 2);
      p(LINE, 6 - out, top + i, 4 + 2 * out, 1);
      p(stage === 3 ? GOLD : LIGHT, 7 - out, top + i);
      p(stage === 3 ? '#c98a12' : STEEL, 8 + out, top + i);
    }
    const head = stage > 1 ? 8 : 6;
    p(LINE, 8 - head / 2, top - 3, head, 4);
    p(stage === 3 ? GOLD : '#ffb454', 9 - head / 2, top - 2, head - 2, 2);
    p(accent, 9 - head / 2, top - 2, stage > 1 ? head - 2 : 1, 1);
    p(stage === 3 ? accent : WHITE, 7, top + 1, 1, 12 - top);
    p(stage === 3 ? WHITE : DARK, 8, top + 1, 1, 12 - top);
    if (stage) p(LIGHT, 5, 8, 6, 1);
    if (stage > 1) {
      // Maschinenhaus am Fuß, dahinter ragt der Turm auf
      p(LINE, 2, 9, 12, 7);
      p(stage === 3 ? GOLD : LIGHT, 3, 10, 10, 1);
      p(STEEL, 3, 11, 10, 1);
      p(DARK, 3, 12, 10, 3);
      p(LINE, 5, 11, 6, 4);
      p('#8b5cd6', 6, 12, 4, 3);
      p(stage === 3 ? WHITE : '#ecd6ff', 7, 12, 2, stage === 3 ? 3 : 1);
      for (const x of [3, 12]) p(stage === 3 ? accent : WINDOW, x, 12, 1, 2);
      return;
    }
    for (const [x, y] of [[3, 12], [11, 12], [10, 14]].slice(0, stage ? 3 : 1)) {
      p('#c58bff', x, y, 2, 2);
      p('#ecd6ff', x, y);
    }
  },

  // Hütte mit zwei Schloten und glühendem Ofenmaul.
  smelter({ p, box }, accent, stage) {
    const hall = stage ? 8 : 14;
    box(2, hall, 28, 31 - hall, stage ? 12 : 10, STEEL, stage === 3 ? GOLD : LIGHT, DARK);
    p(accent, 3, hall + 3, 26, 1);
    for (const x of [[7], [5, 13], [3, 10, 17], [2, 9, 17, 24]][stage]) {
      const y = stage ? 1 : 6;
      p(LINE, x, y, 6, 13);
      p(STEEL, x + 1, y + 1, 4, 11);
      p(WHITE, x + 1, y + 1, 1, 11);
      p('#ff9a2e', x + 1, y + 1, 4, stage > 1 ? 3 : 2);
      p('#ffe45c', x + 2, y + 1, 2, stage > 1 ? 2 : 1);
    }
    if (stage === 3) {
      // Glühende Rinne quer über das Dach
      p(LINE, 3, 14, 26, 4);
      p('#ff7a1a', 4, 15, 24, 2);
      p('#ffe45c', 6, 15, 20, 1);
    }
    for (const x of [[6], [6], [3, 17], [3, 17]][stage]) {
      const small = stage === 0;
      p(LINE, x, small ? 23 : 20, 12, small ? 7 : 10);
      p('#b8321f', x + 1, small ? 24 : 21, 10, small ? 6 : 9);
      p('#ff7a1a', x + 2, small ? 26 : 23, 8, small ? 4 : 7);
      p('#ffe45c', x + 4, stage === 3 ? 24 : small ? 28 : 26, 4, stage === 3 ? 6 : small ? 2 : 4);
      if (stage === 3) p(WHITE, x + 5, 27, 2, 3);
    }
    // Fertige Barren
    for (const [x, y] of stage > 1 ? [] : [[20, 26], [24, 22], [22, 19]].slice(0, stage ? 3 : 1).concat(stage ? [[20, 22]] : [])) {
      p(LINE, x - 1, y - 1, 5, 4);
      p(LIGHT, x, y, 3, 2);
      p(WHITE, x, y, 3, 1);
    }
    if (stage === 1) p('#ff9a2e', 23, 12, 4, 2);
  },

  // Ring mit gleißendem Plasma und vier Spulen.
  reactor({ p, disc }, accent, stage) {
    p(LINE, 2, 3, 28, 28);
    p(DEEP, 3, 4, 26, 26);
    p(stage === 3 ? GOLD : DARK, 3, 4, 26, 1);
    if (stage === 0) {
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
    disc(stage === 3 ? GOLD : LIGHT, 16, 16, 12);
    disc(STEEL, 16, 17, 11);
    disc(LINE, 16, 17, stage > 1 ? 9 : 8);
    disc(stage === 3 ? accent : '#c98a12', 16, 17, stage > 1 ? 8 : 7);
    disc('#ffe45c', 16, 17, stage > 1 ? 6 : 5);
    disc(WHITE, 16, 17, stage === 3 ? 4.5 : stage === 2 ? 3.5 : 2.5);
    for (const [x, y, w, h] of [[13, 3, 6, 6], [13, 25, 6, 6], [3, 14, 6, 6], [23, 14, 6, 6]]) {
      p(LINE, x, y, w, h);
      p(accent, x + 1, y + 1, w - 2, h - 2);
      p(WHITE, x + 1, y + 1, w - 2, 1);
    }
    if (stage < 2) return;
    // Kühltürme in den Ecken, auf der letzten Stufe mit Plasmabögen
    for (const x of [2, 22]) {
      for (const y of [1, 22]) {
        p(LINE, x, y, 8, 9);
        p(stage === 3 ? GOLD : LIGHT, x + 1, y + 1, 6, 3);
        p(accent, x + 2, y + 2, 4, 1);
        p(DARK, x + 1, y + 4, 6, 4);
        if (stage === 3) p(WHITE, x + 3, y + 5, 2, 2);
      }
    }
    if (stage === 3) for (const [x, y] of [[10, 10], [11, 11], [21, 10], [20, 11], [10, 23], [11, 22], [21, 23], [20, 22]]) p(WHITE, x, y);
  },

  // Vier Wohntürme, mit Brücken verbunden, Dachgärten obenauf.
  arcology({ p, box, disc }, accent, stage) {
    const low = stage === 0 ? 5 : 0;
    const edge = stage === 3 ? GOLD : LIGHT;
    for (const [x, y] of [[2, 0], [20, 0], [2, 16], [20, 16]]) {
      box(x, y + low, 10, 15 - low, 8 - low, STEEL, edge, '#3f4d68');
      p('#2f8a5b', x + 2, y + low + 2, 6, 3);
      p('#c4f59a', x + 3, y + low + 2, 1, 2);
      if (stage) p('#7ddc6f', x + 5, y + 3, 2, 1);
      for (const wx of [x + 2, x + 4, x + 7]) p(WINDOW, wx, y + (stage ? 9 : 12), 1, stage ? 3 : 2);
      if (stage > 1) for (const wx of [x + 1, x + 8]) p(accent, wx, y + 7, 1, 7);
    }
    // Brücken und Atrium
    for (const [x, y, w, h] of stage ? [[11, 5, 10, 4], [11, 21, 10, 4], [5, 14, 4, 3], [23, 14, 4, 3]] : [[11, 7, 10, 4], [11, 25, 10, 4], [5, 14, 4, 8], [23, 14, 4, 8]]) {
      p(LINE, x, y, w, h);
      p(accent, x + 1, y + 1, w - 2, h - 2);
    }
    if (stage < 2) {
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
    for (const [color, less] of [[LINE, 0], [edge, 1], ['#2f8a5b', 2]]) disc(color, 16, 13, (stage === 3 ? 9 : 7) - less);
    p('#7ddc6f', 12, 13, 3, 2);
    p('#c4f59a', 17, 10, 2, 3);
    p('#d6fff0', 13, 9, 2, 1);
    if (stage === 3) {
      p(LINE, 14, 0, 4, 9);
      p(accent, 15, 0, 2, 8);
      p(WHITE, 15, 0, 1, 8);
    }
  },

  // Zwei Öfen mit gemeinsamer Halle.
  megasmelter({ p, box }, accent, stage) {
    const hot = stage === 3;
    box(2, stage ? 9 : 13, 60, stage ? 22 : 18, 11, STEEL, hot ? GOLD : LIGHT, DARK);
    p(accent, 3, stage ? 13 : 16, 58, 1);
    for (const x of [[9, 49], [5, 13, 45, 53], [2, 8, 13, 45, 50, 56], [2, 8, 13, 45, 50, 56]][stage]) {
      const y = stage ? 1 : 5;
      p(LINE, x, y, 6, 14);
      p(STEEL, x + 1, y + 1, 4, 12);
      p(WHITE, x + 1, y + 1, 1, 12);
      p('#ff9a2e', x + 1, y + 1, 4, stage > 1 ? 3 : 2);
      p('#ffe45c', x + 2, y + 1, 2, stage > 1 ? 2 : 1);
    }
    for (const x of [6, 46]) {
      p(LINE, x, 20, 12, 10);
      p('#b8321f', x + 1, 21, 10, 9);
      p('#ff7a1a', x + 2, 23, 8, 7);
      p('#ffe45c', x + 4, hot ? 24 : 26, 4, hot ? 6 : 4);
      if (hot) p(WHITE, x + 5, 27, 2, 3);
    }
    // Gemeinsames Förderband mit glühenden Barren
    const top = stage ? 4 : 10;
    p(LINE, 19, top, 26, 28 - top);
    p(STEEL, 20, top + 1, 24, 26 - top);
    p(hot ? GOLD : LIGHT, 20, top + 1, 24, 1);
    p(DEEP, 22, 12, 20, 9);
    for (const x of stage > 1 ? [23, 28, 33, 38] : [24, 31, 38].slice(0, stage ? 3 : 2)) {
      p(hot ? '#ffe45c' : '#ff9a2e', x, 14, 4, 5);
      p(hot ? WHITE : '#ffe45c', x, 14, 4, 2);
    }
    if (stage > 1) {
      // Leitstand über dem Band
      p(LINE, 26, 2, 12, 8);
      p(accent, 27, 3, 10, 3);
      p(WHITE, 27, 3, 10, 1);
      p(DARK, 27, 6, 10, 3);
    }
    if (hot) {
      // Flüssiges Metall läuft von den Öfen zum Band
      for (const x of [6, 45]) {
        p(LINE, x, 15, 13, 4);
        p('#ff7a1a', x, 16, 13, 2);
        p('#ffe45c', x, 16, 13, 1);
      }
    }
    for (let x = 22; x < 42; x += 4) p(WINDOW, x, 24, 2, 2);
  },

  // Kuppel mit Plasma links, Spulenring rechts, dicke Leitung dazwischen.
  plasmaplant({ p, box, disc }, accent, stage) {
    const last = stage === 3;
    box(2, 4, 44, 27, 7, STEEL, last ? GOLD : LIGHT);
    if (stage > 1) {
      // Kühltürme an den Ecken
      for (const x of [2, 24]) {
        for (const y of [1, 22]) {
          p(LINE, x, y, 8, 9);
          p(last ? GOLD : LIGHT, x + 1, y + 1, 6, 3);
          p(accent, x + 2, y + 2, 4, 1);
          p(DARK, x + 1, y + 4, 6, 4);
        }
      }
    }
    const r = stage ? 13 : 10;
    disc(LINE, 17, 17, r);
    disc(last ? GOLD : LIGHT, 17, 16, r - 1);
    disc(STEEL, 17, 17, r - 2);
    disc(LINE, 17, 17, r - (stage > 1 ? 4 : 5));
    disc(last ? accent : '#c98a12', 17, 17, r - (stage > 1 ? 5 : 6));
    disc('#ffe45c', 17, 17, stage > 1 ? 6 : r - 8);
    disc(WHITE, 17, 17, last ? 4.5 : stage === 2 ? 3.5 : stage ? 2.5 : 1);
    p(LINE, 29, 14, 7, 6);
    p(accent, 29, 15, 7, 4);
    p(WHITE, 29, 15, 7, 1);
    p(LINE, 35, 2, 8, 27);
    p('#1a1230', 37, 6, 4, 19);
    for (const y of [[14], [8, 14, 20], [6, 11, 16, 21], [6, 11, 16, 21]][stage]) {
      for (const x of [34, 41]) {
        p(LINE, x - 1, y - 1, 5, 5);
        p(last ? GOLD : '#d9803a', x, y, 3, 3);
        p(last ? WHITE : '#ffc27a', x, y, 3, 1);
      }
    }
    p(accent, 37, 3, 4, 2);
  },

  // Kühlrippen auf einem Sockel, dickes oranges Rohr ins Wasser.
  pump({ p }, accent, stage) {
    const last = stage === 3;
    const top = stage ? 2 : 5;
    p(LINE, stage ? 2 : 4, top, stage ? 12 : 8, 10 - top);
    for (let x = stage ? 3 : 5; x < (stage ? 13 : 11); x += 3) {
      p(last ? accent : '#d8f6ff', x, top + 1, 2, 8 - top);
      p(WHITE, x, top + 1, 1, 8 - top);
    }
    if (stage > 1) {
      // Lüfter obenauf
      p(LINE, 4, 0, 8, 5);
      p(last ? GOLD : LIGHT, 5, 1, 6, 3);
      p(accent, 6, 2, 4, 1);
      p(WHITE, 7, 1, 2, 3);
    }
    p(LINE, 3, 9, 10, 3);
    p(last ? GOLD : STEEL, 4, 10, 8, 1);
    for (const x of stage > 1 ? [3, 8] : [5]) {
      const w = stage > 1 ? 5 : 6;
      p(LINE, x, 11, w, 4);
      p('#ff9a2e', x + 1, 11, w - 2, 3);
      p('#ffd08a', x + 1, 11, 1, 3);
    }
    p('#8fd0ff', 2, 14, 3, 1);
    p('#8fd0ff', 11, 14, 3, 1);
    p('#8fd0ff', 4, 15, 8, 1);
  },

  // Lange Halle mit offenem Druckfeld, Greifarm und halb gedrucktem Bauteil.
  fabricator({ p, box }, accent, stage) {
    const last = stage === 3;
    const top = stage ? 2 : 12;
    box(2, top, 28, 47 - top, 8, '#2f6f73', last ? GOLD : '#7fc9c4', '#1f4447');
    // Druckfeld
    const field = top + 7;
    p(LINE, 5, field, 22, 37 - field);
    p('#0d2230', 6, field + 1, 20, 35 - field);
    for (let y = field + 4; y < 36; y += 4) p('#1d4a5e', 6, y, 20, 1);
    for (let x = 10; x < 26; x += 5) p('#1d4a5e', x, field + 1, 1, 35 - field);
    // Bauteile: erst ein Rohling, am Ende ein fertiges Modul
    for (const [x, y, w, h] of [[[13, 28, 6, 5]], [[11, 24, 10, 8]], [[7, 24, 8, 9], [17, 24, 8, 9]], [[7, 23, 8, 11], [17, 23, 8, 11]]][stage]) {
      p(last ? WHITE : accent, x, y, w, h);
      p(last ? accent : WHITE, x, y, w, last ? 3 : 1);
      if (stage) p(last ? GOLD : '#1d4a5e', x + 3, y + 4, w - 6, 3);
    }
    // Greifarm auf Schiene
    const rail = stage ? 14 : 22;
    p(LINE, 3, rail, 26, 5);
    p(last ? GOLD : LIGHT, 4, rail + 1, 24, 2);
    for (const x of stage > 1 ? [8, 18] : [13]) {
      p(LINE, x, rail - 1, 7, 8);
      p('#ffb454', x + 1, rail, 5, 6);
      p(LINE, x + 2, rail + 6, 3, stage ? 4 : 1);
      if (stage) p(last ? accent : WHITE, x + 3, rail + 7, 1, 3);
    }
    if (stage > 1) for (const x of [3, 27]) for (let y = 6; y < 36; y += 6) p(accent, x, y, 2, 3);
    for (const x of [6, 12, 18, 24]) p(WINDOW, x, 41, 3, 3);
  },

  // Hoher Turm aus Kupferringen um einen Kern.
  coil({ p }, accent, stage) {
    const last = stage === 3;
    p(LINE, 2, 26, 12, 6);
    p(DARK, 3, 27, 10, 4);
    p(last ? GOLD : LIGHT, 3, 27, 10, 1);
    if (stage > 1) for (const x of [4, 7, 10]) p(accent, x, 29, 2, 1);
    p(LINE, 4, 4, 8, 23);
    p('#1a1230', COIL_CORE.x, COIL_CORE.y, COIL_CORE.w, COIL_CORE.h);
    for (const y of [[19], [7, 13, 19], [6, 11, 16, 21], [6, 11, 16, 21]][stage]) {
      p(LINE, 2, y - 1, 4, 5);
      p(LINE, 10, y - 1, 4, 5);
      for (const x of [3, 10]) {
        p(last ? GOLD : '#d9803a', x, y, 3, 3);
        p(last ? WHITE : '#ffc27a', x, y, 3, 1);
      }
    }
    const wide = stage > 1 ? 10 : 6;
    p(LINE, 8 - wide / 2, 0, wide, 5);
    p(accent, 9 - wide / 2, 1, wide - 2, 3);
    p(WHITE, 9 - wide / 2, 1, last ? wide - 2 : 2, 1);
  },

  // Lange Halle mit Rippendach, Rolltor und Kisten.
  depot({ p, box }, accent, stage) {
    const last = stage === 3;
    const crate = (x, y, w = 6) => {
      p(LINE, x - 1, y - 1, w + 2, 8);
      p(LIGHT, x, y, w, 6);
      p(WHITE, x, y, w, 1);
      p(accent, x, y + 3, w, 1);
    };
    if (stage === 0) {
      // Kleiner Schuppen, davor ein offener Hof mit Kisten
      p(LINE, 2, 24, 28, 23);
      p(DEEP, 3, 25, 26, 21);
      box(2, 6, 28, 20, 9, STEEL, LIGHT, DARK);
      for (let y = 10; y < 16; y += 3) p(DARK, 3, y, 26, 1);
      p(LINE, 10, 17, 12, 9);
      for (let y = 18; y < 26; y += 2) p(STEEL, 11, y, 10, 1);
      crate(5, 30);
      crate(14, 36);
      return;
    }
    box(2, 2, 28, 45, 14, STEEL, last ? GOLD : LIGHT, DARK);
    for (let y = 7; y < 30; y += 5) {
      p(DARK, 3, y, 26, 1);
      p(LIGHT, 3, y + 1, 26, 1);
    }
    p(LINE, 14, 3, 4, 28);
    p(accent, 15, 4, 2, 26);
    if (stage > 1) {
      // Tanks auf dem Dach
      for (const x of [5, 20]) {
        for (const y of [6, 18]) {
          p(LINE, x, y, 8, 10);
          p(last ? GOLD : LIGHT, x + 1, y + 1, 6, 3);
          p(STEEL, x + 1, y + 4, 6, 5);
          p(accent, x + 3, y + 2, 2, 6);
        }
      }
    }
    p(LINE, 5, 34, 13, 12);
    for (let y = 35; y < 46; y += 2) {
      p(LIGHT, 6, y, 11, 1);
      p(last ? accent : STEEL, 6, y + 1, 11, 1);
    }
    crate(20, 39);
    crate(24, 34, 4);
    if (last) p(accent, 3, 32, 26, 1);
  },
};

/** Rechtecke [Farbe, x, y, Breite, Höhe] eines Gebäudes, null ohne eigenes Bild. */
export function buildingOps(type, accent, stage = 0) {
  if (!ART[type]) return null;
  const ops = [];
  ART[type](brush(ops), accent, stage);
  return ops;
}

const cache = new Map();

/** Fraktion zur Farbe: Beides gehört fest zusammen, so kennt jede Zeichnung ihre Fraktion. */
export const lookOf = (accent) => Object.keys(FACTIONS).find((id) => FACTIONS[id].accent === accent);

/** Einmal vorgezeichnetes Bild je Typ und Fraktion (über ihre Farbe). */
export function buildingSprite(type, accent, stage = 0) {
  const key = `${type}/${accent}/${stage}`;
  if (!cache.has(key)) {
    const { w, h, letter } = BUILDINGS[type];
    const canvas = document.createElement('canvas');
    canvas.width = w * ART_TILE;
    canvas.height = h * ART_TILE;
    const ctx = canvas.getContext('2d');
    const cells = factionPixels(lookOf(accent), type, stage, canvas.width, canvas.height);
    const ops = cells
      ? cells.flatMap((color, i) => (color ? [[color, i % canvas.width, Math.floor(i / canvas.width), 1, 1]] : []))
      : buildingOps(type, accent, stage);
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
