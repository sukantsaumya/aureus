import { describe, expect, it } from 'vitest';
import type { CurvePoint } from './data';
import { priceFromYield } from './quote';
import { checkQuote, isPlainPricey, type QuoteInput, type QuoteResult } from './quoteCheck';

const point = (security: string, years: number, ytm: number, spread: number | null = null): CurvePoint => ({
  bucket: '', security, issuer: spread === null ? 'Centre' : 'State (SDL)', years, ytm, change_bp: 0, spread_bp: spread,
});
const points = [
  point('364 DTB (23/12/2027)', 1, 6.7),
  point('6.53% GS 2031', 4.5, 7.1),
  point('6.94% GS 2036', 9.5, 7.3),
  point('7.75% Uttar Pradesh SGS 2032', 5.5, 7.85, 70),
  point('7.93% Tamil Nadu SGS 2036', 9.5, 7.9, 60),
];
const base: QuoteInput = { issuer: 'central', coupon: 6.94, maturity: '2036-07-05', freq: 2, kind: 'yield', quote: 7.3, allIn: false, face: 100000, settle: '2026-12-25' };
const run = (q: Partial<QuoteInput>) => checkQuote({ ...base, ...q }, points) as QuoteResult;

describe('verdicts', () => {
  it('uses the listed bond itself, with a 5-point margin', () => {
    expect(run({}).exact?.security).toBe('6.94% GS 2036');
    const at = (quote: number) => run({ quote }).verdict;
    expect([at(7.1), at(7.2), at(7.27), at(7.33), at(7.4), at(7.5)]).toEqual(['too-expensive', 'pricey', 'fair', 'fair', 'good', 'too-good']);
  });

  it('puts the hidden cost in rupees', () => {
    const bond = { coupon: 6.94, maturity: '2036-07-05', freq: 2 as const };
    const cost = (priceFromYield(bond, base.settle, 7.1).clean - priceFromYield(bond, base.settle, 7.3).clean) * 1000;
    expect(run({ quote: 7.1 }).extra).toBeCloseTo(cost, 6);
    expect(run({ quote: 7.5 }).extra).toBeLessThan(0);
  });

  it('allows a wider margin between listed bonds', () => {
    expect(run({ coupon: 7.1, maturity: '2034-04-08', quote: 7.05 }).verdict).toBe('fair');
    expect(run({ coupon: 7.1, maturity: '2034-04-08' }).exact).toBeUndefined();
  });

  it('drops "a little" once a buyer would lose 0.5% a year', () => {
    const far = { coupon: 7.1, maturity: '2034-04-08' }; // no listed bond close by, so the margin is wide
    const gov = run(far).gov;
    const mild = run({ ...far, quote: gov - 0.4 });
    const plain = run({ ...far, quote: gov - 0.55 });
    expect([mild.verdict, isPlainPricey(mild)]).toEqual(['pricey', false]);
    expect([plain.verdict, isPlainPricey(plain)]).toEqual(['pricey', true]);
    expect(isPlainPricey(run({ quote: 6.5 }))).toBe(false); // already "too expensive"
  });

  it('judges a state bond against the range of state yields', () => {
    const r = run({ issuer: 'state', quote: 7.95 });
    expect([r.lo, r.hi].map((x) => +x.toFixed(2))).toEqual([7.9, 8]);
    expect(r.verdict).toBe('fair');
    expect(r.extra).toBeCloseTo(0, 9);
    expect(run({ issuer: 'state', quote: 7.5 }).verdict).toBe('too-expensive');
  });

  it('never judges a company bond', () => {
    const r = run({ issuer: 'corporate', quote: 9, freq: 12 });
    expect(r.verdict).toBeNull();
    expect(r.extra).toBe(0);
    expect(r.diffBp).toBeCloseTo((9 - r.gov) * 100, 6);
  });
});

describe('what it refuses', () => {
  it.each([
    [{ coupon: NaN }, 'dates'],
    [{ maturity: '' }, 'dates'],
    [{ quote: 0 }, 'quote'],
    [{ settle: '2036-07-05' }, 'matured'],
    [{ kind: 'price' as const, quote: 9920 }, 'impossible'],
  ])('%o', (q, problem) => expect(checkQuote({ ...base, ...q }, points)).toEqual({ problem }));
});
