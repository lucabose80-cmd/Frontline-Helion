// Wie jede Fraktion angreift: Straßenturm, Geschütz im Außenposten und Wachen, je mit eigenem Bild.
// Nur Anzeige, die Stärke rechnet game/raiders.js. Harte Pixel, keine weichen Verläufe.
//
// Jeder Angriff ist { cycle (Bilder zu 1/10 s), draw(ctx, shot) }. shot: { from, to (Bildschirm), u
// (Grafik-Pixel), beat (0 bis cycle - 1), power (Ausbaustufe 0 bis 2), heat (0 bis 1, je länger er
// schon auf dasselbe Rudel schießt) }. impact: das Bild, in dem ein einzelner Schlag trifft.

const LINE = '#04060b';

const box = (ctx, color, x, y, w, h = w) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.ceil(w), Math.ceil(h));
};

const mix = (a, b, share) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });

/** Eine Linie aus Klötzchen vom Anteil begin bis end. shift(t) verschiebt quer zur Richtung. */
function ray(ctx, color, from, to, size, begin = 0, end = 1, shift = () => 0) {
  const length = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
  const [nx, ny] = [-(to.y - from.y) / length, (to.x - from.x) / length];
  for (let d = begin * length; d <= end * length; d += size) {
    const p = mix(from, to, d / length);
    const s = shift(d / length);
    box(ctx, color, p.x + nx * s, p.y + ny * s, size + 1);
  }
}

/** Klötzchen im Kreis um eine Stelle. */
function ring(ctx, color, at, radius, size, count, turn = 0) {
  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * Math.PI * 2;
    box(ctx, color, at.x + Math.cos(angle) * radius, at.y + Math.sin(angle) * radius, size);
  }
}

/** Vierzackiger Stern. */
function star(ctx, at, size, u, colors) {
  colors.forEach((color, n) => {
    const s = size - n * 2 * u;
    if (s <= 0) return;
    box(ctx, color, at.x, at.y, s * 2, Math.max(u, (3 - n) * u));
    box(ctx, color, at.x, at.y, Math.max(u, (3 - n) * u), s * 2);
  });
}

/** Explosion mit Erde und Rauch, age ab 0, etwa sechs Bilder lang. */
function boom(ctx, at, age, u, size) {
  if (age < 2) {
    box(ctx, age ? '#ffe45c' : '#ffffff', at.x, at.y, size * 2 * u, size * u);
    box(ctx, age ? '#ffe45c' : '#ffffff', at.x, at.y, size * u, size * 2 * u);
  } else {
    ring(ctx, '#5a5260', { x: at.x, y: at.y - age * u }, size * 0.7 * u, 4 * u, 6, age);
    box(ctx, '#ff7a1a', at.x, at.y, Math.max(u, (size - age) * u));
  }
  ring(ctx, '#ff7a1a', at, (size * 0.6 + age * 1.6) * u, 2 * u, 9, 0.4);
  ring(ctx, '#8a7a5c', { x: at.x, y: at.y + u }, (size * 0.9 + age * 2) * u, u + 1, 7, 1);
}

/** Kleine Kampfdrohne von Ferron. */
function drone(ctx, x, y, u, beat) {
  box(ctx, LINE, x, y, 7 * u, 5 * u);
  box(ctx, '#b9a58a', x, y, 5 * u, 3 * u);
  box(ctx, '#ff4040', x, y, 2 * u, u);
  box(ctx, beat % 2 ? '#dbe4f0' : '#6f604c', x - 4 * u, y - 2 * u, 3 * u, u);
  box(ctx, beat % 2 ? '#6f604c' : '#dbe4f0', x + 4 * u, y - 2 * u, 3 * u, u);
}

/** Höhe eines Wurfs in Pixeln. */
const lob = (from, to, share) => Math.sin(share * Math.PI) * Math.max(24, Math.hypot(to.x - from.x, to.y - from.y) * 0.35);

/** Ein Dorn fährt unter at aus dem Boden, blitzt violett auf und versinkt wieder. age: 0 bis 9. */
function thorn(ctx, at, u, age, size) {
  const height = size * ([0.5, 1, 1, 1, 0.9, 0.7, 0.5, 0.3, 0.15][age] ?? 0);
  const foot = at.y + 6 * u;
  for (let h = 0; h < height; h += 2) {
    const w = Math.max(1, (1 - h / height) * size * 0.32);
    box(ctx, '#0b0714', at.x, foot - h * u, (w + 2) * u, 2 * u + 1);
    box(ctx, '#8d5fd6', at.x + w * 0.2 * u, foot - h * u, w * 0.6 * u, 2 * u + 1);
  }
  if (age > 0 && age < 4) star(ctx, { x: at.x, y: at.y - 3 * u }, (size * 0.75 - age * 2) * u, u, ['#8d5fd6', '#f0e4ff']);
  ring(ctx, '#3d2f63', { x: at.x, y: foot }, (4 + age * 2) * u, 3 * u, 7, 0.5);
}

const TOWER = {
  // Ein stehender Strahl. Er bleibt am Ziel und wird mit jeder Kachel dicker und heller.
  aurora: {
    cycle: 24,
    draw(ctx, { from, to, u, beat, power, heat }) {
      const wide = (1.5 + power * 0.5 + heat * 3 + (beat % 2) * 0.5) * u;
      ray(ctx, '#4fe3ff55', from, to, wide * 2.2);
      ray(ctx, '#4fe3ff', from, to, wide * 1.3);
      ray(ctx, heat > 0.4 ? '#ffffff' : '#c8f7ff', from, to, Math.max(u, wide * 0.6));
      ring(ctx, '#4fe3ff', from, (9 - (beat % 6)) * u, u + 1, 6 + power * 2, beat * 0.5);
      star(ctx, from, (4 + heat * 3) * u, u, ['#4fe3ff', '#ffffff']);
      star(ctx, to, (5 + heat * 4 + (beat % 3)) * u, u, ['#4fe3ff', '#ffffff']);
      ring(ctx, '#c8f7ff', to, (3 + ((beat * 2) % 9)) * u, 2 * u, 8, beat);
    },
  },
  // Drohnen schwärmen aus, umkreisen das Ziel und stechen mit roten Funken zu.
  ferron: {
    cycle: 34,
    draw(ctx, { from, to, u, beat, power }) {
      const count = 3 + power;
      for (let i = 0; i < count; i++) {
        const out = Math.min(1, Math.max(0, (beat - i) / 8));
        const back = Math.min(1, Math.max(0, (beat - 25) / 8));
        const angle = (i / count) * Math.PI * 2 + beat * 0.45;
        const near = { x: to.x + Math.cos(angle) * 13 * u, y: to.y + Math.sin(angle) * 8 * u - 5 * u };
        const p = mix(from, near, out * (1 - back));
        const sway = Math.sin((beat + i * 4) * 0.7) * 5 * u * (out < 1 || back > 0 ? 1 : 0);
        if (out === 1 && !back && (beat + i * 2) % 5 < 2) {
          ray(ctx, '#ff4040', p, to, u + 1);
          box(ctx, '#ffd0a0', to.x + ((i * 5) % 7 - 3) * u, to.y + ((i * 3) % 5 - 2) * u, 3 * u);
        }
        drone(ctx, p.x, p.y + sway, u, beat + i);
      }
    },
  },
  // Lange nichts, nur ein Auge. Dann fährt unter dem Ziel ein Dorn aus dem Boden und schlägt einmal zu.
  vanta: {
    cycle: 28, impact: 13,
    draw(ctx, { from, to, u, beat, power }) {
      if (beat < 12) {
        const open = beat < 3 ? 1 : beat < 8 ? 2 : 3;
        box(ctx, '#ffd34d', from.x, from.y + 6 * u, 6 * u, open * u);
        box(ctx, '#05030a', from.x, from.y + 6 * u, u, open * u);
        if (beat > 6) ring(ctx, '#3d2f63', { x: to.x, y: to.y + 4 * u }, (14 - beat) * u, 2 * u, 7, beat * 0.4);
      } else if (beat < 22) thorn(ctx, to, u, beat - 12, 20 + power * 5);
    },
  },
  // Schweres Rohr: Mündungsfeuer, eine Granate im hohen Bogen, dann ein großer Einschlag.
  kael: {
    cycle: 26, impact: 13,
    draw(ctx, { from, to, u, beat, power }) {
      if (beat < 3) {
        star(ctx, { x: from.x, y: from.y - 2 * u }, (9 - beat * 2) * u, u, ['#ff7a1a', '#ffe45c', '#ffffff']);
      }
      if (beat < 8) ring(ctx, '#7b8499', { x: from.x, y: from.y - beat * 2 * u }, (2 + beat) * u, 3 * u, 4, beat);
      if (beat >= 1 && beat < 13) {
        for (let k = 3; k >= 0; k--) {
          const share = Math.max(0, (beat - 1 - k * 0.7) / 12);
          const p = mix(from, to, share);
          const y = p.y - lob(from, to, share);
          if (k) box(ctx, '#8a93a3', p.x, y, (4 - k) * u);
          else {
            box(ctx, LINE, p.x, y, 6 * u);
            box(ctx, '#ff9a2e', p.x, y, 4 * u);
          }
        }
      } else if (beat >= 13 && beat < 21) boom(ctx, to, beat - 13, u, 8 + power * 3);
    },
  },
};

// Das Geschütz greift in derselben Art an wie der Straßenturm, aber mit eigenem Bild.
const TURRET = {
  // Drei dünne Strahlen, die sich am Ziel treffen und mit der Zeit zusammenwachsen.
  aurora: {
    cycle: 24,
    draw(ctx, { from, to, u, beat, power, heat }) {
      const wide = (1 + power * 0.4 + heat * 1.6) * u;
      const spread = (3 - heat * 1.5) * u;
      for (const side of [-1, 0, 1]) {
        const shift = (t) => side * spread * Math.sin(t * Math.PI) + Math.sin(t * 9 - beat) * side * u;
        ray(ctx, '#4fe3ff', from, to, wide * 1.5, 0, 1, shift);
        ray(ctx, '#ffffff', from, to, Math.max(1, wide * 0.6), 0, 1, shift);
      }
      // Lichtknoten laufen nach vorn.
      for (let i = 0; i < 3; i++) star(ctx, mix(from, to, ((beat + i * 8) % 24) / 24), 3 * u, u, ['#c8f7ff', '#ffffff']);
      star(ctx, from, 4 * u, u, ['#4fe3ff', '#ffffff']);
      star(ctx, to, (6 + heat * 4 + (beat % 3)) * u, u, ['#4fe3ff', '#ffffff']);
    },
  },
  // Stoßdrohnen fliegen in einer Kette durchs Ziel und in weitem Bogen zurück.
  ferron: {
    cycle: 24,
    draw(ctx, { from, to, u, beat, power }) {
      const count = 4 + power;
      const side = Math.hypot(to.x - from.x, to.y - from.y) * 0.35;
      for (let i = 0; i < count; i++) {
        const share = ((beat + (i * 24) / count) % 24) / 24;
        const out = share < 0.5;
        const p = mix(from, to, out ? share * 2 : 2 - share * 2);
        const wide = Math.sin(share * Math.PI * 2) * side * 0.5;
        const [x, y] = [p.x + wide, p.y - Math.abs(wide) * 0.6];
        if (share > 0.42 && share < 0.58) {
          ray(ctx, '#ff4040', { x, y }, to, 2 * u);
          ring(ctx, '#ffd0a0', to, (share - 0.4) * 50 * u, 2 * u, 6, i);
        }
        if (out) box(ctx, '#ff6a4a', x - (to.x > from.x ? 5 : -5) * u, y, 3 * u, 2 * u);
        drone(ctx, x, y, u, beat + i);
      }
    },
  },
  // Dornen brechen nacheinander aus dem Boden, der letzte und größte unter dem Ziel.
  vanta: {
    cycle: 26, impact: 13,
    draw(ctx, { from, to, u, beat, power }) {
      if (beat < 5) box(ctx, '#ffd34d', from.x, from.y, 5 * u, (beat > 2 ? 2 : 1) * u);
      for (let i = 1; i <= 4; i++) {
        const age = beat - 4 - i * 2;
        if (age >= 0 && age < 9) thorn(ctx, mix(from, to, i / 4), u, age, i === 4 ? 18 + power * 4 : 6 + i * 2);
      }
    },
  },
  // Zwei Rohre feuern kurz nacheinander Granaten, Hülsen fliegen heraus.
  kael: {
    cycle: 24, impact: 9,
    draw(ctx, { from, to, u, beat, power }) {
      for (const [i, side] of [-1, 1].entries()) {
        const age = beat - i * 4;
        const mouth = { x: from.x + side * 3 * u, y: from.y };
        const hit = { x: to.x + side * 5 * u, y: to.y + side * 2 * u };
        if (age < 0) continue;
        if (age < 3) {
          star(ctx, mouth, (7 - age * 2) * u, u, ['#ff7a1a', '#ffe45c', '#ffffff']);
          ring(ctx, '#7b8499', { x: mouth.x, y: mouth.y - age * 2 * u }, (2 + age) * u, 3 * u, 4, age);
        }
        if (age < 6) box(ctx, '#ffd34d', mouth.x + side * (4 + age * 2) * u, mouth.y + (age * age - 5) * u * 0.7, 3 * u, 2 * u);
        if (age < 9) {
          for (let k = 2; k >= 0; k--) {
            const share = Math.max(0, (age - k * 0.7) / 9);
            const p = mix(mouth, hit, share);
            box(ctx, k ? '#8a93a3' : '#ff9a2e', p.x, p.y - lob(mouth, hit, share) * 0.6, (k ? 3 - k : 4) * u);
          }
        } else if (age < 15) boom(ctx, hit, age - 9, u, 6 + power * 2);
      }
    },
  },
};

const GUARD = {
  // Lichtklinge: zwei schnelle Hiebe über Kreuz, dann ein Stich.
  aurora: {
    cycle: 14,
    draw(ctx, { from, to, u, beat }) {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const swing = beat < 5 ? -1.1 + beat * 0.55 : beat < 10 ? 1.1 - (beat - 5) * 0.55 : 0;
      const reach = beat < 10 ? 13 : 13 + Math.min(3, beat - 9) * 3;
      const tip = { x: from.x + Math.cos(angle + swing) * reach * u, y: from.y + Math.sin(angle + swing) * reach * u };
      ray(ctx, '#4fe3ff', from, tip, 3 * u);
      ray(ctx, '#ffffff', from, tip, u);
      // Der Schweif der Klinge.
      if (beat < 10) {
        for (let i = 1; i < 5; i++) {
          const turn = angle + swing - (beat < 5 ? 1 : -1) * i * 0.18;
          box(ctx, i < 3 ? '#c8f7ff' : '#4fe3ff', from.x + Math.cos(turn) * reach * u, from.y + Math.sin(turn) * reach * u, 2 * u);
        }
      }
      if ([2, 7, 11].includes(beat)) star(ctx, to, 6 * u, u, ['#4fe3ff', '#ffffff']);
    },
  },
  // Lichtbogen: rote Blitze springen über.
  ferron: {
    cycle: 9,
    draw(ctx, { from, to, u, beat }) {
      if (beat > 4) return;
      // Zickzack: zwischen den Knicken gerade, an beiden Enden ohne Versatz.
      const knee = (k) => (k <= 0 || k >= 6 ? 0 : (k % 2 ? 1 : -1) * (2 + ((k * 5 + beat * 3) % 4)) * u);
      const jag = (t) => knee(Math.floor(t * 6)) + (knee(Math.floor(t * 6) + 1) - knee(Math.floor(t * 6))) * ((t * 6) % 1);
      ray(ctx, '#ff4040', from, to, 2 * u, 0, 1, jag);
      ray(ctx, '#ffd0a0', from, to, u, 0, 1, jag);
      ring(ctx, '#ff6a4a', to, (2 + beat) * u, 2 * u, 5, beat);
    },
  },
  // Verschwindet in Rauch und schlägt neben dem Ziel mit der Klinge zu (place in drawBattle).
  vanta: {
    cycle: 20, impact: 11,
    place: (beat) => (beat < 6 ? 'home' : beat < 8 ? 'gone' : beat < 15 ? 'foe' : beat < 17 ? 'gone' : 'home'),
    draw(ctx, { from, to, u, beat }) {
      if (beat >= 6 && beat < 9) ring(ctx, '#3d2f63', from, (beat - 4) * 2 * u, 3 * u, 6, beat);
      if (beat >= 9 && beat < 14) {
        const turn = (beat - 9) * 0.7 - 1.4;
        for (let i = 0; i < 6; i++) {
          const angle = turn + i * 0.22;
          box(ctx, i > 3 ? '#ffffff' : '#b18cff', to.x + Math.cos(angle) * 9 * u, to.y + Math.sin(angle) * 9 * u, 2 * u);
        }
      }
      if (beat >= 15 && beat < 18) ring(ctx, '#3d2f63', to, (beat - 13) * 2 * u, 3 * u, 6, beat);
    },
  },
  // Hinter einem schweren Schild: Feuerstoß aus drei Kugeln über den Rand, danach laden sie nach.
  kael: {
    cycle: 13,
    draw(ctx, { from, to, u, beat }) {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const at = { x: from.x + Math.cos(angle) * 6 * u, y: from.y + Math.sin(angle) * 4 * u + u };
      box(ctx, LINE, at.x, at.y, 7 * u, 12 * u);
      box(ctx, '#7a8947', at.x, at.y, 5 * u, 10 * u);
      box(ctx, '#ff9a2e', at.x, at.y - 2 * u, 5 * u, 2 * u);
      // Treffer prallen am Schild ab.
      if (beat > 8 && beat < 11) star(ctx, { x: at.x + Math.cos(angle) * 4 * u, y: at.y + 2 * u }, 4 * u, u, ['#a6e34a', '#ffffff']);
      for (let i = 0; i < 3; i++) {
        const age = beat - i * 2;
        const mouth = { x: at.x, y: at.y - 6 * u };
        if (age === 0) star(ctx, mouth, 4 * u, u, ['#ff9a2e', '#ffffff']);
        else if (age > 0 && age < 4) {
          const p = mix(mouth, to, age / 4);
          box(ctx, '#ffe45c', p.x, p.y, 3 * u, 2 * u);
        } else if (age === 4) ring(ctx, '#ff9a2e', to, 4 * u, 2 * u, 5, i);
      }
    },
  },
};

export const ATTACKS = { tower: TOWER, turret: TURRET, guard: GUARD };

/** Rückstoß in Grafik-Pixeln, weg vom Ziel. */
export const recoil = (look, kind, beat) => {
  if (look !== 'kael') return 0;
  if (kind === 'tower') return [3, 3, 2, 1][beat] ?? 0;
  return [2, 1, 0, 0, 2, 1][beat] ?? 0;
};
