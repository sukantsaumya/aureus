import { describe, expect, it } from 'vitest';
import { price } from './bond';
import { NO_FILTERS, PAGE, WHEN, matches, packRows, readFilters, search, unpackRows, writeFilters, yieldText, type Filters } from './bondRows';
import { bondsData, oddYield, payout, toRow, yieldOf, type Bond } from './bonds';

const bonds = bondsData.bonds;
const rows = bonds.map((b) => toRow(b, 'en'));
const gsec: Bond = {
  isin: 'IN0020000000', symbol: 'X', kind: 'gsec', title: '7% Government of India 2031', nse_name: '', issuer: 'Government of India', issuer_code: null,
  state: null, coupon: 7, maturity: '2031-06-30', maturity_exact: false, years: 4.5, face: 100, price: 98, last_traded: '2026-12-24', ytm: 7.5, ytm_pm: 0,
  duration: 3.8, change_1m_pct: 0, days_traded_3m: 60, value_3m: 1, history: [['2026-12-24', 98]],
};
const ok = (b: Bond) => {
  const p = payout(b);
  if (typeof p === 'string') throw new Error(p);
  return p;
};

describe('the packed rows', () => {
  it('come back exactly as they went in', () => expect(unpackRows(packRows(rows))).toEqual(rows));
});

describe('filters in the address', () => {
  it('survive a round trip', () => {
    const f: Filters = { q: 'tamil 2031', who: 'sdl', when: '4-6', state: 'Tamil Nadu', easy: true, sort: 'yield', n: 60 };
    expect(readFilters(writeFilters(f))).toEqual(f);
    expect(writeFilters(NO_FILTERS)).toBe('');
  });
  it('ignore anything unknown', () =>
    expect(readFilters('?who=me&when=constructor&sort=x&n=-4&state=Goa')).toEqual({ ...NO_FILTERS, n: PAGE }));
  it('put every bond in exactly one length', () => {
    for (const r of rows) expect(Object.keys(WHEN).filter((when) => matches(r, { ...NO_FILTERS, when }))).toHaveLength(1);
  });
  it('find government bonds due in about five years', () => {
    const found = search(rows, { ...NO_FILTERS, who: 'gsec', when: '4-6' });
    expect(found.length).toBe(bonds.filter((b) => b.kind === 'gsec' && b.years >= 4 && b.years < 6).length);
    expect(found.length).toBeGreaterThan(0);
  });
  it('sort unbelievable and missing yields last', () => {
    const list = search(rows, { ...NO_FILTERS, sort: 'yield' });
    const firstBad = list.findIndex((r) => r.odd || r.ytm === null);
    expect(list.slice(firstBad).every((r) => r.odd || r.ytm === null)).toBe(true);
  });
});

describe('what ₹10,000 would pay', () => {
  it('counts whole bonds, half-yearly interest and the money back', () =>
    expect(ok(gsec)).toMatchObject({ units: 102, cost: 9996, back: 10200, yearly: 714, each: 357, interest: 3213, approx: true }));
  it('counts real payment dates when the maturity date is known', () => {
    const p = ok({ ...gsec, maturity: '2028-06-24', maturity_exact: true, years: 1.5 });
    // asof moves daily, so count the dates the way a calendar would
    const left = (Date.parse('2028-06-24') - Date.parse(bondsData.asof)) / (365.25 * 86_400_000);
    if (left > 0) expect(p.interest! / p.each!).toBeCloseTo(Math.ceil(left * 2 - 0.02), 0);
  });
  it('shows one bond when ₹10,000 is too little', () => expect(ok({ ...gsec, kind: 'corporate', face: 100_000, price: 99_000 })).toMatchObject({ units: 1, single: true, each: null }));
  it('never shows a T-bill figure worked out from an old price or a last-month yield', () => {
    const day = (n: number) => new Date(Date.parse(bondsData.asof) + n * 86_400_000).toISOString().slice(0, 10);
    const bill: Bond = { ...gsec, kind: 'tbill', coupon: 0, price: 99, maturity: day(60), maturity_exact: true, years: 60 / 365.25, ytm: 6.14, last_traded: day(-1) };
    expect(ok(bill)).toMatchObject({ units: 101, cost: 9999, back: 10100 });
    expect(payout({ ...bill, last_traded: day(-20) })).toBe('stale');
    expect(oddYield({ ...bill, last_traded: day(-20) })).toBe(true);
    expect(payout({ ...bill, price: 100.9, ytm: null })).toBe('overpriced');
    expect(yieldOf({ ...bill, maturity: day(7), years: 0.02, ytm: 1.43 })).toBeNull();
  });
  it('refuses to guess', () => {
    expect(payout({ ...gsec, face: null })).toBe('face');
    expect(payout({ ...gsec, kind: 'corporate', coupon: null })).toBe('coupon');
    expect(payout({ ...gsec, kind: 'corporate', coupon: 0 })).toBe('zero');
    expect(payout({ ...gsec, kind: 'corporate', coupon: 0, maturity: bondsData.asof, years: 0 })).toBe('zero');
    expect(payout({ ...gsec, ytm: 18 })).toBe('odd');
    expect(payout({ ...gsec, price: 150, ytm: null })).toBe('overpriced');
    expect(payout({ ...gsec, maturity: bondsData.asof })).toBe('due');
    expect(ok({ ...gsec, years: 1.5 }).interest).toBeNull();
  });
  it('agrees with the published yields: discounting the same payments gives the price, less the interest built up in it', () => {
    const sample = bonds.filter((b) => (b.kind === 'gsec' || b.kind === 'sdl') && b.ytm != null && !oddYield(b));
    expect(sample.length).toBeGreaterThan(100);
    for (const b of sample) {
      const again = price({ coupon: b.coupon!, years: Math.round(b.years * 2) / 2 }, b.ytm!);
      const builtUp = b.price - again; // from nothing to one half-yearly payment, give or take the rounding of the term
      expect(builtUp, b.title).toBeGreaterThan(-1);
      expect(builtUp, b.title).toBeLessThan(b.coupon! / 2 + 1);
      expect(ok(b).yearly / ok(b).back).toBeCloseTo(b.coupon! / 100, 10);
    }
  });
});

describe('yieldText', () => {
  it('shows no more than we know', () => {
    expect(yieldText(7.24, 0.01)).toBe('7.24%');
    expect(yieldText(7.41, 0.27)).toBe('~7.4%');
    expect(yieldText(5.9, 0.76)).toBe('5.1–6.7%');
  });
});
