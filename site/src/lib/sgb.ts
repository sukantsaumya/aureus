/**
 * Sovereign Gold Bond cash flows, tax and after-tax return.
 * A line-for-line port of src/sgb.py; tests/sgb-parity checks both give the same
 * numbers on the same cases.
 *
 * Scheme (RBI): 8-year tenure; early redemption from year 5 on interest dates;
 * 2.5% a year on the issue price, paid half-yearly.
 * Tax (Budget 2026, from 1 April 2026): see gainTaxRule.
 */

export const COUPON = 0.025;
export const TENURE_YEARS = 8;
export const EARLY_EXIT_AFTER_YEARS = 5;
export const LTCG_RATE = 0.125;
export const CESS = 0.04;
export const RULE_CHANGE = '2026-04-01';

/** ISO date (YYYY-MM-DD) helpers in UTC, so time zones never shift a day. */
export type ISODate = string;

const toDate = (d: ISODate) => new Date(`${d}T00:00:00Z`);
const toISO = (d: Date): ISODate => d.toISOString().slice(0, 10);

/** Add months, clamping the day to the month's length (like dateutil's relativedelta). */
export function addMonths(d: ISODate, months: number): ISODate {
  const x = toDate(d);
  const y = x.getUTCFullYear();
  const m = x.getUTCMonth() + months;
  const targetY = y + Math.floor(m / 12);
  const targetM = ((m % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  return toISO(new Date(Date.UTC(targetY, targetM, Math.min(x.getUTCDate(), lastDay))));
}

export const daysBetween = (a: ISODate, b: ISODate) =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);

export interface Holding {
  issueDate: ISODate;
  issuePrice: number; // rupees per gram
  grams: number;
  boughtAtIssue: boolean;
  purchaseDate?: ISODate; // exchange purchases only
  purchasePrice?: number; // rupees per gram, exchange purchases only
}

export const maturity = (h: Holding) => addMonths(h.issueDate, 12 * TENURE_YEARS);
export const costDate = (h: Holding) => (h.boughtAtIssue ? h.issueDate : h.purchaseDate!);
export const costPerGram = (h: Holding) => (h.boughtAtIssue ? h.issuePrice : h.purchasePrice!);

export const interestDates = (h: Holding): ISODate[] =>
  Array.from({ length: 2 * TENURE_YEARS }, (_, k) => addMonths(h.issueDate, 6 * (k + 1)));

/** Dates RBI accepts redemption: interest dates from the end of year 5, then maturity. */
export function exitDates(h: Holding): ISODate[] {
  const first = addMonths(h.issueDate, 12 * EARLY_EXIT_AFTER_YEARS);
  return interestDates(h).filter((d) => d >= first);
}

export function validate(h: Holding): void {
  if (!(h.grams > 0) || !(h.issuePrice > 0)) throw new Error('Grams and issue price must be positive.');
  if (!h.boughtAtIssue) {
    if (!h.purchaseDate || !(h.purchasePrice! > 0))
      throw new Error('Add the date and price you bought at.');
    if (!(h.issueDate <= h.purchaseDate && h.purchaseDate < maturity(h)))
      throw new Error('The purchase date must be between the issue date and maturity.');
  }
}

export interface GainTax {
  rate: number; // including cess
  rule: string;
  contested: boolean;
  exempt: boolean;
  /** Which rule applied, so the page can word it in any language. */
  kind: 'old-rule' | 'held-to-maturity' | 'early-redemption' | 'exchange';
  longTerm: boolean;
}

export function gainTaxRule(h: Holding, redemption: ISODate, slab: number): GainTax {
  if (redemption < RULE_CHANGE)
    return { rate: 0, rule: 'Tax-free: redeemed with RBI before 1 April 2026, under the old rule.', contested: false, exempt: true, kind: 'old-rule', longTerm: true };
  const atMaturity = redemption >= maturity(h);
  if (h.boughtAtIssue && atMaturity)
    return { rate: 0, rule: 'Tax-free: you subscribed at issue and held to maturity.', contested: false, exempt: true, kind: 'held-to-maturity', longTerm: true };
  const longTerm = daysBetween(costDate(h), redemption) > 365;
  const rate = (longTerm ? LTCG_RATE : slab) * (1 + CESS);
  const term = longTerm ? 'long-term, 12.5%' : 'short-term, at your slab rate';
  if (h.boughtAtIssue)
    return {
      rate,
      rule: `Taxable (${term}): early redemption, per NISM's reading of Budget 2026.`,
      contested: true,
      exempt: false,
      kind: 'early-redemption',
      longTerm,
    };
  return {
    rate,
    rule: `Taxable (${term}): bonds bought on the exchange lost the exemption, even at maturity.`,
    contested: false,
    exempt: false,
    kind: 'exchange',
    longTerm,
  };
}

/** Annualised return of dated cash flows (Brent-free bisection on NPV; robust and plenty fast). */
export function xirr(flows: [ISODate, number][]): number {
  const t0 = flows[0][0];
  const ts = flows.map(([d]) => daysBetween(t0, d) / 365.25);
  const npv = (r: number) => flows.reduce((s, [, a], i) => s + a / (1 + r) ** ts[i], 0);
  let lo = -0.99;
  let hi = 10;
  let flo = npv(lo);
  if (flo * npv(hi) > 0) return NaN;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fm = npv(mid);
    if (Math.abs(fm) < 1e-9 || hi - lo < 1e-12) return mid;
    if (flo * fm < 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

export interface Result {
  redemptionDate: ISODate;
  redemptionPrice: number;
  invested: number;
  interestGross: number;
  interestTax: number;
  redemptionValue: number;
  capitalGain: number;
  gainTax: number;
  tax: GainTax;
  netReceived: number;
  netProfit: number;
  xirr: number;
  cashFlows: { date: ISODate; label: string; amount: number }[];
}

export function evaluate(h: Holding, redemption: ISODate, redemptionPrice: number, slab: number): Result {
  validate(h);
  if (!exitDates(h).includes(redemption))
    throw new Error('Redemption has to be on an RBI exit date (from year 5) or at maturity.');
  if (redemption <= costDate(h)) throw new Error('Redemption has to come after the purchase.');

  const invested = costPerGram(h) * h.grams;
  const coupon = (h.issuePrice * h.grams * COUPON) / 2;
  const interestTaxRate = slab * (1 + CESS);

  const flows: [ISODate, number][] = [[costDate(h), -invested]];
  const cashFlows: Result['cashFlows'] = [{ date: costDate(h), label: 'You invest', amount: -invested }];
  let interestGross = 0;
  for (const d of interestDates(h)) {
    if (costDate(h) < d && d <= redemption) {
      interestGross += coupon;
      flows.push([d, coupon * (1 - interestTaxRate)]);
      cashFlows.push({ date: d, label: 'Interest (after tax)', amount: coupon * (1 - interestTaxRate) });
    }
  }

  const value = redemptionPrice * h.grams;
  const gain = value - invested;
  const tax = gainTaxRule(h, redemption, slab);
  const gainTax = Math.max(gain, 0) * tax.rate;
  flows[flows.length - 1] = [flows[flows.length - 1][0], flows[flows.length - 1][1] + value - gainTax];
  cashFlows.push({ date: redemption, label: 'Redemption (after tax)', amount: value - gainTax });

  const interestTax = interestGross * interestTaxRate;
  const netReceived = interestGross - interestTax + value - gainTax;
  return {
    redemptionDate: redemption,
    redemptionPrice,
    invested,
    interestGross,
    interestTax,
    redemptionValue: value,
    capitalGain: gain,
    gainTax,
    tax,
    netReceived,
    netProfit: netReceived - invested,
    xirr: xirr(flows),
    cashFlows,
  };
}

export function projectPrice(todayPrice: number, today: ISODate, when: ISODate, growth: number): number {
  const years = Math.max(daysBetween(today, when), 0) / 365.25;
  return todayPrice * (1 + growth) ** years;
}
