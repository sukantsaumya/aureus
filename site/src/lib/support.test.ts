import { expect, it } from 'vitest';
import { SUPPORT, qr, upiLink } from './support';

it('has somewhere for tips to go', () => {
  expect(SUPPORT.upi || SUPPORT.coffee, 'fill in SUPPORT before publishing').toBeTruthy();
  if (SUPPORT.upi) { expect(SUPPORT.upi).toMatch(/^[\w.-]+@[a-zA-Z]+$/); expect(SUPPORT.name).toBeTruthy(); }
  if (SUPPORT.coffee) expect(SUPPORT.coffee).toMatch(/^https:\/\/(www\.)?buymeacoffee\.com\/[\w.-]+$/);
});

it('makes a UPI link and a code for it', () => {
  const link = upiLink({ upi: 'a.b@bank', name: 'A B', coffee: '' });
  expect(link).toBe('upi://pay?pa=a.b@bank&pn=A%20B&tn=Aureus&cu=INR');
  expect(qr(link).size).toBeGreaterThan(29);
});
