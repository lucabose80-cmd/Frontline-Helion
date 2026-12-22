import { expect, it } from 'vitest';
import { formatAmount, formatCountdown, formatDuration } from '../../src/components/format.js';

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
