import { CHARGE_CAP, GLOW_MS, STREAK_BONUS } from '../../game/balance.js';
import { BUILDINGS, roleOf } from '../../game/buildings.js';
import { activeCoil, buildingStatuses, coilCapacity, coolingPartners, effectOf, isBoosting, isBursting, streakBonus } from '../../game/economy.js';
import { homeFighters, isSurging } from '../../game/homeguard.js';
import { arrivalIn } from '../../game/people.js';
import { hatchBlocker, isSwarm } from '../../game/swarm.js';
import { homePlot } from '../../game/sight.js';
import { paintGuard } from '../figures/guard.js';
import { figureSprite, paintFigure } from '../figures/sprites.js';
import { box, drone, LINE, lob, mix, pool, ray, ring, star } from './strokes.js';

// Was man einem Gebäude der eigenen Basis ansieht: dass es läuft, dass seine Wirkung gerade greift und
// dass etwas ausgelöst wurde. Reine Anzeige. Neue Wirkungen bekommen hier immer auch ein Bild.

const NEAR = 12; // Kachelgröße, ab der Gebäude nah gezeichnet werden (wie in drawWorld)

/** Farben der Kraft je Fraktion: [Schein, Farbe, Kern]. */
const POWER = {
  aurora: ['#1f74a6', '#4fe3ff', '#ffffff'],
  ferron: ['#8e2433', '#ff5a3c', '#ffe9a0'],
  vanta: ['#4f2f8a', '#b18cff', '#f0e4ff'],
  kael: ['#a8541a', '#ffb454', '#fff6b0'],
};

/** Dampf oder Rauch der Schmelzen, von frisch nach verweht. */
const SMOKE = {
  aurora: ['#dfeaf6', '#9fb4cc', '#5f7090'],
  ferron: ['#ff8a5a', '#7a5a4c', '#40363a'],
  vanta: ['#b18cff', '#5a4390', '#2d2348'],
  kael: ['#a3a79c', '#6a6e66', '#3c403b'],
};

/** Zündung verstärkt diese Gebäude. */
export const BOOSTED = ['drill', 'smelter', 'recycler', 'hydro'];

/** Steigender Rauch über einer Stelle. strong: dichter und höher. */
function smoke(ctx, colors, x, y, u, frame, strong = false) {
  const life = strong ? 18 : 24;
  const count = strong ? 4 : 2;
  for (let i = 0; i < count; i++) {
    const age = ((frame + (i * life) / count) % life) / life;
    const r = (1.5 + age * (strong ? 4 : 2.5)) * u;
    ctx.globalAlpha = 0.8 * (1 - age);
    pool(ctx, colors[Math.min(2, Math.floor(age * 3))], { x: x + Math.sin(age * 5 + i) * 2 * u, y: y - age * (strong ? 20 : 13) * u }, r, r * 0.8, u);
  }
  ctx.globalAlpha = 1;
}

/** Teilchen, die über dem Gebäude aufsteigen und verlöschen. */
function rise(ctx, colors, { left, top, w, h }, u, frame, count, size = 1.5) {
  for (let i = 0; i < count; i++) {
    const age = ((frame * 0.7 + i * 7) % 20) / 20;
    ctx.globalAlpha = 1 - age * age;
    box(ctx, colors[i % colors.length], left + w * (0.12 + ((i * 0.37) % 0.78)), top + h * 0.75 - age * (h * 0.6 + 8 * u), size * u);
  }
  ctx.globalAlpha = 1;
}

/** Laufender Betrieb je Aufgabe, bewusst klein: So sieht man, was steht und was läuft. box: Rahmen am Bildschirm. */
/** So lange (ms) sieht man eine frisch geschlüpfte Drohne. */
export const BIRTH_MS = 4500;

/** Letzter gesehener Bestand des Schwarms, damit jedes Schlüpfen auffällt. Nur Anzeige. */
let born = null;

function watchBirth(state) {
  if (!isSwarm(state)) return;
  const fresh = born?.seed === state.seed && state.people.staff > born.staff;
  born = { seed: state.seed, staff: state.people.staff, at: fresh ? Date.now() : born?.seed === state.seed ? born.at : null };
}

/** Millisekunden seit dem letzten Schlüpfen, null ohne frisches. */
const birthAge = () => (born?.at && Date.now() - born.at < BIRTH_MS ? Date.now() - born.at : null);

/** "+1" in Pixelschrift, 32 je Kachel. */
function plusOne(ctx, x, y, v) {
  const cells = [[0, 2, 5, 1], [2, 0, 1, 5], [8, 0, 2, 5], [7, 1, 1, 1], [7, 5, 4, 1]];
  for (const [dx, dy, w, h] of cells) {
    ctx.fillStyle = LINE;
    ctx.fillRect(x + (dx - 6) * v, y + (dy - 1) * v, (w + 2) * v, (h + 2) * v);
  }
  ctx.fillStyle = '#ffe9a0';
  for (const [dx, dy, w, h] of cells) ctx.fillRect(x + (dx - 5) * v, y + dy * v, w * v, h * v);
}

/** Torbogen mit der Unterkante bei base, halbe Breite und Höhe in feinen Pixeln. */
function arch(ctx, color, x, base, rx, height, v) {
  ctx.fillStyle = color;
  for (let row = 0; row < height; row++) {
    const over = Math.max(0, row - (height - rx));
    const half = Math.round(rx * Math.sqrt(1 - (over / (rx + 0.5)) ** 2));
    ctx.fillRect(x - half * v, base - (row + 1) * v, (2 * half + 1) * v, v);
  }
}

/** Zeile für Zeile gefülltes Ei, rx/ry in feinen Pixeln. */
function egg(ctx, color, x, y, rx, ry, v) {
  ctx.fillStyle = color;
  for (let row = -ry; row <= ry; row++) {
    const half = Math.round(rx * Math.sqrt(1 - (row / (ry + 0.5)) ** 2) * (row < 0 ? 0.85 + 0.15 * (1 + row / ry) : 1));
    ctx.fillRect(x - half * v, y + row * v, (2 * half + 1) * v, v);
  }
}

/**
 * Brut im Drohnenstock, 32 Pixel je Kachel: Am Eingang wächst ein Kokon, kurz vor dem Schlüpfen reißt er.
 * Dann platzt er, die neue Drohne (dieselbe Figur wie in der Basis) steigt heraus und landet vor dem Stock.
 */
function brood(ctx, { left, top, w, h }, u, frame, share, growing) {
  const v = u / 2;
  const x = Math.round(left + w / 2);
  const base = Math.round(top + h * 0.86);
  const age = birthAge();
  // Die Brutkammer: eine Höhle im Stock mit Rand aus Schalenringen, immer offen.
  arch(ctx, '#3a2f26', x, base + v, 11, 18, v);
  arch(ctx, '#d0bd9c', x, base, 10, 17, v);
  arch(ctx, '#6f604c', x + v, base, 9, 16, v);
  arch(ctx, '#1b1012', x, base, 8, 15, v);
  if (age !== null) {
    const t = age / BIRTH_MS;
    // Schalenstücke fliegen auseinander.
    if (age < 900) {
      const out = age / 900;
      // Die Höhle glüht nach.
      ctx.globalAlpha = 0.8 * (1 - out);
      arch(ctx, '#ff5a3c', x, base, 8, 15, v);
      ctx.globalAlpha = 1 - out * out;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * (0.05 + (i / 8) * 0.9);
        const r = (6 + out * (16 + (i % 3) * 5)) * v;
        const at = { x: x + Math.cos(a) * r, y: base - 8 * v + Math.sin(a) * r + out * out * 20 * v };
        box(ctx, LINE, at.x, at.y, 4 * v, 4 * v);
        box(ctx, i % 2 ? '#d9c7a4' : '#b9a58a', at.x, at.y, 2 * v, 2 * v);
      }
      ctx.globalAlpha = 1;
    }
    // Aufsteigen, schweben, vor dem Stock landen.
    const rise = t < 0.35 ? t / 0.35 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    const down = t > 0.6 ? (t - 0.6) / 0.4 : 0;
    const y = base - rise * 26 * v + down * 10 * v + Math.round(Math.sin(frame * 0.6)) * v;
    ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
    paintFigure(ctx, figureSprite('ferron', `walk${frame % 4}`, false, 'resident'), x + down * 14 * v, y, u);
    ctx.globalAlpha = 1;
    if (age < 2200) plusOne(ctx, x + 20 * v, base - (24 + (age / 2200) * 14) * v, v);
  }
  if (!growing || (age !== null && age < 1200)) return;
  const rx = Math.round(2 + share * 3);
  const ry = Math.round(3 + share * 4);
  const beat = Math.sin(frame * (0.25 + share * 0.5));
  const cy = base - (ry + 1) * v;
  // Wackelt kurz vor dem Schlüpfen.
  const cx = x + (share > 0.85 ? Math.round(Math.sin(frame * 2.1)) * v : 0);
  // Der Schein bleibt in der Höhle.
  ctx.globalAlpha = 0.25 + share * 0.3 + beat * 0.05;
  arch(ctx, '#ff5a3c', x, base, 7, 14, v);
  ctx.globalAlpha = 1;
  egg(ctx, LINE, cx, cy, rx + 1, ry + 1, v);
  egg(ctx, '#6f604c', cx, cy, rx, ry, v);
  egg(ctx, '#a8957a', cx - v, cy - v, rx - 1, ry - 1, v);
  egg(ctx, beat > 0 ? '#ff5a3c' : '#c4383f', cx, cy + v, Math.round(rx * 0.5), Math.round(ry * 0.5), v);
  if (share > 0.8) {
    // Risse in der Schale.
    ctx.fillStyle = '#ffe9a0';
    for (const [dx, dy] of [[0, -ry], [1, -ry + 1], [0, -ry + 2], [1, -ry + 3], [-rx + 1, 0], [-rx + 2, 1]]) ctx.fillRect(cx + dx * v, cy + dy * v, v, v);
  }
  // Waben-Streben vor dem Kokon halten ihn in der Höhle.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#6f604c' : '#8d7c62';
      ctx.fillRect(x + side * (8 - i) * v, base - (2 + i) * v, v, 2 * v);
    }
  }
}

const RUN = {
  smelter(ctx, area, u, frame, faction, big) {
    for (const share of big ? [0.18, 0.82] : [0.3]) smoke(ctx, SMOKE[faction], area.left + area.w * share, area.top + 2 * u, u, frame + share * 20);
  },
  // Splitter springen aus dem Bohrloch.
  drill(ctx, { left, top, w, h }, u, frame) {
    for (let i = 0; i < 3; i++) {
      const age = (frame + i * 4) % 12;
      if (age > 6) continue;
      const side = i - 1 || 0.4;
      box(ctx, i % 2 ? '#d9a8ff' : '#8a7a5c', left + w / 2 + side * age * 1.1 * u, top + h * 0.82 - (age * 2.2 - age * age * 0.34) * u, 1.5 * u);
    }
  },
  recycler(ctx, { left, top, w, h }, u, frame) {
    const age = frame % 16;
    if (age < 7) box(ctx, '#8fd0ff', left + w * 0.5, top + h * 0.45 + age * 0.9 * u, 1.5 * u, 2 * u);
    else if (age < 11) ring(ctx, '#8fd0ff', { x: left + w * 0.5, y: top + h * 0.88 }, (age - 6) * u, u, 6);
  },
  hydro: (ctx, area, u, frame) => rise(ctx, ['#7ddc6f', '#c4f5a0'], area, u, frame * 0.6, 2),
  reactor(ctx, area, u, frame, faction, big) {
    CORE[faction](ctx, coreOf(area, big), u, frame, area);
  },
};

/** Wo im Bild der Kern sitzt: Im breiten Kraftwerk links, sonst in der Mitte. */
const coreOf = ({ left, top, w, h }, big) => ({ x: left + w * (big ? 0.33 : 0.5), y: top + h * 0.53 });

/** Weicher Schein um eine Stelle, share 0 bis 1 durchsichtig. */
function halo(ctx, color, at, r, u, share) {
  ctx.globalAlpha = share;
  pool(ctx, color, at, r, r * 0.8, u);
  ctx.globalAlpha = 1;
}

/** Der laufende Reaktor, je Fraktion eine eigene Art. at: Mitte des Kerns. */
const CORE = {
  // Lichtkäfig: Zwei schräge Bahnen, auf denen helle Teilchen mit Schweif kreisen, der Kern atmet.
  aurora(ctx, at, u, frame) {
    halo(ctx, '#4fe3ff', at, (6 + Math.sin(frame * 0.2) * 1.5) * u, u, 0.35);
    for (const [n, tilt] of [0.6, -0.6].entries()) {
      for (let i = 0; i < 2; i++) {
        for (let tail = 3; tail >= 0; tail--) {
          const turn = frame * (n ? -0.16 : 0.16) + i * Math.PI - (n ? -tail : tail) * 0.22;
          const [ox, oy] = [Math.cos(turn) * 11 * u, Math.sin(turn) * 4 * u];
          ctx.globalAlpha = 1 - tail * 0.25;
          box(ctx, tail ? '#4fe3ff' : '#ffffff', at.x + ox * Math.cos(tilt) - oy * Math.sin(tilt), at.y + ox * Math.sin(tilt) + oy * Math.cos(tilt), (tail ? 1.5 : 2.5) * u);
        }
      }
    }
    ctx.globalAlpha = 1;
  },
  // Lebende Wabe: Der Kern schlägt wie ein Herz, die Zellen ringsum leuchten reihum auf, Glut steigt auf.
  ferron(ctx, at, u, frame, area) {
    const beat = frame % 16;
    const thump = beat < 3 || (beat >= 5 && beat < 8);
    halo(ctx, '#ff5a3c', at, (thump ? 8 : 5) * u, u, thump ? 0.55 : 0.25);
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * Math.PI * 2;
      const lit = (Math.floor(frame / 2) + 6 - i) % 6;
      const cell = { x: at.x + Math.cos(turn) * 9 * u, y: at.y + Math.sin(turn) * 8 * u };
      box(ctx, LINE, cell.x, cell.y, 4 * u, 4 * u);
      box(ctx, ['#ffe9a0', '#ff8a3c', '#8e2433'][Math.min(2, lit)], cell.x, cell.y, 2.5 * u, 2.5 * u);
    }
    rise(ctx, ['#ff5a3c', '#ffe9a0'], area, u, frame, 3, 1.2);
  },
  // Dunkelmeiler: Schatten strudelt von außen in den Kern, der gelbe Riss flackert.
  vanta(ctx, at, u, frame) {
    for (let i = 0; i < 9; i++) {
      const age = ((frame + i * 3.4) % 30) / 30;
      const far = (1 - age) * 14 * u;
      const turn = i * 2.4 + age * 4;
      ctx.globalAlpha = Math.min(1, age * 2.5);
      box(ctx, ['#2d1f52', '#8a4fd0', '#b18cff'][i % 3], at.x + Math.cos(turn) * far, at.y + Math.sin(turn) * far * 0.7, (3.5 - age * 2) * u);
    }
    ctx.globalAlpha = 1;
    if (frame % 11 < 2 || frame % 17 === 5) {
      box(ctx, '#ffe45c', at.x, at.y - u, u, 9 * u);
      star(ctx, { x: at.x, y: at.y - 6 * u }, 3 * u, u, ['#c98a12', '#ffe45c']);
    }
  },
  // Feldreaktor: Ventile blasen abwechselnd Dampf zur Seite, obenauf kreist ein Warnlicht.
  kael(ctx, at, u, frame, area) {
    for (const side of [-1, 1]) {
      const age = (frame + (side > 0 ? 12 : 0)) % 24;
      if (age > 9) continue;
      for (let i = 0; i < 4; i++) {
        const far = (age + i * 1.6) * u;
        ctx.globalAlpha = Math.max(0, 0.9 - (age + i * 2) / 16);
        box(ctx, i % 2 ? '#dfe3da' : '#a3a79c', at.x + side * (8 * u + far), at.y + 3 * u - (i % 2) * 1.5 * u - age * 0.4 * u, (2 + age * 0.35) * u);
      }
    }
    ctx.globalAlpha = 1;
    const lamp = { x: at.x, y: area.top + 3 * u };
    box(ctx, LINE, lamp.x, lamp.y, 6 * u, 5 * u);
    box(ctx, '#ff9a2e', lamp.x, lamp.y, 4 * u, 3 * u);
    const sweep = Math.sin(frame * 0.3);
    halo(ctx, '#ffb454', { x: lamp.x + sweep * 7 * u, y: lamp.y }, (2 + Math.abs(sweep) * 3) * u, u, 0.6);
    box(ctx, '#fff6b0', lamp.x + sweep * 1.5 * u, lamp.y, 1.5 * u);
  },
};

/** Wie die Kraft vom Kraftwerk zu einem Gebäude kommt: nie als Strich, sondern als etwas, das unterwegs ist. */
const LINK = {
  // Lichtwürfel springen in flachen Bögen hinüber und ziehen ein Nachbild.
  aurora(ctx, from, to, u, frame) {
    for (let i = 0; i < 3; i++) {
      for (let tail = 2; tail >= 0; tail--) {
        const t = (frame * 0.045 + i / 3 - tail * 0.035 + 1) % 1;
        const at = mix(from, to, t);
        const y = at.y - lob(from, to, t) * 0.6;
        ctx.globalAlpha = 1 - tail * 0.35;
        box(ctx, '#4fe3ff', at.x, y, (4 - tail) * u);
        if (!tail) box(ctx, '#ffffff', at.x, y, 2 * u);
      }
    }
    ctx.globalAlpha = 1;
  },
  // Drohnen tragen glühende Zellen hinüber.
  ferron(ctx, from, to, u, frame) {
    for (let i = 0; i < 3; i++) {
      const t = (frame * 0.035 + i / 3) % 1;
      const at = mix(from, to, t);
      const y = at.y - lob(from, to, t) * 0.4 - 4 * u + Math.sin(frame * 0.6 + i * 2) * u;
      drone(ctx, at.x, y, u, frame + i);
      box(ctx, LINE, at.x, y + 4 * u, 4 * u);
      box(ctx, (frame + i) % 4 < 2 ? '#ffe9a0' : '#ff5a3c', at.x, y + 4 * u, 2.5 * u);
    }
  },
  // Schatten mit violetten Augen huschen am Boden entlang.
  vanta(ctx, from, to, u, frame) {
    const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [nx, ny] = [-(to.y - from.y) / long, (to.x - from.x) / long];
    for (let i = 0; i < 4; i++) {
      const t = (frame * 0.03 + i / 4) % 1;
      const at = mix(from, to, t);
      const swerve = Math.sin(t * 11 + i * 2) * 4 * u;
      const here = { x: at.x + nx * swerve, y: at.y + ny * swerve };
      halo(ctx, '#2d1f52', here, 4.5 * u, u, 0.85 * Math.min(1, 6 * t * (1 - t) + 0.2));
      for (const eye of [-1, 1]) box(ctx, '#d9c2ff', here.x + eye * 1.2 * u, here.y - u, u);
    }
  },
  // Akkufässer rollen auf einer Spur aus Bodenplatten.
  kael(ctx, from, to, u, frame) {
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    for (let far = 0; far < long; far += 7 * u) {
      const at = mix(from, to, far / long);
      box(ctx, '#3c403b', at.x, at.y + 2 * u, 3 * u, 1.5 * u);
    }
    for (let i = 0; i < 3; i++) {
      const at = mix(from, to, (frame * 0.035 + i / 3) % 1);
      const bump = (frame + i) % 4 < 2 ? u : 0;
      box(ctx, LINE, at.x, at.y - bump, 6 * u, 7 * u);
      box(ctx, '#a3adbb', at.x, at.y - bump, 4 * u, 5 * u);
      box(ctx, '#ffb454', at.x, at.y - bump, 4 * u, 2 * u);
      box(ctx, '#fff6b0', at.x - u, at.y - bump - 1.5 * u, u);
    }
  },
};

/** Funken an den Ecken eines Gebäudes, das gerade mehr leistet. */
function sparkle(ctx, { left, top, w, h }, u, frame, [, color, core], count = 2) {
  for (let i = 0; i < count; i++) {
    const beat = (frame + i * 5) % 10;
    if (beat > 4) continue;
    const n = Math.floor((frame + i * 5) / 10) + i * 3;
    star(ctx, { x: left + w * ((n * 0.37) % 1), y: top + h * ((n * 0.61) % 1) }, (3.5 - Math.abs(beat - 2)) * u, u, [color, core]);
  }
}

/** Leuchtende Ecken statt eines Rahmens: Dieses Gebäude wird verstärkt. */
function corners(ctx, color, { left, top, w, h }, u, frame) {
  const out = frame % 10 < 5 ? 1 : 2;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const [x, y] = [left + sx * w + (sx ? out : -out) * u, top + sy * h + (sy ? out : -out) * u];
    box(ctx, color, x + (sx ? -2 : 2) * u, y, 5 * u, 1.5 * u);
    box(ctx, color, x, y + (sy ? -2 : 2) * u, 1.5 * u, 5 * u);
  }
}

/** Eigene Wirkung der Kombi-Gebäude (merge in factions.js), solange sie greift. info: Zahlen aus dem Spielstand. */
const EFFECTS = {
  // Aurora, Dachgärten: Blätter wehen herab, ein Falter kreist.
  thrift(ctx, { left, top, w, h }, u, frame) {
    for (let i = 0; i < 6; i++) {
      const age = ((frame * 0.5 + i * 6) % 34) / 34;
      box(ctx, i % 3 ? '#7ddc6f' : '#ffb3d9', left + w * ((i * 0.29) % 1) + Math.sin(age * 9 + i) * 3 * u, top + h * (age * 0.95), 1.5 * u);
    }
    const turn = frame * 0.09;
    const [x, y] = [left + w * (0.5 + Math.cos(turn) * 0.42), top + h * (0.4 + Math.sin(turn * 1.7) * 0.25)];
    box(ctx, '#ffffff', x, y, (frame % 4 < 2 ? 4 : 2) * u, 2 * u);
    box(ctx, LINE, x, y, u, 2 * u);
  },
  // Ferron, Schichtbetrieb: Drohnen kreisen um den Bau, bei Bauarbeiten doppelt so viele und schneller.
  shifts(ctx, { left, top, w, h }, u, frame, { busy }) {
    const count = busy ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const turn = frame * (busy ? 0.12 : 0.05) + (i / count) * Math.PI * 2;
      drone(ctx, left + w / 2 + Math.cos(turn) * (w / 2 + 3 * u), top + h / 2 + Math.sin(turn) * (h / 2 + 2 * u), u, frame + i);
    }
  },
  // Vanta, Unterschlupf: Vermummte kommen aus dem Dunkeln, solange noch Platz ist.
  welcome(ctx, { left, top, w, h }, u, frame, { arriving, faction }) {
    box(ctx, frame % 14 < 10 ? '#ffb454' : '#c47a2e', left + w / 2, top + h - 5 * u, 3 * u, 4 * u);
    if (!arriving) return;
    for (const [i, side] of [-1, 1].entries()) {
      const t = ((frame + i * 25) % 50) / 50;
      const image = figureSprite(faction, `walk${frame % 4}`, side > 0, i ? 'resident2' : 'resident');
      ctx.globalAlpha = Math.min(1, t * 3, (1 - t) * 5);
      const x = left + w / 2 + side * (1 - t) * (w / 2 + 14 * u);
      paintFigure(ctx, image, x, top + h + 4 * u, u);
    }
    ctx.globalAlpha = 1;
  },
  // Kael, Miliz: zwei Bewaffnete gehen vor dem Haus Streife, darüber weht die Fahne.
  militia(ctx, { left, top, w, h }, u, frame, { faction }) {
    box(ctx, LINE, left + w / 2, top - 3 * u, 2 * u, 14 * u);
    for (let i = 0; i < 4; i++) box(ctx, i % 2 ? '#ff9a2e' : '#ffc46a', left + w / 2 + (2 + i * 2) * u, top - 7 * u + Math.sin(frame * 0.4 - i) * u, 2 * u, 5 * u);
    for (const n of [0, 1]) {
      const t = ((frame * 0.6 + n * 40) % 80) / 40;
      paintGuard(ctx, faction, `walk${(frame + n) % 4}`, t > 1, { x: left + w * (t < 1 ? t : 2 - t), y: top + h + 4 * u }, u);
    }
  },
  // Kael, Serienbetrieb: je Stufe eine Flamme mehr auf dem Dach.
  streak(ctx, { left, top, w }, u, frame, { steps }) {
    for (let i = 0; i < steps; i++) {
      const at = { x: left + w * (0.42 + i * 0.16), y: top + 2 * u };
      const high = (5 + ((frame + i * 3) % 4)) * u;
      box(ctx, '#ff7a1a', at.x, at.y - high / 2, 4 * u, high);
      box(ctx, '#ffe45c', at.x, at.y - high / 3, 2 * u, high * 0.6);
    }
  },
  // Aurora, Stoßbetrieb: Lichtsäulen schießen aus den Öfen.
  burst(ctx, area, u, frame, { bursting }) {
    if (!bursting) return;
    for (const share of [0.18, 0.82]) {
      const x = area.left + area.w * share;
      const high = (16 + (frame % 4) * 2) * u;
      ctx.globalAlpha = 0.5;
      box(ctx, '#4fe3ff', x, area.top - high / 2 + 4 * u, 6 * u, high);
      ctx.globalAlpha = 1;
      box(ctx, '#ffffff', x, area.top - high / 2 + 4 * u, 2 * u, high);
    }
    corners(ctx, '#4fe3ff', area, u, frame);
    rise(ctx, ['#ffe45c', '#ffffff', '#4fe3ff'], area, u, frame * 2, 8);
  },
  // Vanta, angezapfter Strom: Fremde Energie kriecht von außen heran.
  tapped(ctx, { left, top, w, h }, u, frame, { running }) {
    if (!running) return;
    const middle = { x: left + w / 2, y: top + h * 0.7 };
    for (const [dx, dy] of [[-1, 0.4], [1, 0.1]]) LINK.vanta(ctx, { x: middle.x + dx * (w / 2 + 14 * u), y: middle.y + dy * 12 * u }, middle, u, frame + dx * 9);
  },
  // Ferron, Nachglühen: Je mehr Glut, desto mehr Funken. Läuft sie nur noch damit, pulsiert alles rot.
  afterglow(ctx, area, u, frame, { glow, glowing }) {
    rise(ctx, ['#ff5a3c', '#ffb454'], area, u, frame, Math.ceil(glow * 6));
    if (glowing) {
      ctx.globalAlpha = 0.14 + 0.12 * Math.sin(frame * 0.35);
      box(ctx, '#ff4a1a', area.left + area.w / 2, area.top + area.h / 2, area.w, area.h);
      ctx.globalAlpha = 1;
      corners(ctx, '#ff5a3c', area, u, frame);
    }
  },
  // Kael, Doppelspeicher: zwei Lampen auf dem Dach, eine je volle Ladung.
  double(ctx, { left, top, w }, u, frame, { charges }) {
    for (const n of [0, 1]) {
      const lit = charges >= n + 1 - 1e-6;
      const at = { x: left + w / 2 + (n ? 5 : -5) * u, y: top - 2 * u };
      box(ctx, LINE, at.x, at.y, 7 * u, 6 * u);
      box(ctx, lit ? '#ffb454' : '#4a4f45', at.x, at.y, 5 * u, 4 * u);
      if (lit) box(ctx, frame % 12 < 8 ? '#fff6b0' : '#ffb454', at.x, at.y, 2 * u);
    }
  },
  // Aurora, Überspannung: Ringe aus Licht heben sich vom Kraftwerk, solange die Zündung läuft.
  surge(ctx, { left, top, w, h }, u, frame, { boosting }) {
    if (!boosting) return;
    for (const n of [0, 1]) {
      const age = ((frame + n * 8) % 16) / 16;
      ctx.globalAlpha = 1 - age;
      for (let i = 0; i < 20; i++) {
        const turn = (i / 20) * Math.PI * 2;
        box(ctx, i % 2 ? '#ffffff' : '#4fe3ff', left + w / 2 + Math.cos(turn) * w * 0.45, top + h * 0.6 - age * 22 * u + Math.sin(turn) * h * 0.18, 2 * u);
      }
    }
    ctx.globalAlpha = 1;
  },
  // Ferron, Selbstzünder: Die Zündlampe blinkt immer schneller, je voller der Speicher ist.
  auto(ctx, { left, top, w }, u, frame, { charges, boosting }) {
    const pause = Math.max(3, Math.round(24 * (1 - Math.min(1, charges))));
    const on = boosting || frame % pause < Math.max(2, pause / 3);
    box(ctx, LINE, left + w / 2, top - u, 7 * u, 5 * u);
    box(ctx, on ? '#ff4040' : '#5a2a2a', left + w / 2, top - u, 5 * u, 3 * u);
    if (on) star(ctx, { x: left + w / 2, y: top - u }, 5 * u, u, ['#ff4040', '#ffe9a0']);
  },
  // Vanta, Abzweigung: Ist der Speicher voll, wachsen Kristallsplitter aus dem Überschuss.
  siphon(ctx, area, u, frame, { charges }) {
    if (charges < 1 - 1e-6) return;
    for (let i = 0; i < 4; i++) {
      const age = ((frame + i * 9) % 36) / 36;
      const at = { x: area.left + area.w * (0.2 + i * 0.2), y: area.top + area.h * 0.4 - age * 18 * u };
      ctx.globalAlpha = 1 - age;
      box(ctx, '#8a4fd0', at.x, at.y, 3 * u, 5 * u);
      box(ctx, '#f0d9ff', at.x - u, at.y - u, u, 3 * u);
    }
    ctx.globalAlpha = 1;
  },
};

/** Die Ladung der Spule, je Fraktion eine eigene Anzeige. share: 0 bis 1. */
const CHARGE = {
  // Ein Kranz aus Lichtpunkten schließt sich, voll steigen Funken auf.
  aurora(ctx, area, u, frame, share) {
    const middle = { x: area.left + area.w / 2, y: area.top + area.h / 2 };
    const lit = Math.ceil(share * 14);
    for (let i = 0; i < 14; i++) {
      const turn = (i / 14) * Math.PI * 2 - Math.PI / 2;
      const on = i < lit;
      const flash = on && Math.floor(frame / 2) % 14 === i;
      box(ctx, flash ? '#ffffff' : on ? '#4fe3ff' : '#2b4a63', middle.x + Math.cos(turn) * (area.w / 2 + 2 * u), middle.y + Math.sin(turn) * (area.h / 2 + 2 * u), (on ? 2.5 : 1.5) * u);
    }
    if (share >= 1) rise(ctx, ['#4fe3ff', '#ffffff'], area, u, frame * 1.5, 4);
  },
  // Waben am Sockel füllen sich eine nach der anderen.
  ferron(ctx, area, u, frame, share) {
    const lit = Math.ceil(share * 6);
    for (let i = 0; i < 6; i++) {
      const at = { x: area.left + area.w / 2 + (i - 2.5) * 5 * u, y: area.top + area.h + (i % 2) * 2.5 * u - u };
      box(ctx, LINE, at.x, at.y, 5.5 * u, 4.5 * u);
      box(ctx, i < lit ? (share >= 1 && (frame + i) % 6 < 2 ? '#ffe9a0' : '#ff7a3c') : '#4a2a2a', at.x, at.y, 3.5 * u, 2.5 * u);
    }
  },
  // Dunkle Kristalle wachsen aus dem Boden, je voller desto höher.
  vanta(ctx, area, u, frame, share) {
    for (let i = 0; i < 5; i++) {
      const high = Math.max(0, Math.min(1, share * 5 - i)) * (6 + (i % 2) * 4) * u;
      if (!high) continue;
      const at = { x: area.left + area.w * (0.1 + i * 0.2), y: area.top + area.h + (i % 2) * u };
      box(ctx, LINE, at.x, at.y - high / 2, 5 * u, high + 2 * u);
      box(ctx, '#8a4fd0', at.x, at.y - high / 2, 3 * u, high);
      box(ctx, '#d9c2ff', at.x - u, at.y - high / 2, u, high * 0.8);
      if (share >= 1 && (frame + i * 7) % 20 < 3) star(ctx, { x: at.x, y: at.y - high }, 3 * u, u, ['#b18cff', '#ffffff']);
    }
  },
  // Säule aus Lampen am Rand, oben rot, voll blinkt sie.
  kael(ctx, area, u, frame, share) {
    const lit = share >= 1 && frame % 8 < 3 ? 0 : Math.ceil(share * 6);
    for (let i = 0; i < 6; i++) {
      const at = { x: area.left + area.w + 2 * u, y: area.top + area.h - (i + 0.5) * 4 * u };
      box(ctx, LINE, at.x, at.y, 6 * u, 4 * u);
      box(ctx, i < lit ? (i > 4 ? '#ff5a3c' : '#ffb454') : '#4a4f45', at.x, at.y, 4 * u, 2.5 * u);
    }
  },
};

/** Kalter Dunst zieht von der Pumpe zur Schmelze. */
function cool(ctx, from, to, u, frame) {
  for (let i = 0; i < 4; i++) {
    const t = ((frame * 0.5 + i * 5) % 20) / 20;
    const at = mix(from, to, t);
    ctx.globalAlpha = 0.85 * Math.min(1, 4 * t * (1 - t) + 0.15);
    box(ctx, '#8fd0ff', at.x, at.y - Math.sin(t * Math.PI) * 4 * u, 3 * u);
    box(ctx, '#ffffff', at.x - u / 2, at.y - Math.sin(t * Math.PI) * 4 * u - u / 2, u);
  }
  ctx.globalAlpha = 1;
}

/** So lange (ms) dauert das Hochfahren nach dem Zünden. */
export const IGNITE_MS = 2600;
export const WAVE = 11; // Kacheln je Sekunde, so schnell läuft die Druckwelle

/** Letzte gesehene Zündung, damit man auch eine von selbst ausgelöste sieht. Nur Anzeige. */
let seen = null;

/** Millisekunden seit dem Zünden, null ohne frische Zündung. Beim Laden mitten in einer Zündung blitzt nichts. */
export function ignitionAge(state, now) {
  const fresh = seen?.seed === state.seed && state.boostUntil > seen.until && isBoosting(state);
  if (fresh) seen = { seed: state.seed, until: state.boostUntil, at: now };
  else if (seen?.seed !== state.seed || state.boostUntil < seen.until) seen = { seed: state.seed, until: state.boostUntil, at: null };
  if (seen.at === null) return null;
  const age = now - seen.at;
  return age >= 0 && age < IGNITE_MS ? age : null;
}

const known = new WeakMap();

/** Schalter im Test-Modus: Gebäude ohne Effekte zeigen. */
let still = false;
export const setStillBuildings = (on) => {
  still = on;
};
export const isStillBuildings = () => still;

/** Alles, was die Bilder vom Spielstand wissen müssen, je Stand einmal gerechnet. */
function facts(state) {
  if (!known.has(state)) {
    const coil = activeCoil(state.base);
    known.set(state, {
      statuses: buildingStatuses(state),
      coil,
      charge: coil ? Math.min(1, state.charge / coilCapacity(state, coil)) : 0,
      fighters: isSurging(state) ? new Set(homeFighters(state).map((f) => f.building.id)) : new Set(),
      info: {
        busy: state.base.buildings.some((b) => b.buildEnd !== null) || state.works.length > 0,
        arriving: !isSwarm(state) && arrivalIn(state) !== null,
        breeding: isSwarm(state) && !hatchBlocker(state),
        charges: coil ? state.charge / CHARGE_CAP[coil.lvl] : 0,
        boosting: isBoosting(state),
      },
    });
  }
  return known.get(state);
}

/** Rahmen eines Gebäudes am Bildschirm um seine Mitte. */
const areaAt = (at, { w, h }, tile) => ({ left: at.x - (w * tile) / 2, top: at.y - (h * tile) / 2, w: w * tile, h: h * tile });
const middleOf = (b) => ({ x: b.x + BUILDINGS[b.type].w / 2, y: b.y + BUILDINGS[b.type].h / 2 });

/** Wirkungen aller fertigen Gebäude der eigenen Basis. Im Rückblick und weit weg nichts. */
export function buildingMovers({ state, world, camera, now, faction, replay }) {
  if (camera.tile < NEAR || replay || still) return [];
  const { statuses, coil, charge, fighters, info } = facts(state);
  watchBirth(state);
  const plot = homePlot(state, world);
  const age = ignitionAge(state, now);
  const colors = POWER[faction];
  return state.base.buildings.flatMap((b) => {
    if (b.lvl < 1 || b.merging) return [];
    const def = BUILDINGS[b.type];
    const role = roleOf(b.type);
    const status = statuses.get(b.id);
    const running = status === 'running' || status === 'glow';
    const effect = effectOf(state, b);
    const partners = b.type === 'pump' ? coolingPartners(state.base, 'pump', b.x, b.y).map((id) => state.base.buildings.find((o) => o.id === id)).filter((o) => o.lvl > 0) : [];
    const queued = b.type === 'fabricator' && state.queue.length > 0;
    // Nur ein Stock brütet sichtbar: der erste.
    const brooding = isSwarm(state) && b.type === 'hive' && b === state.base.buildings.find((o) => o.type === 'hive' && o.lvl > 0);
    const breeding = brooding && info.breeding;
    const middle = middleOf(b);
    // Verstärkt wird erst, wenn die Welle nach dem Zünden angekommen ist.
    const source = coil && middleOf(coil);
    const reached = age === null || !source || (age / 1000) * WAVE >= Math.hypot(middle.x - source.x, middle.y - source.y);
    const boosted = info.boosting && reached && running && BOOSTED.includes(role);
    if (!(running && RUN[role]) && !effect && !partners.length && !queued && b !== coil && !boosted && !fighters.has(b.id) && !brooding) return [];
    const own = {
      ...info,
      faction,
      running,
      glowing: status === 'glow',
      bursting: isBursting(b),
      steps: Math.round(streakBonus(b) / STREAK_BONUS),
      glow: Math.min(1, (b.glowMs ?? 0) / GLOW_MS),
    };
    return [{
      x: plot.x + middle.x,
      y: plot.y + middle.y,
      paint(ctx, at, { tile }, frame) {
        const u = tile / 16;
        const beat = frame + b.id * 7;
        const area = areaAt(at, def, tile);
        const place = (o) => ({ x: at.x + (middleOf(o).x - middle.x) * tile, y: at.y + (middleOf(o).y - middle.y) * tile });
        // Gleich nach dem Zünden sieht man alle Leitungen, danach reihum, sonst wird es in großen Basen unruhig.
        const linked = age !== null || (Math.floor(frame / 20) + b.id) % 4 === 0;
        // Während der Zündung läuft alles sichtbar schneller.
        if (running) RUN[role]?.(ctx, area, u, boosted ? beat * 2 : beat, faction, def.w > 2);
        for (const partner of partners) cool(ctx, at, place(partner), u, beat);
        if (queued) sparkle(ctx, area, u, beat, [null, '#ffe45c', '#ffffff']);
        if (boosted) {
          if (linked) LINK[faction](ctx, place(coil), at, u, beat);
          corners(ctx, colors[1], area, u, beat);
          sparkle(ctx, area, u, beat, colors);
        }
        if (fighters.has(b.id) && reached) {
          if (linked) LINK[faction](ctx, place(coil), at, u, beat);
          sparkle(ctx, area, u, beat, colors, 3);
          ring(ctx, colors[1], { x: at.x, y: at.y + area.h * 0.3 }, area.w * 0.6, 1.5 * u, 10, frame * 0.08);
        }
        if (b === coil) {
          if (info.boosting) {
            corners(ctx, colors[1], area, u, frame);
            sparkle(ctx, area, u, frame, colors, 4);
          } else if (charge > 0.02) CHARGE[faction](ctx, area, u, frame, charge);
        }
        if (effect) EFFECTS[effect]?.(ctx, area, u, frame, own);
        if (brooding) brood(ctx, area, u, beat, state.people.hatch, breeding);
      },
    }];
  });
}

/** Der Augenblick des Zündens, über allem anderen: Kraft zieht sich zusammen, Blitz, dann läuft eine Welle durch die Basis. */
export function ignitionMovers({ state, world, camera, now, faction, replay }) {
  if (replay || still) return [];
  const age = ignitionAge(state, now);
  const coil = activeCoil(state.base);
  if (age === null || !coil) return [];
  const plot = homePlot(state, world);
  const { x, y } = middleOf(coil);
  const [shade, color, core] = POWER[faction];
  return [{
    x: plot.x + x,
    y: plot.y + y,
    // Die Welle ist auch zu sehen, wenn das Kraftwerk selbst neben dem Bild steht.
    wide: true,
    paint(ctx, at, { tile }) {
      const u = Math.max(1, tile / 16);
      const t = age / 1000;
      if (t < 0.35) {
        for (let i = 0; i < 14; i++) {
          const far = (0.35 - t) * 9 * tile;
          const turn = i * 0.45 + t * 4;
          box(ctx, i % 2 ? core : color, at.x + Math.cos(turn) * far, at.y + Math.sin(turn) * far, 3 * u);
        }
        return;
      }
      const since = t - 0.35;
      const far = Math.max(tile, since * WAVE * tile);
      const count = Math.min(140, Math.round(far / (2 * u)));
      ctx.globalAlpha = Math.max(0, 1 - since / 2.1);
      ring(ctx, shade, at, far * 0.88, 5 * u, count);
      ring(ctx, color, at, far, 5 * u, count);
      ring(ctx, core, at, far + 2 * u, 2 * u, count);
      ctx.globalAlpha = 1;
      if (since < 0.9) {
        // Säule aus Kraft über dem Kraftwerk
        const wide = (0.9 - since) * tile * 1.3;
        const high = 6 * tile;
        ctx.globalAlpha = 0.45;
        box(ctx, color, at.x, at.y - high / 2, wide * 1.8, high);
        ctx.globalAlpha = 1;
        box(ctx, color, at.x, at.y - high / 2, wide, high);
        box(ctx, core, at.x, at.y - high / 2, wide * 0.5, high);
        star(ctx, at, (0.9 - since) * 3 * tile, u, [color, core]);
      }
    },
  }];
}
