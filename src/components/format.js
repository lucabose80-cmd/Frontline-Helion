import { RESOURCES } from '../game/resources.js';
const UNITS = [
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
];

/** Kurzform für enge Anzeigen: 950, 1,2k, 34k, 5,6M. Rundet immer ab. */
export function formatAmount(value) {
  const n = Math.floor(value);
  for (const [size, unit] of UNITS) {
    if (n < size) continue;
    const tenths = Math.floor(n / (size / 10));
    const short = tenths < 100 ? tenths / 10 : Math.floor(tenths / 10);
    return String(short).replace('.', ',') + unit;
  }
  return String(n);
}

/** Mit Vorzeichen und höchstens einer Nachkommastelle: +45, −7,5, 0. */
export function signed(value) {
  const amount = Math.round(Math.abs(value) * 10) / 10;
  if (!amount) return '0';
  const text = amount < 1000 ? String(amount).replace('.', ',') : formatAmount(amount);
  return `${value < 0 ? '−' : '+'}${text}`;
}

/** Dauer für Knöpfe: 30 s, 1,5 min, 25 min, 1 h, 8 h. */
export function formatDuration(seconds) {
  if (seconds < 60) return `${seconds} s`;
  const [value, unit] = seconds < 3600 ? [seconds / 60, 'min'] : [seconds / 3600, 'h'];
  return `${String(Math.round(value * 10) / 10).replace('.', ',')} ${unit}`;
}

/** Restzeit als 0:25, 12:00 oder 7:59:59. Rundet auf, damit nie 0:00 bei laufendem Bau steht. */
export function formatCountdown(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(total % 60)}` : `${m}:${two(total % 60)}`;
}

/** Reisezeit: 16 min, 4 h 5 min. */
export function formatTravel(seconds) {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Kosten je Rohstoff als Text, z. B. "2.000 Legierung, 100 Titan". */
export function costText(cost) {
  return Object.entries(cost)
    .map(([id, amount]) => `${formatAmount(Math.ceil(amount))} ${RESOURCES.find((r) => r.id === id).name}`)
    .join(', ');
}
