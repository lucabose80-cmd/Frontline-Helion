import { expect, it } from 'vitest';
import { formatAmount, formatCountdown, formatDuration, formatTravel } from '../../src/components/format.js';

it.each([
  [0, '0'],
  [999.9, '999'],
  [1000, '1k'],
  [1290, '1,2k'],
  [34999, '34k'],
  [999999, '999k'],
  [5600000, '5,6M'],
  [2e9, '2G'],
])('kürzt %s zu %s', (value, expected) => {
  expect(formatAmount(value)).toBe(expected);
});

it('schreibt Dauer und Restzeit kurz', () => {
  expect([30, 90, 1500, 28800].map(formatDuration)).toEqual(['30 s', '1,5 min', '25 min', '8 h']);
  expect([0.2, 25, 720, 28799].map(formatCountdown)).toEqual(['0:01', '0:25', '12:00', '7:59:59']);
});
it('schreibt Reisezeiten in Minuten und Stunden', () => {
  expect([60 * 16, 3600, 3600 * 4 + 300].map(formatTravel)).toEqual(['16 min', '1 h', '4 h 5 min']);
});
