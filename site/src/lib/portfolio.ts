/**
 * What someone's holdings add up to. Facts and sums only: nothing here says buy, sell or hold, which in India
 * takes a SEBI registration. Browser-safe: bond details come from /data/portfolio.json, not from bonds.json.
 */
import type { Kind } from './bondRows';
import { schedule } from './quote';

/** One bond, as /data/portfolio.json carries it. */
export interface Known {
  isin: string;
  symbol: string;
  kind: Kind;
  en: string;
  hi: string;
  issuer: string;
  coupon: number | null;
  maturity: string;
  /** False when only the year is published; `maturity` is then the middle of that year. */
  exact: boolean;
  face: number | null;
  price: number;
  traded: string;
}
export interface PortfolioData {
  asof: string;
  yield10y: number;
  gold: number;
  bonds: Known[];
}
export interface Holding {
  code: string;
  name: string;
  units: number;
  avg: number | null;
  last: number | null;
  /** The maturity date its owner typed in. */
  matures: string | null;
}
export type Group = 'gov' | 'gold' | 'company' | 'funds' | 'shares' | 'other';
export interface Line {
  h: Holding;
  bond: Known | null;
  group: Group;
  price: number | null;
  value: number | null;
  /** Value less cost; null when either is unknown. */
  gain: number | null;
  /** A year's interest at the coupon; null when it can't be worked out. */
  yearly: number | null;
  /** The maturity date, if known to the day. */
  due: string | null;
  over: boolean;
}
export interface Payment { date: string; amount: number; code: string; final: boolean }
export interface Summary {
  lines: Line[];
  value: number;
  /** Cost and gain cover only the holdings with both a price and a cost. */
  cost: number;
  gain: number;
  missing: number;
  yearly: number;
  groups: { group: Group; value: number; share: number }[];
  /** Face value coming back, by year, bonds only. */
  ladder: { year: string; amount: number }[];
  payments: Payment[];
  biggest: { issuer: string; share: number } | null;
}

/** Kite writes a bond's symbol with its series: 754GS2036-GS. */
const bare = (s: string) => s.replace(/-[A-Z0-9]{1,2}$/, '');

export function finder(bonds: Known[]) {
  const by = new Map<string, Known>();
  for (const b of bonds) by.set(b.symbol, b);
  for (const b of bonds) by.set(b.isin, b);
  return (code: string): Known | null => by.get(code) ?? by.get(bare(code)) ?? null;
}

/** What an ISIN says about itself. INF: a fund or ETF. IN then a digit: government. INE…01…: shares; other INE: a company's debt. */
function groupOf(code: string, bond: Known | null): Group {
  if (bond) return bond.kind === 'sgb' ? 'gold' : bond.kind === 'corporate' || bond.kind === 'taxfree' ? 'company' : 'gov';
  if (!/^IN[A-Z0-9]{9}\d$/.test(code)) return 'other';
  if (code.startsWith('INF')) return 'funds';
  if (/^IN\d/.test(code)) return 'gov';
  if (code.startsWith('INE')) return code.slice(7, 9) === '01' ? 'shares' : 'company';
  return 'other';
}

export function summarise(holdings: Holding[], data: PortfolioData, today: string): Summary {
  const find = finder(data.bonds);
  const lines = holdings.map((h): Line => {
    const bond = find(h.code);
    const price = bond?.price ?? h.last;
    const value = price == null ? null : price * h.units;
    const due = bond?.exact ? bond.maturity : h.matures;
    const over = due ? due <= today : !!bond && bond.maturity.slice(0, 4) < today.slice(0, 4);
    // Gold bonds pay on their issue price, which NSE's file doesn't give.
    const yearly = bond && !over && bond.kind !== 'sgb' && bond.face != null && bond.coupon != null ? (h.units * bond.face * bond.coupon) / 100 : null;
    return { h, bond, group: groupOf(h.code, bond), price, value, gain: value != null && h.avg != null ? value - h.avg * h.units : null, yearly, due, over };
  });
  const sum = (f: (l: Line) => number | null) => lines.reduce((n, l) => n + (f(l) ?? 0), 0);
  const value = sum((l) => l.value);

  const add = (m: Map<string, number>, k: string, x: number) => m.set(k, (m.get(k) ?? 0) + x);
  const groups = new Map<string, number>();
  const issuers = new Map<string, number>();
  const years = new Map<string, number>();
  const payments: Payment[] = [];
  const until = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  for (const l of lines) {
    if (l.value) add(groups, l.group, l.value);
    const b = l.bond;
    if (!b) continue;
    if (l.value && l.group === 'company' && b.issuer) add(issuers, b.issuer, l.value);
    if (l.over || b.face == null) continue;
    const back = l.h.units * b.face;
    add(years, (l.due ?? b.maturity).slice(0, 4), back);
    if (!l.due) continue;
    // Government bonds pay every six months, counted back from the last day. Others may pay monthly, yearly or at the end.
    if ((b.kind === 'gsec' || b.kind === 'sdl') && l.yearly)
      for (const date of schedule({ coupon: b.coupon!, maturity: l.due, freq: 2 }, today).next) if (date <= until) payments.push({ date, amount: l.yearly / 2, code: l.h.code, final: false });
    if (l.due <= until) payments.push({ date: l.due, amount: back, code: l.h.code, final: true });
  }
  const top = [...issuers].sort((a, b) => b[1] - a[1])[0];
  return {
    lines, value,
    cost: sum((l) => (l.gain == null ? null : l.h.avg! * l.h.units)),
    gain: sum((l) => l.gain),
    missing: lines.filter((l) => l.value == null).length,
    yearly: sum((l) => l.yearly),
    groups: [...groups].map(([group, v]) => ({ group: group as Group, value: v, share: v / value })).sort((a, b) => b.value - a.value),
    ladder: [...years].map(([year, amount]) => ({ year, amount })).sort((a, b) => a.year.localeCompare(b.year)),
    payments: payments.sort((a, b) => a.date.localeCompare(b.date) || Number(a.final) - Number(b.final)),
    biggest: top ? { issuer: top[0], share: top[1] / value } : null,
  };
}

/* ---------- alerts ---------- */

export interface Alert { id: number; what: 'yield10y' | 'gold' | 'bond'; isin: string | null; direction: 'above' | 'below'; level: number; lang: 'en' | 'hi'; sent_at: string | null }

/** Today's figure for an alert, or null when there is none (a bond that has left the list). */
export const reading = (a: Pick<Alert, 'what' | 'isin'>, data: PortfolioData): number | null =>
  a.what === 'yield10y' ? data.yield10y : a.what === 'gold' ? data.gold : (data.bonds.find((b) => b.isin === a.isin)?.price ?? null);

export function reached(a: Pick<Alert, 'what' | 'isin' | 'direction' | 'level'>, data: PortfolioData): boolean {
  const now = reading(a, data);
  return now != null && (a.direction === 'above' ? now >= a.level : now <= a.level);
}
