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
