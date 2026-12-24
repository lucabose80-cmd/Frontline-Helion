// Unterbrochene Straße: Der Belag der eigenen Fraktion endet zerrissen, dazwischen liegt, was von ihm übrig ist.
const LINE = '#0a0e17';
const hash = (a, b) => (Math.imul((Math.imul(a + 11, 73856093) ^ Math.imul(b + 5, 19349663)) >>> 3, 0x2c1b3c6d) >>> 8) & 0xffff;

/** Ab welchem Abstand zur Mitte (längs) der Belag noch liegt, b: Pixel quer zur Straße. */
const EDGE = {
  aurora: (b) => 3 + Math.abs((b % 4) - 2), // Zacken wie gesprungenes Glas
  ferron: () => 8, // die Flugbahn ist aus
  vanta: (b, n) => 5 + (hash(b, n) % 3),
  kael: (b, n) => 3 + (hash(b >> 1, n) % 4), // abgerissene Platten
};
const TORN = { aurora: '#b8f5ff', vanta: '#5a3f92', kael: '#a3adbb' };

// Trümmer, 16 Pixel breit, um die Mitte der Kachel. Punkt: frei, k: Kontur, s: Schatten auf dem Boden.
const DEBRIS = {
  // Splitter der Lichtplatten, dazwischen das offene Kabel
  aurora: ['.......s........', '..w...ss..wc....', '.wwc.ssss..c....', '..c.sssssss..w..', '...sscssssss....', '..sswwcsscsss...', '...sscsswwbss...', '..w.sssssbs..c..', '.wbc.ssss...wwc.', '..b...ss.....b..', '....c...........'],
  // Abgestürzte Boje: liegt schief, das Auge ist gesprungen, ein Stück daneben
  ferron: ['...........k....', '....kkkk..kek...', '...kwwwwk..k....', '..kwwkkwgk......', '.kwwkeekwgk..kk.', '.kwgkeeekggk.kwk', '.kkwgkeekggkkgk.', '..kkggkkggk..k..', '...kkggggk......', '.ssskkkkkssssss.', '...sssssssss....'],
  // Verschütteter Pfad: Felsbrocken, darunter schimmert die Luke
  vanta: ['.....kkkk.......', '....kppppk.kk...', '.kk.kppddkkppk..', 'kppkkpdddkpddk..', 'kpddkkkkkkkddkk.', '.kkkklyylkkkkppk', '..kppklykppdkpdk', '.kppddkkppdddkk.', '.kpdddkkpddddk..', '..kkkk..kkkkk...'],
  // Trichter mit hochgebogenen Panzerplatten
  kael: ['....ssssssss....', '..sssssssssssk..', '.skkkkkssssskhk.', '.khhhookssskook.', '.kooooofksskodks', '..kkoooodkskddks', '.sssskkkkssskkss', '.ssskkksssssssss', '..skttkkkkkksss.', '..skktthhoofkss.', '...skkkooodkks..', '.....skkkkkss...'],
};
const PAINT = {
  aurora: { w: '#eef6ff', c: '#4fe3ff', b: '#8fb0cc' },
  ferron: { w: '#dbe4f0', g: '#8595ad', e: '#ff4040' },
  vanta: { p: '#4f427a', d: '#2c2148', l: '#8d5fd6', y: '#b18cff' },
  kael: { o: '#66733c', h: '#8b9a52', d: '#3d4722', t: '#77808f', f: '#ff9a2e' },
};
/** Auf der höchsten Stufe liegen auch deren Farben herum. */
const TOP = {
  aurora: { b: '#ffd34d' },
  ferron: { g: '#ffd34d' },
  vanta: { y: '#ffd34d' },
  kael: { o: '#77808f', h: '#a3adbb', d: '#474f5c' },
};
const SHADE = `${LINE}aa`;

/**
 * Farben einer unterbrochenen Kachel (16 × 16) aus denen der heilen. links: Richtungen der Straße, n: Nummer der
 * Kachel für kleine Unterschiede.
 */
export function breakRoad(colors, look, lvl, links, n) {
  const across = links.length && links.every(([dx]) => !dx);
  const along = links.length && links.every(([, dy]) => !dy);
  const out = colors.map((color, i) => {
    const [x, y] = [i % 16, i >> 4];
    const [ax, ay] = [Math.abs(x - 7.5), Math.abs(y - 7.5)];
    // Quer oder längs, an Ecken und Kreuzungen von der Mitte aus.
    const [far, b] = along ? [ax, y] : across ? [ay, x] : ax > ay ? [ax, y] : [ay, x];
    const edge = EDGE[look](b, n + (along ? x > 7 : y > 7));
    if (far < edge) return null;
    return color && far < edge + 1 && TORN[look] ? TORN[look] : color;
  });
  const paint = { k: LINE, s: SHADE, ...PAINT[look], ...(lvl === 3 && TOP[look]) };
  const rows = DEBRIS[look];
  const top = (16 - rows.length) >> 1;
  rows.forEach((row, j) => {
    for (let c = 0; c < 16; c++) {
      const color = paint[row[n % 2 ? 15 - c : c]];
      const i = (top + j) * 16 + c;
      // Der Schatten liegt unter dem Belag.
      if (color && !(color === SHADE && out[i])) out[i] = color;
    }
  });
  return out;
}

const square = (ctx, color, x, y, size) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
};

/** Was über einer beschädigten Straße aufsteigt, u: Pixel je Grafik-Pixel. heavy: unterbrochen. */
const RISING = {
  // Funken springen zwischen den Bruchkanten
  aurora(ctx, x, y, u, frame, heavy) {
    const beat = frame >> 1;
    for (let i = 0; i < (heavy ? 3 : 1); i++) {
      if (hash(beat, i) % 3 === 0) continue;
      const [px, py] = [x + ((hash(beat, i + 7) % 13) - 6) * u, y + ((hash(beat, i + 13) % 9) - 5) * u];
      square(ctx, '#4fe3ff', px, py, 3 * u);
      square(ctx, '#ffffff', px, py, u);
    }
  },
  // Rote Funken fallen aus der Boje, dazu ein dünner Rauchfaden
  ferron(ctx, x, y, u, frame, heavy) {
    for (let i = 0; i < 4; i++) {
      const age = (frame + i * 8) % 32;
      square(ctx, age < 12 ? '#7b8499' : '#7b849988', x + (((age >> 3) + i) % 2) * u, y - (4 + (age >> 1)) * u, 2 * u);
    }
    if (!heavy) return;
    for (let i = 0; i < 3; i++) {
      const age = (frame + i * 5) % 15;
      if (age < 8) square(ctx, age < 3 ? '#ffd0a0' : '#ff4040', x + (i - 1) * age * u * 0.8, y + (age * age * 0.15 - age * 0.9) * u, u);
    }
  },
  // Violette Schwaden kriechen aus dem Spalt
  vanta(ctx, x, y, u, frame, heavy) {
    for (let i = 0; i < (heavy ? 5 : 2); i++) {
      const age = (frame + i * 9) % 45;
      const sway = [0, 1, 2, 1, 0, -1, -2, -1][((age >> 2) + i) % 8];
      square(ctx, age < 15 ? '#b18cffcc' : age < 30 ? '#8d5fd699' : '#5a3f9255', x + ((i - 2) * 2.5 + sway) * u, y - (age >> 2) * u, (age < 22 ? 2 : 3) * u);
    }
  },
  // Dunkler Qualm mit Staub, ohne Flammen
  kael(ctx, x, y, u, frame, heavy) {
    for (let i = 0; i < (heavy ? 5 : 3); i++) {
      const age = (frame + i * 9) % 45;
      square(ctx, age < 14 ? '#3a3f38dd' : age < 30 ? '#5d6256aa' : '#7c807566', x + ((i % 3) - 1 + (age >> 4)) * u, y - (age >> 1) * u, (2 + (age >> 4)) * u);
    }
  },
};

export const roadFumes = (ctx, look, x, y, unit, frame, heavy) => RISING[look](ctx, x, y, unit, frame, heavy);
