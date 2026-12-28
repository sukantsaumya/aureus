/**
 * "Where should I park this money?" What a sum grows to after tax, for each place people in India keep spare
 * cash, over a chosen period. Government rates come from the day's CCIL data; bank rates are editable defaults.
 *
 * Tax is the part that changes the ranking, so it is modelled by when it is paid:
 * - savings, FDs and bonds: interest taxed every year at the slab rate, so only the after-tax part compounds;
 * - T-bills: the discount is taxed at the slab rate when the bill matures;
 * - liquid funds: taxed at the slab rate only when you sell, so the tax compounds in your favour meanwhile;
 * - arbitrage funds: taxed as equity, 20% if held for 12 months or less (so "1 year" too),
 *   12.5% after that on gains above ₹1.25 lakh.
 * Cess of 4% applies to all of it; surcharge is ignored. Figures checked in December 2026.
 */
import type { Lang } from './i18n';

type L = Record<Lang, string>;

export const SAVINGS_RATE = 2.5; // big banks pay about 2.5% on savings balances (December 2026)
export const FUND_FEE = 0.2; // typical direct-plan expense ratio of a liquid fund, % a year
export const ARB_GAP = 0.5; // arbitrage funds have returned roughly this much less than liquid funds before tax
export const CESS = 0.04;
export const EQUITY_SHORT = 20; // short-term gains on equity funds (held up to 12 months), %
export const EQUITY_LONG = 12.5; // long-term gains on equity funds, %
export const EQUITY_EXEMPT = 125000; // yearly long-term gains free of tax

export interface Horizon {
  id: string;
  years: number;
  label: L;
}

export const HORIZONS: Horizon[] = [
  { id: '3m', years: 0.25, label: { en: '3 months', hi: '3 महीने' } },
  { id: '6m', years: 0.5, label: { en: '6 months', hi: '6 महीने' } },
  { id: '1y', years: 1, label: { en: '1 year', hi: '1 साल' } },
  { id: '3y', years: 3, label: { en: '3 years', hi: '3 साल' } },
  { id: '5y', years: 5, label: { en: '5 years', hi: '5 साल' } },
];

/** Rates in % a year. `gsec` gives today's central government yield for a maturity in years. */
export interface Rates {
  savings: number;
  fd: number;
  bill91: number;
  bill182: number;
  bill364: number;
  gsec: (years: number) => number;
}

export type PlaceId = 'savings' | 'fd' | 'tbill' | 'gsec' | 'liquid' | 'arbitrage';

export interface Outcome {
  id: PlaceId;
  /** Pre-tax rate used, % a year. */
  rate: number;
  /** Amount at the end, after tax. */
  end: number;
  /** Tax paid over the period, in rupees. */
  tax: number;
  /** After-tax return, % a year (compounded). */
  net: number;
  /** For T-bills: which bill; for bonds: the maturity used. */
  detail?: string;
}

const annual = (end: number, amount: number, years: number) => ((end / amount) ** (1 / years) - 1) * 100;

/** Interest taxed each year at `t` (a fraction), the rest compounding at an effective yearly rate `eff`. */
function taxedYearly(amount: number, eff: number, t: number, years: number) {
  const end = amount * (1 + eff * (1 - t)) ** years;
  // What you keep is (1 - t) of the interest earned, so the tax paid is t / (1 - t) of it.
  return { end, tax: ((end - amount) * t) / (1 - t) };
}

/** Grows tax-free and pays tax once, on the gain, at the end. */
function taxedAtEnd(amount: number, rate: number, years: number, taxOf: (gain: number) => number) {
  const gain = amount * ((1 + rate / 100) ** years - 1);
  const tax = taxOf(gain);
  return { end: amount + gain - tax, tax };
}

export function billFor(years: number, r: Rates): { rate: number; name: string } {
  if (years <= 0.25) return { rate: r.bill91, name: '91-day' };
  if (years <= 0.5) return { rate: r.bill182, name: '182-day' };
  return { rate: r.bill364, name: '364-day' };
}

/** Every place, best after-tax outcome first. Government bonds only for periods of 3 years or more. */
export function park(amount: number, years: number, slab: number, r: Rates): Outcome[] {
  const t = (slab / 100) * (1 + CESS);
  const out: Outcome[] = [];
  const add = (id: PlaceId, rate: number, res: { end: number; tax: number }, detail?: string) =>
    out.push({ id, rate, ...res, net: annual(res.end, amount, years), detail });

  // Banks credit savings interest quarterly and compound FDs quarterly.
  const quarterly = (rate: number) => (1 + rate / 400) ** 4 - 1;
  add('savings', r.savings, taxedYearly(amount, quarterly(r.savings), t, years));
  add('fd', r.fd, taxedYearly(amount, quarterly(r.fd), t, years));

  // T-bills: one bill matching the period, or 364-day bills rolled over each year at today's rate.
  const bill = billFor(years, r);
  if (years <= 1) {
    const interest = amount * (bill.rate / 100) * years;
    add('tbill', bill.rate, { end: amount + interest * (1 - t), tax: interest * t }, bill.name);
  } else {
    add('tbill', bill.rate, taxedYearly(amount, bill.rate / 100, t, years), bill.name);
  }

  // A government bond maturing at the end of the period, bought near face value; coupons every six months.
  if (years >= 3) {
    const y = r.gsec(years);
    add('gsec', y, taxedYearly(amount, (1 + y / 200) ** 2 - 1, t, years), `${years}-year`);
  }

  // Liquid funds earn close to 3-month T-bills, minus the fund's fee; taxed at the slab rate when sold.
  const liquid = r.bill91 - FUND_FEE;
  add('liquid', liquid, taxedAtEnd(amount, liquid, years, (g) => g * t));

  // Arbitrage funds: taxed as equity, whatever your slab.
  const arb = liquid - ARB_GAP;
  add(
    'arbitrage',
    arb,
    taxedAtEnd(amount, arb, years, (g) =>
      years <= 1
        ? g * (EQUITY_SHORT / 100) * (1 + CESS)
        : Math.max(0, g - EQUITY_EXEMPT) * (EQUITY_LONG / 100) * (1 + CESS),
    ),
  );

  return out.sort((a, b) => b.end - a.end);
}
