import { grid } from '../siteArt.js';

// Figuren je Fraktion in feinen Pixeln (doppelt so fein wie die Grafik-Pixel, wie die veredelten Bauten).
// Blick nach rechts, Füße bei FOOT, Mitte bei MID. Gezeichnet wird alles in einem Stück: Werkzeug, Waffe
// und Schild gehören zur Figur und liegen nicht als Aufsatz darüber.

export const ART = 28; // Raster in feinen Pixeln
export const FOOT = 26;
export const MID = 13;

/** walk0..3 gehen, stand/idle stehen, build0/1 arbeiten, aim zielt, strike schlägt oder feuert. */
export const POSES = ['stand', 'idle', 'walk0', 'walk1', 'walk2', 'walk3', 'build0', 'build1', 'aim', 'strike'];
export const ROLES = ['resident', 'resident2', 'builder', 'guard'];

function pen() {
  const g = grid(ART);
  const line = (color, points, w = 1) => {
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
      for (let k = 0; k <= n; k++) g.rect(color, Math.round(ax + ((bx - ax) * k) / n - (w > 1 ? 0.5 : 0)), Math.round(ay + ((by - ay) * k) / n - (w > 1 ? 0.5 : 0)), w, w);
    }
  };
  return { ...g, line };
}

/** Schritt: [vorderer Fuß x, hinterer Fuß x, vorderer angehoben, hinterer angehoben, Wippen]. */
const GAIT = {
  walk0: [4, -4, 0, 0, 0],
  walk1: [1, -1, 0, 2, -1],
  walk2: [-4, 4, 0, 0, 0],
  walk3: [-1, 1, 2, 0, -1],
};
const gait = (pose) => GAIT[pose] ?? [2, -2, 0, 0, pose === 'idle' ? 1 : 0];

/** Ein Bein von der Hüfte über das Knie zum Stiefel. */
function leg(p, hipX, hipY, footX, lift, color, boot, w = 2) {
  const foot = FOOT - 1 - lift;
  const knee = [Math.round((hipX + footX) / 2) + 1, Math.round((hipY + foot) / 2)];
  p.line(color, [[hipX, hipY], knee, [footX, foot - (w > 2 ? 2 : 1)]], w);
  p.rect(boot, footX - 1, foot - 1, w + 2, 2);
}

// ---------------------------------------------------------------- Aurora: schlanke weiße Anzüge, Visier cyan
const AU = { suit: '#eef6ff', mid: '#c2d2e8', dark: '#7f93b8', back: '#5c6f94', visor: '#4fe3ff', glint: '#ffffff', pack: '#97a8c8', gun: '#3a4560', rim: '#dbe4f0' };

function aurora(p, pose, role) {
  const [front, back, liftF, liftB, bob] = gait(pose);
  const build = pose.startsWith('build') && role !== 'guard';
  const crouch = build ? 3 : 0;
  const top = 5 + bob + crouch;
  const hip = 18 + bob + crouch;
  leg(p, MID - 1, hip, MID + back, liftB, AU.back, AU.dark);
  // Rückentornister mit Lämpchen
  p.rect(AU.pack, MID - 6, top + 7, 3, 7);
  p.rect(AU.back, MID - 6, top + 12, 3, 2);
  p.set(AU.visor, MID - 5, top + 9);
  // Hinterer Arm
  if (role !== 'guard') p.line(AU.dark, [[MID - 1, top + 8], [MID - 2 - Math.round(front / 2), top + 13]], 2);
  leg(p, MID + 1, hip, MID + front, liftF, AU.mid, AU.pack);
  // Rumpf, nach unten schmal
  p.poly(AU.mid, [[MID - 4, top + 7], [MID + 5, top + 7], [MID + 3, hip + 1], [MID - 2, hip + 1]]);
  p.poly(AU.suit, [[MID - 2, top + 7], [MID + 5, top + 7], [MID + 3, hip - 2], [MID - 1, hip - 2]]);
  p.rect(AU.dark, MID - 2, hip - 2, 6, 1);
  p.set(AU.visor, MID + 2, top + 10);
  // Kopf: rund, Visierband
  p.oval(AU.suit, MID + 1, top + 3.5, 4.6, 4.4);
  p.oval(AU.mid, MID - 1.5, top + 4.5, 2.4, 3);
  p.rect(AU.visor, MID + 1, top + 2, 5, 3);
  p.rect('#1d7fa8', MID + 1, top + 4, 5, 1);
  p.set(AU.glint, MID + 4, top + 2);
  if (role === 'resident2') { p.rect(AU.visor, MID - 2, top - 1, 4, 1); p.rect(AU.pack, MID - 3, top, 2, 2); }
  if (role === 'builder') { p.rect('#ffd34d', MID - 3, top - 1, 8, 2); p.rect('#ffd34d', MID - 2, top - 2, 6, 1); p.set('#fff6c2', MID + 2, top - 2); }
  if (role === 'guard') {
    // Schulterplatte und langes Lichtgewehr in beiden Händen
    p.poly(AU.pack, [[MID - 4, top + 7], [MID + 1, top + 6], [MID + 2, top + 10], [MID - 4, top + 11]]);
    p.rect(AU.visor, MID - 3, top + 9, 4, 1);
    const up = pose === 'aim' || pose === 'strike';
    const [ax, ay, bx, by] = up ? [MID - 1, top + 10, MID + 9, top + 9] : [MID - 2, top + 11, MID + 8, top + 17];
    p.line(AU.gun, [[ax, ay], [bx, by]], 2);
    p.line(AU.rim, [[ax + 2, ay], [bx - 3, by - (up ? 0 : 2)]]);
    p.set(AU.visor, bx, by); p.set(AU.visor, bx - 2, by);
    p.line(AU.suit, [[MID, top + 9], [MID + 3, up ? top + 11 : top + 14]], 2);
    if (pose === 'strike') { p.oval(AU.visor, bx + 2, by + 0.5, 1.8, 1.8); p.rect(AU.glint, bx + 1, by, 3, 1); p.set(AU.glint, bx + 2, by - 1); p.set(AU.glint, bx + 2, by + 1); }
  } else if (build) {
    // Lichtschweißer
    const hit = pose === 'build1';
    const hand = hit ? [MID + 7, top + 13] : [MID + 6, top + 9];
    p.line(AU.suit, [[MID + 1, top + 9], hand], 2);
    p.line(AU.gun, [hand, [hand[0] + 3, hand[1] + (hit ? 2 : -1)]], 2);
    p.set(AU.visor, hand[0] + 4, hand[1] + (hit ? 3 : -1));
    if (hit) { for (const [x, y] of [[5, 3], [6, 1], [4, 5], [6, 4]]) p.set(x % 2 ? AU.glint : AU.visor, hand[0] + x - 1, hand[1] + y - 1); }
  } else p.line(AU.suit, [[MID + 1, top + 9], [MID + 2 + Math.round(front / 2), top + 14]], 2);
}

// ---------------------------------------------------------------- Ferron: Arbeitsdrohnen, rostiges Metall, rotes Auge
const FE = { plate: '#d0b890', mid: '#a88f68', dark: '#6f5c42', steel: '#8d97a8', steelD: '#4d5566', eye: '#ff4040', hot: '#ffb454', flame: '#ffe45c' };

function ferron(p, pose, role) {
  const moving = pose.startsWith('walk');
  const step = moving ? Number(pose.slice(4)) : 0;
  const bob = moving ? [0, -1, 0, -1][step] : pose === 'idle' || pose === 'build1' ? 1 : 0;
  const build = pose.startsWith('build') && role !== 'guard';
  const cy = 14 + bob;
  const lean = moving ? 1 : 0;
  const big = role === 'guard' ? 1 : 0;
  // Schubdüsen mit flackernder Flamme statt Beinen
  for (const [dx, n] of [[-4, 0], [3, 1]]) {
    p.rect(FE.steelD, MID + dx - lean, cy + 5, 3, 3);
    const long = (step + n) % 2 ? 3 : 2;
    p.rect(FE.hot, MID + dx - lean, cy + 8, 3, Math.max(1, long - 1));
    p.rect(FE.flame, MID + dx + 1 - lean * 2, cy + 8, 1, long);
  }
  // Antenne
  p.line(FE.steelD, [[MID - 3, cy - 7], [MID - 5 - lean, cy - 10]]);
  p.set(step % 2 ? FE.eye : FE.hot, MID - 5 - lean, cy - 11);
  // Rumpf: gedrungene Kapsel mit Nieten und Panzerstreifen
  p.oval(FE.mid, MID + 0.5, cy - 1, 6.6 + big, 6.6 + big);
  p.oval(FE.plate, MID - 0.5, cy - 3, 4.8 + big, 3.8);
  p.rect(FE.dark, MID - 6 - big, cy + 1, 13 + big * 2, 2);
  p.rect(FE.steel, MID - 4, cy + 3, 9, 2);
  for (const x of [-4, -1, 2]) p.set(FE.flame, MID + x, cy + 1);
  // Auge in einer Fassung
  p.rect(FE.steelD, MID + 2, cy - 4, 5 + big, 4);
  p.rect(FE.eye, MID + 4, cy - 3, 3, 2);
  p.set('#ffd0d0', MID + 4, cy - 3);
  if (role === 'resident2') { p.rect(FE.hot, MID - 3, cy - 8, 6, 1); p.rect(FE.steel, MID - 2, cy - 9, 4, 1); }
  if (role === 'builder') {
    p.rect('#ffd34d', MID - 4, cy - 8, 8, 2);
    for (const x of [-3, 1]) p.rect('#4d3a10', MID + x, cy - 8, 2, 2);
  }
  if (role === 'guard') {
    // Gepanzerte Schale und Doppellauf unter dem Bauch
    p.poly(FE.steelD, [[MID - 8, cy - 4], [MID - 2, cy - 9], [MID + 5, cy - 7], [MID - 1, cy - 4]]);
    p.line(FE.steel, [[MID - 6, cy - 5], [MID - 2, cy - 8]]);
    p.rect('#ffd34d', MID - 5, cy - 3, 2, 2);
    const up = pose === 'aim' || pose === 'strike';
    const y = cy + (up ? 0 : 3);
    p.rect(FE.steelD, MID + 1, y + 1, 6, 4);
    for (const dy of [1, 4]) p.rect(FE.steel, MID + 7, y + dy, 4, 1);
    p.set(FE.eye, MID + 3, y + 2);
    if (pose === 'strike') { for (const dy of [1, 4]) { p.rect(FE.flame, MID + 11, y + dy, 2, 1); p.set('#ffffff', MID + 11, y + dy); p.set(FE.hot, MID + 11, y + dy - 1); p.set(FE.hot, MID + 11, y + dy + 1); } }
  } else if (build) {
    // Schweißarm mit Funken
    const hit = pose === 'build1';
    const hand = hit ? [MID + 9, cy + 5] : [MID + 9, cy - 1];
    p.line(FE.steel, [[MID + 4, cy + 3], [MID + 8, cy + (hit ? 1 : -3)], hand], 2);
    p.rect(FE.steelD, hand[0] - 1, hand[1], 3, 2);
    p.set(FE.flame, hand[0] + 1, hand[1] + 2);
    if (hit) for (const [x, y] of [[2, 3], [3, 1], [0, 4], [3, 4]]) p.set(y % 2 ? FE.flame : '#ffffff', hand[0] + x, hand[1] + y);
  } else {
    // Greifer
    p.line(FE.steelD, [[MID + 4, cy + 3], [MID + 7, cy + 6]], 2);
    p.set(FE.steel, MID + 7, cy + 8); p.set(FE.steel, MID + 9, cy + 7);
  }
}

// ---------------------------------------------------------------- Vanta: Kapuze, wehender Umhang, goldene Augen
const VA = { cloak: '#4a3d66', mid: '#3a2f54', dark: '#241c38', hem: '#a06ce8', eye: '#ffd34d', skin: '#140f22', steel: '#b9a8d8', edge: '#e9dcff' };

function vanta(p, pose, role) {
  const [front, back, liftF, liftB, bob] = gait(pose);
  const build = pose.startsWith('build') && role !== 'guard';
  const moving = pose.startsWith('walk');
  const crouch = build || pose === 'strike' ? 3 : role === 'guard' && pose === 'aim' ? 2 : 0;
  const top = 4 + bob + crouch;
  const hip = 19 + bob + crouch;
  leg(p, MID - 1, hip, MID + back, liftB, VA.dark, VA.dark);
  leg(p, MID + 1, hip, MID + front, liftF, VA.mid, VA.dark);
  // Umhang, weht beim Gehen nach hinten
  const flow = moving ? [7, 9, 8, 6][Number(pose.slice(4))] : pose === 'idle' ? 5 : 4;
  p.poly(VA.mid, [[MID - 2, top + 6], [MID + 4, top + 7], [MID + 5, hip + 2], [MID - flow - 1, hip + 3], [MID - 5, top + 11]]);
  p.poly(VA.cloak, [[MID - 1, top + 7], [MID + 4, top + 7], [MID + 4, hip + 1], [MID - 2, hip + 1]]);
  p.line(VA.hem, [[MID - flow, hip + 2], [MID - 2, hip + 1], [MID + 1, hip + 2], [MID + 4, hip + 1]]);
  p.line(VA.dark, [[MID - 1, top + 10], [MID - 4, hip]]);
  // Kapuze mit Zipfel
  p.poly(VA.cloak, [[MID - 5, top + 5], [MID - 2, top], [MID + 3, top - 1], [MID + 6, top + 3], [MID + 5, top + 8], [MID - 3, top + 8]]);
  p.line(VA.hem, [[MID - 2, top], [MID + 3, top - 1], [MID + 6, top + 3]]);
  p.poly(VA.skin, [[MID + 1, top + 2], [MID + 5, top + 3], [MID + 5, top + 6], [MID + 1, top + 6]]);
  p.set(VA.eye, MID + 2, top + 4); p.set(VA.eye, MID + 4, top + 4);
  if (role === 'resident2') { p.line(VA.hem, [[MID - 5, top + 5], [MID - 7, top + 7]], 2); p.set(VA.eye, MID + 1, top + 10); }
  if (role === 'builder') { p.rect('#d4a94f', MID - 2, hip - 4, 7, 2); p.rect('#ffd34d', MID + 1, hip - 4, 2, 2); }
  if (role === 'guard') {
    p.line(VA.hem, [[MID - 4, top + 8], [MID + 1, top + 9]], 2);
    const strike = pose === 'strike';
    const up = pose === 'aim';
    const hand = strike ? [MID + 7, top + 9] : up ? [MID + 6, top + 8] : [MID + 5, top + 13];
    p.line(VA.mid, [[MID + 1, top + 9], hand], 2);
    // Gekrümmte Klinge in violettem Licht
    const tip = strike ? [hand[0] + 4, hand[1] + 4] : up ? [hand[0] + 5, hand[1] - 5] : [hand[0] + 4, hand[1] + 5];
    p.line(VA.hem, [hand, [Math.round((hand[0] + tip[0]) / 2) + 1, Math.round((hand[1] + tip[1]) / 2)], tip], 2);
    p.line(VA.edge, [[hand[0] + 1, hand[1]], tip]);
    if (strike) p.line('#d5b8ff', [[MID + 6, top + 1], [MID + 11, top + 5], [MID + 12, top + 11], [MID + 11, top + 15]]);
  } else if (build) {
    const hit = pose === 'build1';
    const hand = hit ? [MID + 6, top + 12] : [MID + 6, top + 6];
    p.line(VA.mid, [[MID + 1, top + 9], hand], 2);
    // Sichelhaken mit Kristall
    p.line('#8d7a58', [hand, [hand[0] + 3, hand[1] + (hit ? 3 : -4)]]);
    p.line(VA.steel, [[hand[0] + 1, hand[1] + (hit ? 5 : -5)], [hand[0] + 3, hand[1] + (hit ? 3 : -4)], [hand[0] + 5, hand[1] + (hit ? 3 : -3)]], 2);
    if (hit) for (const [x, y] of [[5, 4], [7, 2], [3, 5]]) p.set(y % 2 ? '#ffffff' : VA.hem, hand[0] + x - 2, hand[1] + y - 1);
  }
}

// ---------------------------------------------------------------- Kael: gedrungen wie ein Zwerg. Fast von vorn
// gesehen: runder Helm in der Mitte, links und rechts je eine Schulter und eine große Faust, kurze Beine.
const KA = { olive: '#8c9c4c', hi: '#b7c672', dark: '#5a6832', steel: '#a3adbb', steelD: '#646e80', steelH: '#e6ecf5', visor: '#ff9a2e', glint: '#ffe0b0', wood: '#8a6a42', line: '#0a0e17' };

/** Kurzes, dickes Bein mit Stiefel. */
function stump(p, x, hip, footX, lift, color) {
  const foot = FOOT - 1 - lift;
  p.line(color, [[x, hip], [footX, foot - 3]], 4);
  p.rect(KA.steelD, footX - 2, foot - 2, 5, 3);
  p.rect(KA.steel, footX - 2, foot - 2, 5, 1);
}

/** Runde Schulterplatte mit Fuge und Glanz. */
function pauldron(p, cx, cy, color, shine) {
  p.oval(KA.line, cx, cy, 4, 3.6);
  p.oval(color, cx, cy, 3, 2.7);
  p.rect(shine, Math.round(cx) - 2, Math.round(cy) - 2, 3, 1);
}

/** Faust als runder Stahlhandschuh. */
function fist(p, x, y, color) {
  p.rect(KA.line, x - 1, y - 1, 6, 6);
  p.rect(color, x, y, 4, 4);
  p.rect(KA.steelH, x, y, 3, 1);
}

function kael(p, pose, role) {
  const [front, back, liftF, liftB, bob] = gait(pose);
  const build = pose.startsWith('build') && role !== 'guard';
  const top = 8 + bob + (build ? 1 : 0);
  const hip = top + 12;
  const swing = Math.round(front / 3);
  stump(p, MID - 2, hip, MID - 3 + Math.round(back / 4), liftB, KA.dark);
  stump(p, MID + 3, hip, MID + 4 + Math.round(front / 4), liftF, KA.olive);
  // Rumpf wie ein Fass mit Brustplatte, Gürtel und Schnalle
  p.oval(KA.olive, MID + 0.5, top + 9.5, 6, 4.8);
  p.rect(KA.hi, MID - 2, top + 7, 6, 3);
  p.rect(KA.dark, MID - 5, top + 11, 11, 2);
  p.rect(KA.visor, MID - 1, top + 11, 3, 2);
  // Hinterer Arm, dann beide Schultern
  if (role !== 'guard' && !build) fist(p, MID - 9, top + 10 + swing, KA.steelD);
  pauldron(p, MID - 5, top + 7, KA.steelD, KA.steel);
  pauldron(p, MID + 7, top + 7, KA.steel, KA.steelH);
  // Helm: Kuppel mit Stahlband und breitem Visier
  p.oval(KA.line, MID + 0.5, top + 2.5, 5.8, 5.4);
  p.oval(KA.olive, MID + 0.5, top + 2.5, 5, 4.6);
  p.rect(KA.hi, MID - 2, top - 1, 4, 1);
  p.rect(KA.steel, MID - 4, top + 1, 10, 1);
  p.rect(KA.line, MID - 2, top + 2, 8, 4);
  p.rect(KA.visor, MID - 1, top + 3, 7, 2);
  p.rect(KA.glint, MID + 3, top + 3, 2, 1);
  if (role === 'resident2') { p.rect(KA.steel, MID, top - 3, 2, 2); p.rect(KA.visor, MID, top - 4, 2, 1); }
  if (role === 'builder') { p.rect('#ffd34d', MID - 4, top - 1, 10, 2); p.rect('#ffd34d', MID - 3, top - 3, 8, 2); p.set('#fff6c2', MID + 2, top - 3); p.rect('#8a5a10', MID - 4, top + 1, 10, 1); }
  if (role === 'guard') {
    const strike = pose === 'strike';
    const up = pose === 'aim' || strike;
    fist(p, MID - 9, top + 9, KA.steelD);
    // Schild vorn, unten spitz, der Helm schaut darüber
    const x = MID + (up ? 4 : 3);
    const y = top + (up ? 4 : 5);
    p.poly(KA.line, [[x - 1, y - 1], [x + 9, y - 1], [x + 9, y + 6], [x + 4, y + 11], [x - 1, y + 6]]);
    p.poly(KA.steel, [[x, y], [x + 8, y], [x + 8, y + 6], [x + 4, y + 9], [x, y + 6]]);
    p.rect(KA.steelH, x, y, 8, 1);
    p.rect(KA.steelH, x, y, 1, 7);
    p.rect(KA.steelD, x + 1, y + 3, 7, 3);
    p.rect(KA.visor, x + 1, y + 4, 7, 1);
    if (strike) for (const [dy, color] of [[0, KA.visor], [4, '#ffffff'], [8, KA.visor]]) p.rect(color, x + 7, y + dy, 2, 1);
  } else if (build) {
    const hit = pose === 'build1';
    const hand = hit ? [MID + 7, top + 10] : [MID + 7, top + 5];
    const head = hit ? [hand[0] + 2, hand[1] + 2] : [hand[0] + 1, hand[1] - 6];
    p.line(KA.wood, [hand, head], 2);
    p.rect(KA.steelD, head[0] - 2, head[1] - 1, 6, 4);
    p.rect(KA.steelH, head[0] - 2, head[1] - 1, 6, 1);
    fist(p, hand[0] - 2, hand[1] - 1, KA.steel);
    fist(p, MID - 9, top + 10, KA.steelD);
    if (hit) for (const [dx, dy] of [[-3, 3], [3, 3], [-2, 4]]) p.set(dx % 2 ? '#ffffff' : KA.visor, head[0] + dx, head[1] + dy);
  } else {
    fist(p, MID + 6, top + 10 - swing, KA.steel);
  }
}

const DRAW = { aurora, ferron, vanta, kael };

/** Zellen (Farbe oder null) einer Figur, ART × ART, Blick nach rechts. */
export function figureCells(faction, role, pose) {
  const p = pen();
  DRAW[faction](p, pose, role);
  p.outline();
  return p.cells;
}
