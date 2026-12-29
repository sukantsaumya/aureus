/**
 * The directory's rows and filters. Browser-safe: it must not import bonds.json (see lib/bonds.ts for that),
 * so the list page ships a small text table instead of the whole data file.
 */
import type { Lang } from './i18n';

export type Kind = 'tbill' | 'gsec' | 'sdl' | 'sgb' | 'taxfree' | 'corporate';
export type Trade = 'high' | 'some' | 'low';

export interface Row {
  isin: string;
  symbol: string;
  kind: Kind;
  name: string;
  /** Extra words the search box should match: issuer, NSE name, the other language. */
  find: string;
  state: string;
  /** A full date, or only the year when that is all NSE publishes. */
  due: string;
  years: number;
  price: number;
  ytm: number | null;
  /** How far off the yield could be, in % points: see yieldText. */
  pm: number;
  /** The yield comes from an old or unbelievable price, so it isn't shown. */
  odd: boolean;
  premium: number | null;
  trade: Trade;
  value: number;
}

const num = (s: string) => (s === '' ? null : Number(s));
const clean = (s: string | number | null) => String(s ?? '').replace(/[\t\n]/g, ' ');

/**
 * A yield, no more exactly than we know it. NSE's price holds the interest built up since the last payment. When the
 * payment dates are known that is taken out exactly: 7.24%. When they aren't it is a middle estimate, ~7.4%, and when that
 * could be more than half a point off, a range: 5.1–6.6%.
 */
export const yieldText = (ytm: number, pm: number) =>
  pm <= 0.05 ? `${ytm.toFixed(2)}%` : pm <= 0.5 ? `~${ytm.toFixed(1)}%` : `${(ytm - pm).toFixed(1)}–${(ytm + pm).toFixed(1)}%`;

export const packRows = (rows: Row[]): string =>
  rows
    .map((r) => [r.isin, r.symbol, r.kind, r.name, r.find, r.state, r.due, r.years, r.price, r.ytm, r.pm, r.odd ? 1 : 0, r.premium, r.trade, r.value].map(clean).join('\t'))
    .join('\n');

export const unpackRows = (text: string): Row[] =>
  text.split('\n').filter(Boolean).map((line) => {
    const [isin, symbol, kind, name, find, state, due, years, price, ytm, pm, odd, premium, trade, value] = line.split('\t');
    return {
      isin, symbol, kind: kind as Kind, name, find, state, due, years: Number(years), price: Number(price), ytm: num(ytm), pm: Number(pm),
      odd: odd === '1', premium: num(premium), trade: trade as Trade, value: Number(value),
    };
  });

/* ---------- filters ---------- */

export type Sort = 'traded' | 'yield' | 'soonest';
export const SORTS: Sort[] = ['traded', 'yield', 'soonest'];
export const WHO: Kind[] = ['gsec', 'sdl', 'tbill', 'sgb', 'taxfree', 'corporate'];
/** How long until the money comes back, in years: from (inclusive), to (exclusive). Together they cover everything. */
export const WHEN: Record<string, [number, number]> = { '0-1': [0, 1], '1-4': [1, 4], '4-6': [4, 6], '6-12': [6, 12], '12-up': [12, 999] };
export const PAGE = 20;

export interface Filters {
  q: string;
  who: Kind | '';
  /** A key of WHEN, or a four-digit year. */
  when: string;
  state: string;
  /** Only bonds that trade most days. */
  easy: boolean;
  sort: Sort;
  /** How many rows are showing. */
  n: number;
}
export const NO_FILTERS: Filters = { q: '', who: '', when: '', state: '', easy: false, sort: 'traded', n: PAGE };

/** Anything unknown in the address falls back to "no filter", so an old or mistyped link still works. */
export function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const who = p.get('who') as Kind;
  const when = p.get('when') ?? '';
  const sort = p.get('sort') as Sort;
  const n = Math.floor(Number(p.get('n')));
  return {
    q: (p.get('q') ?? '').slice(0, 80),
    who: WHO.includes(who) ? who : '',
    when: Object.hasOwn(WHEN, when) || /^20\d\d$/.test(when) ? when : '',
    state: who === 'sdl' ? p.get('state') ?? '' : '',
    easy: p.get('easy') === '1',
    sort: SORTS.includes(sort) ? sort : 'traded',
    n: n > PAGE && n < 5000 ? n : PAGE,
  };
}

export function writeFilters(f: Filters): string {
  const p = new URLSearchParams();
  if (f.who) p.set('who', f.who);
  if (f.state) p.set('state', f.state);
  if (f.when) p.set('when', f.when);
  if (f.easy) p.set('easy', '1');
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.sort !== 'traded') p.set('sort', f.sort);
  if (f.n > PAGE) p.set('n', String(f.n));
  const s = p.toString();
  return s ? `?${s}` : '';
}

const inWhen = (r: Row, when: string) => {
  if (!when) return true;
  const span = WHEN[when];
  return span ? r.years >= span[0] && r.years < span[1] : r.due.startsWith(when);
};

export function matches(r: Row, f: Filters): boolean {
  if (f.who && r.kind !== f.who) return false;
  if (f.state && r.state !== f.state) return false;
  if (f.easy && r.trade !== 'high') return false;
  if (!inWhen(r, f.when)) return false;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${r.name} ${r.find} ${r.isin} ${r.symbol} ${r.state} ${r.due}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

const KEY: Record<Sort, (r: Row) => number | string> = {
  traded: (r) => -r.value,
  yield: (r) => (r.ytm === null ? 2000 : r.odd ? 1000 : -r.ytm),
  soonest: (r) => r.years,
};
export function search(rows: Row[], f: Filters): Row[] {
  const key = KEY[f.sort];
  return rows.filter((r) => matches(r, f)).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : b.value - a.value));
}

/* ---------- words ---------- */

export const WHO_LABEL: Record<Kind, Record<Lang, string>> = {
  gsec: { en: 'Central govt', hi: 'केंद्र सरकार' },
  sdl: { en: 'State govt', hi: 'राज्य सरकार' },
  tbill: { en: 'T-bills', hi: 'टी-बिल' },
  sgb: { en: 'Gold bonds', hi: 'गोल्ड बॉन्ड' },
  taxfree: { en: 'Tax-free', hi: 'टैक्स-फ़्री' },
  corporate: { en: 'Companies', hi: 'कंपनियाँ' },
};

export const TRADE_LABEL: Record<Trade, Record<Lang, string>> = {
  high: { en: 'Trades most days', hi: 'लगभग रोज़ बिकता है' },
  some: { en: 'Trades some days', hi: 'कभी-कभी बिकता है' },
  low: { en: 'Rarely trades', hi: 'बहुत कम बिकता है' },
};

export const priceText = (x: number) => `₹${x.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** When it matures, for a list row: "14 Mar 2027" or just "2031". */
const dueFmt = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
};
export const dueText = (due: string, lang: Lang) => (due.length === 4 ? due : dueFmt[lang].format(new Date(`${due}T00:00:00Z`)));

/** "about 5 years", "about 8 months", "25 days". */
export function timeLeft(years: number, exact: boolean, lang: Lang): string {
  const hi = lang === 'hi';
  if (!exact && years < 0.1) return hi ? 'इसी साल के अंत तक' : 'by the end of the year';
  if (exact && years * 365.25 < 60) {
    const d = Math.round(years * 365.25);
    return hi ? `${d} दिन` : `${d} day${d === 1 ? '' : 's'}`;
  }
  if (years < 1) {
    const m = Math.max(1, Math.round(years * 12));
    return hi ? `लगभग ${m} महीने` : `about ${m} month${m === 1 ? '' : 's'}`;
  }
  const y = Math.round(years);
  return hi ? `लगभग ${y} साल` : `about ${y} year${y === 1 ? '' : 's'}`;
}
