import { describe, expect, it } from 'vitest';
import { lend } from './lend';

const rs = (x: number) => Math.round(x);

describe('lend', () => {
  it('pays a T-bill once, at the end', () => {
    const r = lend(10000, { years: 1, ytm: 6.73, bill: true });
    expect([rs(r.interest), rs(r.total), r.payments]).toEqual([673, 10673, 1]);
    expect(rs(lend(100000, { years: 0.25, ytm: 6.1077, bill: true }).total)).toBe(101527);
  });

  it('pays a bond every six months, and the payments add up to the interest', () => {
    const r = lend(100000, { years: 5, ytm: 7.1309, bill: false });
    expect([rs(r.perHalf), rs(r.interest), rs(r.total), r.payments]).toEqual([3565, 35655, 135655, 10]);
    const ten = lend(250000, { years: 10, ytm: 7.2517, bill: false });
    expect(ten.payments).toBe(20);
    expect(ten.perHalf * ten.payments).toBeCloseTo(ten.interest, 6);
  });
});
