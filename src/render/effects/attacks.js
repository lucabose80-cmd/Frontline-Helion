// Wie jede Fraktion angreift: Straßenturm, Geschütz im Außenposten und Wachen, je mit eigenem Bild.
// Nur Anzeige, die Stärke rechnet game/raiders.js. Harte Pixel, keine weichen Verläufe.
//
// Jeder Angriff ist { cycle (Bilder zu 1/10 s), draw(ctx, shot) }. shot: { from, to (Bildschirm), u
// (Grafik-Pixel), beat (0 bis cycle - 1), power (Ausbaustufe 0 bis 2), heat (0 bis 1, je länger er
// schon auf dasselbe Rudel schießt), again (Vantas zweiter Schlag) }. impact: das Bild, in dem ein einzelner Schlag trifft.
// over(ctx, shot): was über den Streunern liegt, bekommt kein from.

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

/** Der Punkt far Pixel von from auf to zu, aber nie dahinter. */
function toward(from, to, far) {
  return mix(from, to, Math.min(1, far / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y))));
}

/** Ein Geschoss auf dem Weg: ein kurzer gerader Strich, share ab 0 unterwegs, ab 1 angekommen. */
function bolt(ctx, from, to, share, length, size, [glow, core]) {
  if (share <= 0 || share >= 1) return;
  const tail = Math.max(0, share - length / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)));
  ray(ctx, glow, from, to, size, tail, share);
  ray(ctx, core, from, to, Math.max(1, size / 3), tail, share);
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

/** Gefüllte flache Scheibe aus Zeilen, für Schatten am Boden. */
function pool(ctx, color, at, rx, ry, u) {
  for (let y = -ry; y <= ry; y += u) box(ctx, color, at.x, at.y + y, 2 * rx * Math.sqrt(1 - (y / ry) ** 2), u + 1);
}

/** Ein Dorn, der schräg aus dem Boden steht. lean: so weit ist die Spitze versetzt. */
function spine(ctx, foot, u, height, width, lean) {
  for (let h = 0; h < height; h += 2) {
    const share = h / height;
    const w = Math.max(1, (1 - share) * width);
    const x = foot.x + lean * share * share * u;
    box(ctx, LINE, x, foot.y - h * u, (w + 2) * u, 2 * u + 1);
    box(ctx, '#4b2d7d', x, foot.y - h * u, w * u, 2 * u + 1);
    box(ctx, share > 0.7 ? '#f0e4ff' : '#a878ff', x - w * 0.2 * u, foot.y - h * u, Math.max(1, w * 0.45) * u, 2 * u + 1);
  }
}

// Dornenkranz: Versatz zur Mitte, Höhe, Neigung, Verzögerung in Bildern. Hinten zuerst.
const CROWN = [[-9, -4, 0.6, -7, 1], [9, -4, 0.6, 7, 1], [0, -2, 1, 0, 0], [-15, 1, 0.5, -10, 2], [15, 1, 0.5, 10, 2], [-6, 5, 0.45, -5, 3], [7, 5, 0.45, 5, 3]];
const RISE = [0.45, 1.1, 1, 1, 1, 1, 0.95, 0.9, 0.6, 0.25];

/** Der Schlag aus dem Versteck, am Boden: Ein Riss läuft zum Ziel, darunter öffnet sich ein Schlund. */
function rift(ctx, { from, to, u, beat, power }) {
  const foot = { x: to.x, y: to.y + 6 * u };
  const age = beat - 13;
  if (age < 5) {
    const start = { x: from.x, y: from.y + 10 * u };
    const crooked = (t) => Math.sin(t * 19) * 3 * u * Math.min(1, (1 - t) * 5);
    const reach = Math.min(1, beat / 8);
    ray(ctx, LINE, start, foot, 5 * u, 0, reach, crooked);
    ray(ctx, age < 0 ? '#8d5fd6' : '#4b2d7d', start, foot, 2 * u, 0, reach, crooked);
    if (reach < 1) star(ctx, mix(start, foot, reach), 7 * u, u, ['#a878ff', '#f0e4ff']);
  }
  // Das Auge des Turms flammt auf.
  if (beat < 13) star(ctx, from, (4 + (beat % 4) * 2) * u, u, ['#ffd34d', '#fff0a0']);
  if (beat > 5) {
    const wide = Math.min(1, (beat - 5) / 7) * (age > 9 ? Math.max(0, 1 - (age - 9) / 8) : 1) * (20 + power * 3) * u;
    if (wide > u) {
      pool(ctx, '#8d5fd6', foot, wide + u, wide * 0.42 + u, u);
      pool(ctx, '#0b0714', foot, wide, wide * 0.42, u);
      if (age < 0) for (let i = 0; i < 6; i++) box(ctx, '#ffd34d', foot.x + Math.cos(i * 1.05 + beat * 0.5) * wide * 0.7, foot.y + Math.sin(i * 1.05 + beat * 0.5) * wide * 0.28, 2 * u);
    }
  }
}

/** Danach bricht über den Streunern ein Kranz aus Dornen heraus. */
function eruption(ctx, { to, u, beat, power }) {
  const foot = { x: to.x, y: to.y + 6 * u };
  const age = beat - 13;
  if (age < 0) return;
  for (const [x, y, size, lean, late] of CROWN) {
    const height = (42 + power * 6) * size * (RISE[age - late] ?? 0);
    if (height > 0) spine(ctx, { x: foot.x + x * u, y: foot.y + y * u }, u, height, 12 * Math.sqrt(size), lean);
  }
  if (age < 3) star(ctx, { x: to.x, y: to.y - 4 * u }, (23 - age * 6) * u, 2 * u, ['#a878ff', '#ffffff']);
  // Druckwelle am Boden und Splitter
  if (age < 7) {
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const far = (16 + age * 5) * u;
      box(ctx, age < 3 ? '#f0e4ff' : '#8d5fd6', foot.x + Math.cos(angle) * far, foot.y + Math.sin(angle) * far * 0.42, (age < 4 ? 3 : 2) * u);
    }
  }
  for (let i = 0; i < 12 && age < 15; i++) {
    const side = ((i * 7) % 12) - 5.5;
    const fly = age * (2.2 + ((i * 5) % 7) * 0.3) - age * age * 0.24;
    if (fly > -2) box(ctx, i % 3 ? '#a878ff' : '#f0e4ff', foot.x + side * (1 + age * 0.35) * u, foot.y - (8 + fly * 2) * u, 2 * u);
  }
}

/** Der zweite Schlag: Hinter dem Ziel glühen Augen auf, dann reißen drei Krallen quer hindurch. */
function claws(ctx, { to, u, beat, power }) {
  const age = beat - 13;
  if (age > -9 && age < 6) {
    const back = { x: to.x, y: to.y - 12 * u };
    pool(ctx, '#0b0714', back, 9 * u, 8 * u, u);
    for (const side of [-1, 1]) box(ctx, '#ffd34d', back.x + side * 4 * u, back.y, 3 * u, (age < -5 ? 1 : 2) * u);
  }
  if (age < 0 || age > 9) return;
  const long = 14 + power * 2;
  for (const row of [-1, 0, 1]) {
    // Jede Kralle zieht von rechts oben nach links unten, die Spur verblasst hinter ihr.
    const head = Math.min(1, (age + 1) / 3);
    const tail = Math.max(0, (age - 3) / 6);
    const a = { x: to.x + (long + row * 5) * u, y: to.y + (-long + row * 6) * u };
    const b = { x: to.x + (-long + row * 5) * u, y: to.y + (long * 0.6 + row * 6) * u };
    const curve = (t) => Math.sin(t * Math.PI) * 5 * u;
    ray(ctx, LINE, a, b, 5 * u, tail, head, curve);
    ray(ctx, '#a878ff', a, b, 3 * u, tail, head, curve);
    if (age < 5) ray(ctx, '#ffffff', a, b, u, tail, head, curve);
  }
  if (age < 4) ring(ctx, '#f0e4ff', to, (6 + age * 5) * u, 2 * u, 9, age);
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
  // Riss, Schlund und Dornenkranz. Beim zweiten Mal reißen Krallen von hinten.
  vanta: {
    cycle: 32, impact: 13,
    draw: (ctx, shot) => shot.again || rift(ctx, shot),
    over: (ctx, shot) => (shot.again ? claws(ctx, shot) : eruption(ctx, shot)),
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
    over: (ctx, shot) => shot.again && claws(ctx, shot),
    draw(ctx, { from, to, u, beat, power, again }) {
      if (again) return;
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
  // Lichtgewehr im Anschlag: Es lädt kurz auf, dann fliegt ein einzelner heller Bolzen gerade ins Ziel.
  aurora: {
    cycle: 12,
    bare: true,
    aims: (beat) => beat < 9,
    draw(ctx, { from, to, u, beat }) {
      const mouth = toward(from, to, 5 * u);
      ray(ctx, LINE, toward(from, to, -3 * u), mouth, 3 * u);
      ray(ctx, '#9fb4cc', toward(from, to, -2 * u), mouth, u);
      box(ctx, '#dbe4f0', from.x, from.y, 2 * u);
      if (beat < 4) box(ctx, beat % 2 ? '#ffffff' : '#4fe3ff', mouth.x, mouth.y, (1 + beat) * u);
      if (beat === 4) star(ctx, mouth, 6 * u, u, ['#4fe3ff', '#ffffff']);
      bolt(ctx, mouth, to, (beat - 4) / 3, 8 * u, 3 * u, ['#4fe3ff', '#ffffff']);
      if (beat >= 7 && beat < 10) {
        star(ctx, to, (9 - (beat - 7) * 2) * u, u, ['#4fe3ff', '#ffffff']);
        ring(ctx, '#c8f7ff', to, (3 + (beat - 7) * 3) * u, 2 * u, 6, 0.5);
      }
    },
  },
  // Die Drohne feuert ihre beiden Läufe abwechselnd ab: kurze rote Schüsse, dicht hintereinander.
  ferron: {
    cycle: 8,
    draw(ctx, { from, to, u, beat }) {
      for (const [i, side] of [-1, 1].entries()) {
        const age = (beat - i * 4 + 8) % 8;
        const mouth = { x: from.x + (to.x < from.x ? -2 : 2) * u, y: from.y + side * 1.5 * u };
        const hit = { x: to.x + side * 2 * u, y: to.y + side * 1.5 * u };
        if (age === 0) star(ctx, mouth, 3 * u, u, ['#ff6a4a', '#ffd0a0']);
        bolt(ctx, mouth, hit, age / 3, 4 * u, 2 * u, ['#ff4040', '#ffd0a0']);
        if (age === 3 || age === 4) ring(ctx, '#ff6a4a', hit, (age - 1) * u, 2 * u, 5, i);
      }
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
  // Hinter ihrem Schild (figures/guard.js): Feuerstoß aus drei Kugeln über den Rand, danach laden sie nach.
  kael: {
    cycle: 13,
    aims: (beat) => beat < 9,
    draw(ctx, { from, to, u, beat }) {
      const side = to.x < from.x ? -1 : 1;
      const at = { x: from.x + side * u, y: from.y - u };
      // Treffer prallen am Schild ab.
      if (beat > 8 && beat < 11) star(ctx, { x: at.x + side * 3 * u, y: at.y + 2 * u }, 4 * u, u, ['#a6e34a', '#ffffff']);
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
