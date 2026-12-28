/**
 * The price checker's judgement, kept apart from its screens: what a quote yields, what similar bonds yield, and the gap
 * between them in rupees. The bond maths itself is in quote.ts.
 */
import type { CurvePoint } from './data';
import { fairYield, priceFromYield, yieldFromPrice, type Benchmark, type FairYield, type Priced, type QuoteBond } from './quote';

export type Issuer = 'central' | 'state' | 'corporate';
export type Verdict = 'too-expensive' | 'pricey' | 'fair' | 'good' | 'too-good';
/** From this far below the market yield (basis points), "a little pricey" is too kind: the page says "pricey". */
export const PRICEY_BP = 50;
export const isPlainPricey = (r: Pick<QuoteResult, 'verdict' | 'gapBp'>) => r.verdict === 'pricey' && r.gapBp >= PRICEY_BP - 1e-6;

export type QuoteProblem = 'dates' | 'quote' | 'matured' | 'impossible';

export interface QuoteInput {
  issuer: Issuer;
  coupon: number; // % a year
  maturity: string; // ISO date
  freq: 1 | 2 | 4 | 12; // used for company bonds only; government bonds pay twice a year
  kind: 'price' | 'yield';
  quote: number; // price per ₹100, or yield in %
  allIn: boolean; // the price already includes accrued interest
  face: number; // ₹ of face value
  settle: string; // ISO date
}

export interface QuoteResult {
  ytm: number;
  priced: Priced;
  /** The listed central bond this is, when CCIL lists it. Otherwise the benchmark is read between `fair.below` and `fair.above`. */
  exact?: CurvePoint;
  fair: FairYield;
  gov: number;
  /** What similar bonds yield. One number for central bonds, a range for state bonds. */
  lo: number;
  hi: number;
  /** Rupees more (or, if negative, less) than the market price, on `face`. 0 for company bonds. */
  extra: number;
  /** What the buyer hands over, interest built up included. */
  pay: number;
  /** What 0.01% of yield is worth on `face`. */
  perBp: number;
  /** Yield minus the middle of the similar bonds' range (or minus the government yield, for company bonds), in basis points. */
  diffBp: number;
  /** null for company bonds, which can't be judged this way. `gapBp` is how far outside the similar bonds' range it sits. */
  verdict: Verdict | null;
  gapBp: number;
  /** Lowest and highest extra yield of today's state bonds over central ones, in basis points. */
  stateSpread: [number, number] | null;
}

const couponOf = (name: string) => parseFloat(name.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? 'NaN');
const yearOf = (name: string) => name.match(/(\d{4})\D*$/)?.[1];

export function checkQuote(q: QuoteInput, points: CurvePoint[]): QuoteResult | { problem: QuoteProblem } {
  if (!(q.coupon >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(q.maturity)) return { problem: 'dates' };
  if (!(q.quote > 0)) return { problem: 'quote' };
  if (q.settle >= q.maturity) return { problem: 'matured' };

  const bond: QuoteBond = { coupon: q.coupon, maturity: q.maturity, freq: q.issuer === 'corporate' ? q.freq : 2 };
  let ytm = q.quote;
  if (q.kind === 'price') {
    try {
      ytm = yieldFromPrice(bond, q.settle, q.quote, q.allIn);
    } catch {
      return { problem: 'impossible' };
    }
  }
  const priced = priceFromYield(bond, q.settle, ytm);

  // The government benchmark: an exact CCIL match if this is a listed central bond, else interpolate.
  const centre: Benchmark[] = points.filter((p) => p.issuer === 'Centre').map(({ security, years, ytm }) => ({ security, years, ytm }));
  const exact =
    q.issuer === 'central'
      ? points.find((p) => p.issuer === 'Centre' && Math.abs(couponOf(p.security) - q.coupon) < 1e-6 && yearOf(p.security) === q.maturity.slice(0, 4))
      : undefined;
  const fair = fairYield(centre, priced.years);
  const gov = exact ? exact.ytm : fair.ytm;

  // What "fair" means for each issuer.
  const spreads = points.filter((p) => p.issuer !== 'Centre' && p.spread_bp !== null).map((p) => p.spread_bp!);
  const stateSpread: [number, number] | null = spreads.length ? [Math.min(...spreads), Math.max(...spreads)] : null;
  let lo = gov;
  let hi = gov;
  let tol = exact ? 5 : fair.nearestGap <= 1 ? 10 : 20;
  if (q.issuer === 'state' && stateSpread) {
    lo = gov + stateSpread[0] / 100;
    hi = gov + stateSpread[1] / 100;
    tol = 10;
  }

  const base = { ytm, priced, exact, fair, gov, lo, hi, stateSpread };
  const pay = (priced.dirty / 100) * q.face;
  const perBp = ((priceFromYield(bond, q.settle, ytm - 0.01).dirty - priced.dirty) / 100) * q.face;
  if (q.issuer === 'corporate') return { ...base, pay, perBp, extra: 0, diffBp: (ytm - gov) * 100, verdict: null, gapBp: 0 };

  const fairPrice = priceFromYield(bond, q.settle, q.issuer === 'state' ? Math.max(Math.min(ytm, hi), lo) : gov);
  const extra = ((priced.clean - fairPrice.clean) / 100) * q.face;
  const under = (lo - ytm) * 100; // positive: earns less than similar bonds, so the price is high
  const over = (ytm - hi) * 100; // positive: earns more than even the best of them
  const verdict: Verdict =
    under > 3 * tol ? 'too-expensive' : under > tol ? 'pricey' : over > 3 * tol ? 'too-good' : over > tol ? 'good' : 'fair';
  return { ...base, pay, perBp, extra, diffBp: (ytm - (lo + hi) / 2) * 100, verdict, gapBp: Math.max(under, over, 0) };
}
