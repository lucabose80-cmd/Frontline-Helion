import { deltaY } from './ring.js';

// Wege aus geraden Stücken zwischen Punkten in Weltkacheln. y wird fortlaufend gezählt und darf
// über den Ring hinauslaufen. Später nutzen das auch Straßen, Mauern und Patrouillen.

/** Auf Viertelkacheln, damit alle Geräte gleich rechnen. */
const quarter = (v) => Math.round(v * 4) / 4;

const length = (a, b) => Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));

export function pathLength(points) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += length(points[i - 1], points[i]);
  return sum;
}

/** Die Stelle nach d Kacheln Weg, höchstens das Ende. */
export function pointAlong(points, d) {
  let left = Math.max(0, d);
  for (let i = 1; i < points.length; i++) {
    const step = length(points[i - 1], points[i]);
    if (left < step) {
      const share = left / step;
      const [a, b] = [points[i - 1], points[i]];
      return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
    }
    left -= step;
  }
  const end = points[points.length - 1];
  return { x: end.x, y: end.y };
}

/** Macht aus angetippten Stellen einen Weg auf dem kürzesten Weg um den Ring, auf range gekürzt. */
export function planRoute(world, taps, range = Infinity) {
  const fit = ({ x, y }) => ({ x: quarter(Math.min(world.w - 0.25, Math.max(0.25, x))), y: quarter(y) });
  const points = [fit(taps[0])];
  let left = range;
  for (const tap of taps.slice(1)) {
    const from = points[points.length - 1];
    let to = fit({ x: tap.x, y: from.y + deltaY(world, from.y, tap.y) });
    const step = length(from, to);
    if (step > left) {
      const share = left / step;
      to = fit({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
      if (left >= 0.5) points.push(to);
      break;
    }
    points.push(to);
    left -= step;
  }
  return points;
}
