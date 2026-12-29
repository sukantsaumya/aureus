import { expect, it } from 'vitest';
import { rupeeDigits } from './format';

it('reads whole rupees from typed or pasted amounts', () => {
  expect(rupeeDigits('1,50,000')).toBe('150000');
  expect(rupeeDigits('1,50,000.75')).toBe('150000');
  expect(rupeeDigits('Rs. 1,50,000.00')).toBe('150000');
  expect(rupeeDigits('₹ 2500')).toBe('2500');
  expect(rupeeDigits('abc')).toBe('');
});
