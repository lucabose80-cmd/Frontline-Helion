import { BUILDINGS } from '../../game/buildings.js';
import { dryReach } from '../lanes.js';
import { RAID_SECONDS_PER_TILE } from '../../game/balance.js';
import { isHidden } from '../../game/guns.js';
import { BEATS, packSpot } from '../../game/pack.js';
import { knownWay, raidOutlook, raidPlan, raidsActive } from '../../game/raiders.js';
import { outpostsOf } from '../../game/places.js';
import { tilePoints } from '../../game/roads.js';
import { pointAlong } from '../../game/route.js';
import { deltaY } from '../../game/ring.js';
import { homePlot, worldFor } from '../../game/sight.js';
import { BASE_WIDTH } from '../../game/terrain.js';
import { towerSpot } from '../../game/towers.js';

// Wo die Streuner gerade laufen, als reine Funktion der Zeit. Das Ergebnis rechnet game/raiders.js.

/** So lange lösen sich Besiegte in Licht auf. */
export const FADE_MS = 2500;

const outlooks = new WeakMap();
/** raidOutlook, je Spielstand nur einmal gerechnet. */
export function outlookOf(state, raid) {
  let known = outlooks.get(state);
  if (!known) outlooks.set(state, (known = new Map()));
  if (!known.has(raid.nest)) known.set(raid.nest, raidOutlook(state, raid));
  return known.get(raid.nest);
}

/**
 * Alle Trupps unterwegs: [{ raid, points, walked (Kacheln), step (Wegkachel), left (Anteil Stärke),
 * over, fading (0 bis 1, sonst null), fallen (je Gefallenem Stelle und Alter in ms), outlook }].
 */
export function raidersAt(state, now) {
  if (!raidsActive(state)) return [];
  return raidPlan(state).flatMap((raid) => {
    const age = now - state.raids[raid.nest];
    if (!(age >= 0)) return [];
    const outlook = outlookOf(state, raid);
    const group = groupAt(state, raid, outlook, age, RAID_SECONDS_PER_TILE * 1000);
    // Bis der nächste Rechenschritt sie abrechnet, stehen Durchgekommene am Ziel.
    return outlook.holds && group.over >= FADE_MS ? [] : [group];
  });
}

/**
 * Für Rückblicke von vor den Einzelwesen: wo auf dem Weg (in Kacheln) nacheinander ein Streuner fällt. Jeder
 * trägt den gleichen Teil ihrer Stärke, der Erste hält bis zuletzt durch.
 */
function oldFalls({ damage, strength, size }, end) {
  const out = [];
  for (let k = 1; k < size; k++) {
    const need = (strength * k) / size;
    const n = damage.findIndex((d) => d >= need);
    if (n < 0 || n > end) break;
    const before = n ? damage[n - 1] : 0;
    out.push(Math.min(end, n + (need - before) / (damage[n] - before)));
  }
  return out;
}

/** Wegkachel, bei der ein Kampf endet: wo das letzte Tier fällt, oder am Ziel. */
const endOf = ({ holds, fallsAt, falls }, last) => (!holds ? last : falls ? Math.max(...falls) : fallsAt);

/** Mitte der Wegkachel n, wo Einzelschläge treffen. Auf der letzten Kachel ist schon ihr Anfang das Ende. */
const middleOf = ({ holds, fallsAt, falls, shooters }, n) => (n === shooters.length - 1 || (!falls && holds && n === fallsAt) ? n : n + 0.5);

const DEATH_GAP = 350; // ms zwischen zwei, die nacheinander fallen
const DEATH_SPREAD = 3000; // so viel länger dauert das Sterben eines großen Rudels höchstens etwa

/**
 * Nur fürs Bild: Treffen Schüsse mehrere im selben Augenblick (ein Spähtrupp unter starken Türmen), fallen sie
 * trotzdem nacheinander, die Vordersten zuerst. Am Ausgang und an der Abrechnung ändert das nichts. last: letzte
 * Wegkachel, weiter läuft keiner, dann fallen die Früheren eher.
 */
export function staggerFalls(falls, { size, wave }, last, tile) {
  const gap = Math.min(DEATH_GAP, DEATH_SPREAD / size) / tile;
  const order = falls.flatMap((at, n) => (at === null || at === undefined ? [] : [n]));
  order.sort((a, b) => falls[a] - falls[b] || packSpot(a, size, wave)[0] - packSpot(b, size, wave)[0] || a - b);
  const out = falls.slice(); // Lücken in alten Rückblicken bleiben Lücken
  let before = -Infinity;
  for (const n of order) before = out[n] = Math.max(falls[n], before + gap);
  let after = Infinity;
  for (const n of [...order].reverse()) after = out[n] = Math.min(out[n], last, after === Infinity ? last : after - gap);
  return out;
}

/** Ein Trupp age ms nach dem Aufbruch, wenn er tile ms je Kachel braucht. */
function groupAt(state, raid, outlook, age, tile) {
  const last = raid.tiles.length - 1;
  // Hat die Abwehr gehalten, fällt auch in alten Rückblicken der Erste am Ende um.
  const known = endOf(outlook, last);
  const plain = outlook.falls ?? Object.assign(outlook.holds ? [known] : [], ...oldFalls(outlook, known).map((at, k) => ({ [outlook.size - 1 - k]: at })));
  const falls = staggerFalls(plain, outlook, last, tile);
  const end = outlook.holds ? Math.max(known, ...falls.filter((at) => at >= 0)) : known;
  const walked = Math.min(end, age / tile);
  const over = age - end * tile;
  const step = Math.min(outlook.holds ? outlook.fallsAt : last, Math.floor(walked));
  const before = step ? outlook.damage[step - 1] : 0;
  const dealt = before + (outlook.damage[step] - before) * (walked === end ? 1 : Math.min(1, walked - step));
  const fallen = falls.flatMap((at, n) => (at === null ? [] : [{ n, at, age: walked >= at ? (walked - at) * tile + Math.max(0, over) : -1 }]));
  return {
    raid,
    points: tilePoints(worldFor(state.seed), raid.tiles),
    walked,
    step,
    left: Math.max(0, 1 - dealt / outlook.strength),
    // Zeit seit dem Ende des Wegs, negativ, solange sie laufen.
    over,
    // Dauer einer Wegkachel in ms.
    tile,
    fading: outlook.holds && over >= 0 ? over / FADE_MS : null,
    fallen,
    outlook,
  };
}

/** Wer noch lebt: Nummern der Tiere. */
export function livingOf(group) {
  const gone = new Set(group.fallen.filter(({ age }) => age >= 0).map(({ n }) => n));
  return Array.from({ length: group.outlook.size }, (_, n) => n).filter((n) => !gone.has(n));
}

/** Nummer des Tiers, auf das dieser Verteidiger gerade zielt. In alten Rückblicken immer der Erste. */
export function aimOf(group, gun) {
  const { walked, step, over, outlook } = group;
  // Wer gerade nicht schießt, behält sein letztes Ziel im Auge.
  let n = step;
  while (n >= 0 && !gun.aims?.[n]?.length) n--;
  if (n < 0) return 0;
  const all = gun.aims[n];
  const beat = n === step && over < 0 ? Math.floor((walked - n) * BEATS) : all.length - 1;
  return all[Math.min(all.length - 1, Math.max(0, beat))] ?? outlook.size - 1;
}

/** Lebensrest eines großen Tiers (0 bis 1), null, wenn es keine eigene Anzeige hat. */
export function lifeOf({ walked, outlook }, n) {
  const all = outlook.wounds?.[n];
  if (!all) return null;
  let left = 1;
  for (const [at, share] of all) if (at <= walked) left = share;
  return left;
}

const REPLAY_TILE = [700, 2200]; // ms je Kachel beim Abspielen, mindestens und höchstens
const REPLAY_FIGHT = 13000; // ms, so lange soll vom ersten Schuss bis zur Entscheidung zu sehen sein
const REPLAY_START = 600; // ms, bis es losgeht
const REPLAY_END = [9500, 4500]; // ms Nachspiel: Einschlag und Abzug, oder Auflösen
const REPLAY_LEAD = 4200; // ms Anmarsch vor dem ersten Schuss

/**
 * Mit welcher Wegkachel das Abspielen beginnt: im gesehenen Land und kurz vor dem ersten Schuss. Fiel
 * die Entscheidung noch im Dunkeln, beginnt es früher, damit man sie sieht.
 */
export function replayFrom(state, entry) {
  const end = replayEnd(entry);
  const shot = entry.fire.findIndex((here) => here.length);
  const known = entry.tiles.length - knownWay(state, entry).length;
  const lead = Math.ceil(REPLAY_LEAD / replayTile(entry));
  return Math.max(0, Math.min(Math.max(known, (shot < 0 ? end : shot) - lead), end - lead));
}

const replayEnd = (entry) => endOf(entry, entry.tiles.length - 1);

/** ms je Kachel: Kurze Kämpfe laufen langsamer ab, damit man alle Verteidiger sieht. */
export function replayTile(entry) {
  const shot = entry.fire.findIndex((here) => here.length);
  if (shot < 0) return REPLAY_TILE[0];
  return Math.min(REPLAY_TILE[1], Math.max(REPLAY_TILE[0], REPLAY_FIGHT / Math.max(1, replayEnd(entry) - shot)));
}

/** Dauer in ms. */
export const replayMs = (state, entry) =>
  REPLAY_START + Math.max(0, replayEnd(entry) - replayFrom(state, entry)) * replayTile(entry) + REPLAY_END[entry.holds ? 1 : 0];

/**
 * Wie weit ein Rückblick ist (ms). replay: { entry, start (Uhrzeit), at (ms, bei denen er da stand), speed }.
 * Am Ende bleibt er stehen.
 */
export const replayElapsed = (state, { entry, start, at, speed }, now) =>
  Math.min(replayMs(state, entry), Math.max(0, at + (now - start) * speed));

/** Wer je Wegkachel schoss, mit demselben Objekt für denselben Verteidiger. */
function shootersOf(entry) {
  const guns = entry.guns.map((rects, n) => ({ supply: 1, rects, wear: entry.wear.guns[n], kind: entry.kinds?.[n], fight: entry.fights?.[n] }));
  if (entry.aims) guns.forEach((gun) => (gun.aims = []));
  return entry.fire.map((here, tile) =>
    here.map((n, i) => {
      if (entry.aims) guns[n].aims[tile] = entry.aims[tile][i];
      return guns[n];
    }),
  );
}

/** Ein vergangener Überfall, elapsed ms nach Beginn des Abspielens, wie ein Eintrag von raidersAt. */
export function replayAt(state, entry, elapsed) {
  const from = replayFrom(state, entry);
  const tile = replayTile(entry);
  return groupAt(state, entry, { ...entry, ...entry.wear, shooters: shootersOf(entry) }, from * tile + Math.max(0, elapsed - REPLAY_START), tile);
}

export const raiderPoint = ({ points, walked }, behind = 0) => pointAlong(points, Math.max(0, walked - behind));

/** So lange nagen Durchgekommene an ihrem Ziel, danach ist es kaputt. */
export const BREAK_MS = 2500;
/** Dann ziehen die Überlebenden ab, bis sie nicht mehr zu sehen sind. */
export const LEAVE_MS = 4000;
export const BITE_MS = 8000;

/** Trupps, die gerade durchgebrochen sind. Die Regeln haben sie schon abgerechnet. */
function justThrough(state, now) {
  return state.raidLog
    .filter((entry) => !entry.holds && now >= entry.at && now - entry.at < BITE_MS)
    .map((entry) => {
      const end = (entry.tiles.length - 1) * RAID_SECONDS_PER_TILE * 1000;
      return groupAt(state, entry, { ...entry, ...entry.wear, shooters: shootersOf(entry) }, end + now - entry.at, RAID_SECONDS_PER_TILE * 1000);
    });
}

/** Alle Kämpfe, die zu zeigen sind: der abgespielte oder die laufenden. */
export const battlesAt = ({ state, now, replay }) =>
  replay ? [replayAt(state, replay.entry, replayElapsed(state, replay, now))] : [...raidersAt(state, now), ...justThrough(state, now)];

/** Schießen hier Leute und kein Turm? Wachstuben sind zwei Kacheln breit, Streifen haben viele Stellen. */
export const isSquad = ({ kind, rects }) => (kind ? kind === 'guard' || kind === 'patrol' : rects.length > 1 || rects[0].w === 2);

/** Kampfarten, die einzeln zuschlagen statt dauernd zu feuern. */
const SINGLE = ['shell', 'ambush', 'backstab'];

/**
 * Für Türme und Wachen, die einzeln zuschlagen: das Bild ihres Angriffs, das gerade dran ist, sonst null. Bild
 * impact fällt auf die Mitte der getroffenen Wegkachel. undefined, wenn sie dauernd feuern.
 */
export function shotBeat(group, gun, attack) {
  if (!SINGLE.includes(gun.fight)) return undefined;
  return shotNow(group, gun, attack)?.beat ?? null;
}

/** Der Treffer, dessen Bild gerade läuft: { n (Wegkachel), beat }, sonst null. */
function shotNow({ walked, over, tile, outlook }, gun, { cycle, impact }) {
  const clock = walked * tile + Math.max(0, over);
  const end = outlook.holds ? outlook.fallsAt : outlook.shooters.length - 1;
  for (let n = end; n >= 0; n--) {
    if (!outlook.shooters[n].includes(gun)) continue;
    // Der letzte Treffer entscheidet, danach lösen sie sich auf.
    const beat = Math.floor((clock - middleOf(outlook, n) * tile) / 100) + impact;
    if (beat >= 0 && beat < cycle) return { n, beat };
  }
  return null;
}

/** Läuft gerade der zweite Schlag eines Turms, der von hinten noch einmal zuschlägt? */
export function isSecondHit(group, gun, attack) {
  if (gun.fight !== 'backstab') return false;
  const shot = shotNow(group, gun, attack);
  return shot !== null && group.outlook.shooters.findIndex((guns) => guns.includes(gun)) < shot.n;
}

/** So lange zeigt der Kraftbalken, was ein Schlag aus dem Versteck abgezogen hat. */
export const STRIKE_MS = 3000;

/**
 * Schläge aus dem Versteck, die gerade zu sehen sind, der älteste zuerst:
 * [{ at (Wegkachel), age (ms seit dem Treffer), amount (abgezogene Kraft), before (Anteil Kraft davor), guns }].
 */
export function ambushesAt({ walked, over, tile, outlook }) {
  const clock = walked * tile + Math.max(0, over);
  const end = outlook.holds ? outlook.fallsAt : outlook.shooters.length - 1;
  const out = [];
  for (let n = 0; n <= end; n++) {
    const guns = outlook.shooters[n].filter((gun) => isHidden(gun.fight) && gun.supply > 0);
    // Wie in shotBeat: Getroffen wird in der Mitte der Kachel, beim letzten Schlag an ihrem Anfang.
    const at = middleOf(outlook, n);
    const age = clock - at * tile;
    if (!guns.length || age < 0 || age >= STRIKE_MS) continue;
    const before = n ? outlook.damage[n - 1] : 0;
    out.push({ at, age, amount: Math.round(outlook.damage[n] - before), before: Math.max(0, 1 - before / outlook.strength), guns });
  }
  return out;
}

const AHEAD_MS = 1500; // so früh erscheint, wer gleich einzeln zuschlägt

/** Verteidiger, die bis jetzt eingegriffen haben: [{ gun, from, to (Wegkacheln), firing }]. */
export function engaged({ outlook, step, tile }) {
  const seen = new Map();
  const end = outlook.holds ? outlook.fallsAt : outlook.shooters.length - 1;
  for (let n = 0; n <= step; n++) {
    for (const gun of outlook.shooters[n]) {
      if (gun.supply <= 0) continue;
      const known = seen.get(gun);
      if (known) known.to = n;
      else seen.set(gun, { gun, from: n, to: n });
    }
  }
  for (let n = step + 1; n <= Math.min(end, step + Math.ceil(AHEAD_MS / tile)); n++) {
    for (const gun of outlook.shooters[n]) {
      if (gun.supply > 0 && SINGLE.includes(gun.fight) && !seen.has(gun)) seen.set(gun, { gun, from: n, to: n - 1 });
    }
  }
  return [...seen.values()].map((e) => ({ ...e, firing: e.to === step }));
}

const WEAR_TILES = 6; // Wegkacheln unter Beschuss, bis der ganze Schaden da ist

/** Zustand eines Turms mitten im Kampf, zwischen vorher und nachher. */
export function gunCondition(group, { gun, from, to }) {
  const [before, after] = gun.wear;
  // Wer einzeln zuschlägt, wird auch zwischen zwei Treffern beschossen.
  const reached = SINGLE.includes(gun.fight) && to >= from ? group.step : to;
  const share = group.fading !== null || group.over >= 0 ? 1 : Math.min(1, (reached - from + 1) / WEAR_TILES);
  return before + (after - before) * share;
}

/** Geschütz- oder Plasmaturm auf dieser Kachel, sonst null. */
export function turretOn(state, world, { x, y, w = 1 }) {
  for (const post of outpostsOf(state)) {
    const found = post.buildings.find((b) => b.type === 'turret' && BUILDINGS[b.type].w === w && post.x + b.x === x && deltaY(world, post.y + b.y, y) === 0);
    if (found) return found;
  }
  const plot = homePlot(state, world);
  // Rückblicke aus der Zeit der kleinen Türme (1 × 1) gehören zu keinem heutigen.
  return state.base.buildings.find((b) => b.type === 'plasma' && BUILDINGS[b.type].w === w && plot.x + b.x === x && deltaY(world, plot.y + b.y, y) === 0) ?? null;
}

/** Der Stand, wie er vor einem abgespielten Überfall war: Der Schaden entsteht vor den Augen. */
export function beforeRaid(state, entry) {
  const world = worldFor(state.seed);
  const wear = { ...state.wear, [entry.wear.key]: entry.wear.hit[0], ...Object.fromEntries(entry.wear.hits.map(({ key, hit }) => [key, hit[0]])) };
  entry.guns.forEach((rects, n) => {
    if (!entry.wear.guns[n]) return;
    const tower = towerOn(state, world, rects[0]);
    const turret = tower ? null : turretOn(state, world, rects[0]);
    if (tower ?? turret) wear[tower ? `tower:${tower.id}` : `${turret.type === 'plasma' ? 'base' : 'post'}:${turret.id}`] = entry.wear.guns[n][0];
  });
  return { ...state, cuts: [], raidLog: [], wear };
}

/** Der Straßenturm auf dieser Kachel, falls er noch steht. */
export function towerOn(state, world, { x, y }) {
  return state.roadTowers.find((tower) => {
    const spot = towerSpot(state, tower);
    return spot.x === x && deltaY(world, spot.y, y) === 0;
  });
}

/** Wachen der Hauptbasis: erst ihr Haus, dann das ganze Baufeld. */
export const isHomeSquad = ({ rects }) => rects.length === 2 && rects[1].w === BASE_WIDTH;

const RUSH = 1.5; // Wegkacheln der Streuner, bis die Wachen bei ihnen sind
/** Kacheln Abstand beim Kämpfen: Schildträger bleiben etwas vor ihnen, Auflauerer im Schatten. */
const REACH = { charge: 2.4, drones: 2.2, shield: 2.6, ambush: 4 };
const CLOSE = 1.7;

/** Letzte Wegkachel, auf der dieser Verteidiger eingreift. Sie steht mit der Rechnung schon fest. */
function lastShot({ outlook }, gun) {
  let n = outlook.holds ? outlook.fallsAt : outlook.shooters.length - 1;
  while (n >= 0 && !outlook.shooters[n].includes(gun)) n--;
  return n;
}

/**
 * Wo die Wachen einer Wachstube oder Streife gerade kämpfen: { x, y, share (0 daheim, 1 am Feind), back }.
 * Sie laufen den Streunern entgegen, begleiten sie und gehen nach ihrem letzten Schlag zurück. Schießen sie
 * dazwischen nicht, bleiben sie bei ihnen. spot: wo die Wache sonst gerade Streife liefe, sonst gilt ihre
 * Wachstube. anchor: wo sie beim ersten Schlag stand. Im Kampf zählt nur diese Stelle, sonst zöge die
 * weiterlaufende Streife sie vor und zurück.
 */
export function squadAt(state, group, { gun, from }, spot = null, anchor = spot) {
  const world = worldFor(state.seed);
  const first = group.points[from];
  const to = lastShot(group, gun);
  let share = Math.max(0, Math.min(1, (group.walked - from) / RUSH));
  const done = group.walked > to + 1;
  if (done) share = Math.max(0, Math.min(share, 1 - (group.walked - to - 1) / RUSH));
  if (group.fading !== null) share *= Math.max(0, 1 - group.fading);
  // Sind die Streuner abgezogen, gehen die Wachen heim.
  if (!group.outlook.holds && group.over > LEAVE_MS) share *= Math.max(0, 1 - (group.over - LEAVE_MS) / (BITE_MS - LEAVE_MS));
  const onRow = (p) => ({ x: p.x, y: first.y + deltaY(world, first.y, p.y) });
  let home;
  if (spot) {
    const [now, then] = [onRow(spot), onRow(anchor)];
    home = { x: now.x + (then.x - now.x) * share, y: now.y + (then.y - now.y) * share };
  } else {
    home = (isHomeSquad(gun) ? gun.rects.slice(0, 1) : gun.rects)
      .map((r) => ({ x: r.x + r.w / 2, y: first.y + deltaY(world, first.y, r.y + r.h / 2) + (r.w > 1 ? 1 : 0) }))
      .reduce((a, b) => (Math.hypot(b.x - first.x, b.y - first.y) < Math.hypot(a.x - first.x, a.y - first.y) ? b : a));
  }
  const there = raiderPoint(group);
  const gap = Math.hypot(home.x - there.x, home.y - there.y);
  const near = REACH[gun.fight] ?? CLOSE;
  const reach = gap > near ? 1 - near / gap : 0;
  // Am Ufer bleiben sie stehen und schießen von dort.
  const go = dryReach(state, world, home, there, share * reach);
  return { x: home.x + (there.x - home.x) * go, y: home.y + (there.y - home.y) * go, share, back: done || group.fading !== null || group.over > LEAVE_MS };
}
