import { describe, expect, it } from 'vitest';
import { etf, gainTax, type Inputs } from './etf';

const base: Inputs = { amount: 100000, months: 60, growth: 0, fee: 0.5, cost: 0.25, slab: 20, what: 'goldEtf' };

describe('tax on the gain', () => {
  it('gold ETF: 12.5% plus cess only after more than 12 months', () => {
    expect(gainTax('goldEtf', 13, 30)).toEqual({ rate: 13, longTerm: true });
    expect(gainTax('goldEtf', 12, 30).longTerm).toBe(false);
    expect(gainTax('goldEtf', 12, 30).rate).toBeCloseTo(31.2);
  });
  it('gold fund of funds, coins and jewellery: more than 24 months', () => {
    for (const what of ['goldFund', 'physical'] as const) {
      expect(gainTax(what, 24, 20).longTerm).toBe(false);
      expect(gainTax(what, 25, 20)).toEqual({ rate: 13, longTerm: true });
    }
  });
  it('bond ETF: the slab rate however long it is held', () => {
    for (const months of [6, 13, 25, 120]) expect(gainTax('bondEtf', months, 30)).toEqual({ rate: 30 * 1.04, longTerm: false });
  });
});

describe('what is left', () => {
  it('a flat price still loses the fee and the trading costs, with no tax', () => {
    const r = etf(base);
    expect(r.fee).toBeCloseTo(100000 * (1 - 0.995 ** 5), 6); // about ₹2,475
    expect(r.priceChange).toBe(0);
    expect(r.tax).toBe(0);
    expect(r.end).toBeCloseTo((100000 * 0.995 ** 5 * 0.9975) / 1.0025, 6);
  });
  it('a worked example: ₹1 lakh up 10% a year for 2 years, no fee or costs', () => {
    const r = etf({ ...base, months: 24, growth: 10, fee: 0, cost: 0 });
    expect(r.gain).toBeCloseTo(21000);
    expect(r.tax).toBeCloseTo(2730); // 13% of 21,000
    expect(r.end).toBeCloseTo(118270);
  });
  it('gives no ₹1.25 lakh exemption', () => {
    const r = etf({ ...base, months: 24, growth: 10, fee: 0, cost: 0, amount: 500000 });
    expect(r.tax).toBeCloseTo(105000 * 0.13);
  });
  it('the lines add up to the total', () => {
    for (const what of ['goldEtf', 'bondEtf'] as const)
      for (const months of [6, 24, 60, 120])
        for (const growth of [-10, 0, 7, 15]) {
          const r = etf({ ...base, what, months, growth });
          expect(base.amount + r.priceChange - r.fee - r.costs - r.tax).toBeCloseTo(r.end, 6);
          expect(r.tax).toBeGreaterThanOrEqual(0);
        }
  });
});
