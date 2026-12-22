import { expect, it } from 'vitest';
import { formatAmount } from '../../src/components/format.js';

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
