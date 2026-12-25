import { WAVES } from './balance.js';

// Ein Rudel aus Einzelwesen: Jedes Tier hat eigene Lebenspunkte, jeder Verteidiger zielt auf bestimmte Tiere.
// Zusammen haben sie genau die Stärke des Überfalls, und kein Schaden verpufft. Ob die Abwehr hält, hängt also
// nicht davon ab, wer zuerst fällt. Wohl aber, wer am Ende durchkommt.

/** Anteile an den Lebenspunkten: Anführer, besondere Gegner, alle anderen. */
const WEIGHTS = { leader: 5, special: 4, plain: 1 };
/** Schritte je Wegkachel. */
export const BEATS = 4;
/** So viele Tiere trifft eine Granate, so viele Drohnen fallen zugleich über verschiedene her. */
export const SPLASH = 6;
export const BITES = 3;
/** Kampfarten, die einzeln zuschlagen, in der Mitte der Wegkachel. */
const SINGLE = ['shell', 'ambush', 'backstab'];

/** Anführer und besondere Gegner stehen in der Zählung vorn. */
export const bigOnes = (wave) => (WAVES[wave]?.elite ? 1 + WAVES[wave].elite : 0);
const weightOf = (n, wave) => (n >= bigOnes(wave) ? WEIGHTS.plain : n ? WEIGHTS.special : WEIGHTS.leader);

// Aufstellung. Die Großen haben feste Plätze, die übrigen verteilen sich gleichmäßig auf die Breite.
const BIG = [[0, 0], [2.6, -3], [3.2, 2.7], [5.6, -0.6], [6.4, 4]];

/** Platz von Tier n: [Kacheln hinter dem Ersten, Kacheln neben dem Weg]. Je größer das Rudel, desto breiter. */
export function packSpot(n, size, wave) {
  const big = bigOnes(wave);
  if (n < big) return BIG[n];
  if (!n) return [0, 0];
  const wide = size > 20 ? 4.6 : size > 10 ? 3.2 : 1.8;
  const long = size > 20 ? 7 : size > 10 ? 4.5 : 2.6;
  return [0.6 + long * ((n * 0.754878) % 1), wide * (2 * ((n * 0.56984) % 1) - 1)];
}

/**
 * Der Kampf Tier für Tier. list: Verteidiger mit fight und hits (Schaden je Wegkachel, schon mit Versorgung),
 * last: letzte Wegkachel, holds und fallsAt wie in raidOutlook.
 * Gibt zurück: falls (je Tier die Stelle auf dem Weg in Kacheln, an der es fällt, oder null),
 * aims (je Verteidiger und Wegkachel die Nummern der Ziele, eine je Schritt, oder null),
 * wounds (je großem Tier [Stelle, Anteil Leben] nach jedem Treffer).
 */
export function fightPack({ strength, size, wave, list, last, holds, fallsAt }) {
  const weights = Array.from({ length: size }, (_, n) => weightOf(n, wave));
  const sum = weights.reduce((a, b) => a + b, 0);
  const full = weights.map((w) => (strength * w) / sum);
  const life = [...full];
  const spots = weights.map((_, n) => packSpot(n, size, wave));
  const falls = weights.map(() => null);
  const wounds = Array.from({ length: Math.min(size, bigOnes(wave)) }, () => []);
  const front = weights.map((_, n) => n).sort((a, b) => spots[a][0] - spots[b][0] || a - b);
  const strong = weights.map((_, n) => n).sort((a, b) => weights[b] - weights[a] || spots[a][0] - spots[b][0] || a - b);
  const small = weights.map((_, n) => n).sort((a, b) => weights[a] - weights[b] || spots[a][0] - spots[b][0] || a - b);
  const none = strength * 1e-9;

  /** amount Schaden an Tier n, gibt zurück, was übrig bleibt. */
  const wound = (n, amount, at) => {
    const taken = Math.min(life[n], amount);
    life[n] -= taken;
    if (life[n] <= none) {
      falls[n] = at;
      for (const order of [front, strong, small]) order.splice(order.indexOf(n), 1);
    }
    if (wounds[n]) wounds[n].push([at, Math.max(0, life[n] / full[n])]);
    return amount - taken;
  };
  /** Erst first zu gleichen Teilen, der Rest geht der Reihe nach weiter. */
  const spend = (amount, first, order, at) => {
    let rest = 0;
    for (const n of first) rest += wound(n, amount / first.length, at);
    if (rest <= none) return;
    for (const n of [...order]) {
      if (rest <= none) return;
      if (falls[n] === null) rest = wound(n, rest, at);
    }
  };

  const aims = list.map((d) => d.hits.map((hit) => (hit > 0 ? [] : null)));
  const locks = new Map(); // wen ein Strahl gerade festhält
  const end = holds ? fallsAt : last;
  for (let tile = 0; tile <= end; tile++) {
    const here = list.map((d, g) => ({ d, g })).filter(({ d }) => d.hits[tile] > 0);
    if (!here.length) continue;
    for (let beat = 0; beat < BEATS; beat++) {
      here.forEach(({ d, g }, k) => {
        if (!front.length) return;
        const single = SINGLE.includes(d.fight);
        const at = Math.min(last, single ? tile + 0.5 : tile + (beat + (k + 1) / (here.length + 1)) / BEATS);
        let first = [front[0]];
        let order = front;
        if (d.fight === 'beam') {
          // Ein Strahl bleibt am Ziel, bis es fällt, und sucht sich dann das stärkste, das noch keiner hat.
          let lock = locks.get(g);
          if (lock === undefined || falls[lock] !== null) {
            const taken = new Set([...locks].filter(([other]) => other !== g).map(([, n]) => n));
            lock = strong.find((n) => !taken.has(n)) ?? strong[0];
            locks.set(g, lock);
          }
          first = [lock];
          order = strong;
        } else if (d.fight === 'swarm' || d.fight === 'drones') {
          // Viele kleine Bisse: Erst fallen die Schwachen.
          order = small;
          first = Array.from({ length: Math.min(BITES, order.length) }, (_, i) => order[(k * BITES + i) % order.length]);
          first = [...new Set(first)];
        } else if (single && d.fight !== 'shell') {
          order = strong;
          first = [strong[0]];
        } else if (d.fight === 'shell') {
          // Die Granate schlägt mitten in die vordersten und trifft alle rundherum.
          const middle = spots[front[Math.min(front.length - 1, 2 + 2 * k)]];
          const far = (n) => (spots[n][0] - middle[0]) * (spots[n][0] - middle[0]) + (spots[n][1] - middle[1]) * (spots[n][1] - middle[1]);
          order = [...front].sort((a, b) => far(a) - far(b) || a - b);
          first = order.slice(0, SPLASH);
        }
        aims[g][tile].push(first[0]);
        if (single && beat !== BEATS / 2) return;
        spend(single ? d.hits[tile] : d.hits[tile] / BEATS, first, order, at);
      });
    }
  }
  // Rundungsreste: Hält die Abwehr, ist keiner mehr übrig.
  if (holds) falls.forEach((at, n) => at === null && (falls[n] = Math.min(last, end + 1 - 0.5 / BEATS)));
  return { falls, aims, wounds };
}
