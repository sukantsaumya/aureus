import { describe, expect, it } from 'vitest';
import { park, type PlaceId, type Rates } from './park';

const rates: Rates = { savings: 2.5, fd: 6.6, bill91: 6.13, bill182: 6.64, bill364: 6.73, gsec: (y) => 6.7 + 0.1 * y };
const get = (o: ReturnType<typeof park>, id: PlaceId) => o.find((x) => x.id === id)!;

describe('where to park money', () => {
  it('with no tax, a liquid fund simply compounds at its rate', () => {
    const lf = get(park(100000, 3, 0, rates), 'liquid');
    expect(lf.tax).toBe(0);
    expect(lf.end).toBeCloseTo(100000 * (1 + lf.rate / 100) ** 3, 6);
  });

  it('taxes FD interest every year at slab plus cess', () => {
    const fd = get(park(100000, 1, 30, rates), 'fd');
    const interest = 100000 * ((1 + 6.6 / 400) ** 4 - 1);
    expect(fd.tax).toBeCloseTo(interest * 0.312, 6);
    expect(fd.end).toBeCloseTo(100000 + interest * 0.688, 6);
  });

  it('pays a T-bill held to maturity as simple interest, taxed at the end', () => {
    const tb = get(park(100000, 0.25, 20, rates), 'tbill');
    expect(tb.detail).toBe('91-day');
    expect(tb.end).toBeCloseTo(100000 + 100000 * 0.0613 * 0.25 * (1 - 0.208), 6);
  });

  it('defers fund tax, so a liquid fund beats a T-bill roll at the same rate over years', () => {
    const r = { ...rates, bill364: rates.bill91 - 0.2 };
    const o = park(100000, 5, 30, r);
    expect(get(o, 'liquid').end).toBeGreaterThan(get(o, 'tbill').end);
  });

  it('makes arbitrage funds win for high slabs and lose for low ones', () => {
    const high = park(100000, 1, 30, rates);
    expect(get(high, 'arbitrage').end).toBeGreaterThan(get(high, 'liquid').end);
    const none = park(100000, 1, 0, rates);
    expect(get(none, 'arbitrage').end).toBeLessThan(get(none, 'liquid').end);
  });

  it('taxes arbitrage gains at 20% up to and including 12 months and exempts ₹1.25 lakh after', () => {
    const short = get(park(100000, 0.5, 30, rates), 'arbitrage');
    const gain = 100000 * ((1 + short.rate / 100) ** 0.5 - 1);
    expect(short.tax).toBeCloseTo(gain * 0.208, 6);
    const year = get(park(100000, 1, 30, rates), 'arbitrage'); // exactly 12 months is still short-term
    expect(year.tax).toBeCloseTo(100000 * (year.rate / 100) * 0.208, 6);
    expect(get(park(100000, 5, 30, rates), 'arbitrage').tax).toBe(0); // gain well under ₹1.25 lakh
    const big = get(park(1e7, 5, 30, rates), 'arbitrage');
    const bigGain = 1e7 * ((1 + big.rate / 100) ** 5 - 1);
    expect(big.tax).toBeCloseTo((bigGain - 125000) * 0.13, 4);
  });

  it('offers a government bond only for 3 years or more, and ranks best first', () => {
    expect(park(100000, 1, 20, rates).some((x) => x.id === 'gsec')).toBe(false);
    const o = park(100000, 5, 20, rates);
    expect(get(o, 'gsec').rate).toBeCloseTo(7.2, 6);
    for (let i = 1; i < o.length; i++) expect(o[i - 1].end).toBeGreaterThanOrEqual(o[i].end);
    expect(o.at(-1)!.id).toBe('savings');
  });
});
