/** Shape of public/data/bonds.json, written daily by pipeline/bonds.py, and helpers for the bond pages. */
import raw from '../../public/data/bonds.json';
import { TYPES, type BondType } from './bondTypes';
import type { Kind, Row, Trade } from './bondRows';
import { centre } from './data';
import type { Lang } from './i18n';
import { fairYield, schedule } from './quote';

export type { Kind } from './bondRows';

export interface Bond {
  isin: string;
  symbol: string;
  kind: Kind;
  title: string;
  nse_name: string;
  issuer: string | null;
  issuer_code: string | null;
  state: string | null;
  coupon: number | null;
  maturity: string;
  maturity_exact: boolean;
  years: number;
  face: number | null;
  price: number;
  last_traded: string;
  ytm: number | null;
  /** How far off the yield could be, in % points; null when the payment dates leave it too wide to show, or there is none. */
  ytm_pm: number | null;
  duration: number | null;
  change_1m_pct: number | null;
  days_traded_3m: number;
  value_3m: number;
  history: [string, number][];
  gold_per_gram?: number;
  premium_pct?: number | null;
}

export interface BondsData {
  generated_at: string;
  asof: string;
  days_of_history: number;
  source: { name: string; url: string };
  counts: Record<Kind, number>;
  bonds: Bond[];
}

export const bondsData = raw as unknown as BondsData;
export const KINDS: Kind[] = ['tbill', 'gsec', 'sdl', 'sgb', 'taxfree', 'corporate'];

export const KIND_LABEL: Record<Kind, { en: string; hi: string }> = {
  tbill: { en: 'T-bills', hi: 'टी-बिल' },
  gsec: { en: 'Central government', hi: 'केंद्र सरकार' },
  sdl: { en: 'State government', hi: 'राज्य सरकार' },
  sgb: { en: 'Gold bonds', hi: 'गोल्ड बॉन्ड' },
  taxfree: { en: 'Tax-free', hi: 'टैक्स-फ़्री' },
  corporate: { en: 'Company & PSU', hi: 'कंपनी और पीएसयू' },
};

/** Government-owned issuers, by the issuer code in their ISINs: their bonds read as "PSU", not "NCD". */
const PSU = new Set(['INE906B', 'INE020B', 'INE134E', 'INE053F', 'INE031A', 'INE261F', 'INE202E', 'INE787H', 'INE733E', 'INE848E', 'INE557F']);

export const isPsu = (b: Pick<Bond, 'isin'>) => PSU.has(b.isin.slice(0, 7));

/** The plain-language bond type (from the Compare bonds page) a bond belongs to. */
export function typeOf(b: BondRow): BondType {
  const id = b.kind === 'corporate' ? (isPsu(b) ? 'psu' : 'ncd') : b.kind;
  return TYPES.find((t) => t.id === id)!;
}

const STATE_HI: Record<string, string> = {
  'Andhra Pradesh': 'आंध्र प्रदेश', 'Arunachal Pradesh': 'अरुणाचल प्रदेश', Assam: 'असम', Bihar: 'बिहार',
  Chhattisgarh: 'छत्तीसगढ़', Delhi: 'दिल्ली', Goa: 'गोवा', Gujarat: 'गुजरात', 'Himachal Pradesh': 'हिमाचल प्रदेश',
  Haryana: 'हरियाणा', Jharkhand: 'झारखंड', 'Jammu and Kashmir': 'जम्मू और कश्मीर', Karnataka: 'कर्नाटक',
  Kerala: 'केरल', Maharashtra: 'महाराष्ट्र', Meghalaya: 'मेघालय', Manipur: 'मणिपुर', 'Madhya Pradesh': 'मध्य प्रदेश',
  Mizoram: 'मिज़ोरम', Nagaland: 'नागालैंड', Odisha: 'ओडिशा', Punjab: 'पंजाब', Puducherry: 'पुडुचेरी',
  Rajasthan: 'राजस्थान', Sikkim: 'सिक्किम', 'Tamil Nadu': 'तमिलनाडु', Tripura: 'त्रिपुरा', Telangana: 'तेलंगाना',
  Uttarakhand: 'उत्तराखंड', 'Uttar Pradesh': 'उत्तर प्रदेश', 'West Bengal': 'पश्चिम बंगाल',
};

export const stateName = (s: string, lang: Lang) => (lang === 'hi' ? STATE_HI[s] ?? s : s);

const year = (b: BondRow) => b.maturity.slice(0, 4);

/** A few issuers arrive in capitals: "CREDITACCESS GRAMEEN LIMITED" reads better as "CreditAccess Grameen". */
const SHOUT = /^[A-Z&.' ]+ (LIMITED|LTD)$/;
const tidy = (s: string) =>
  SHOUT.test(s)
    ? s.replace(/ (LIMITED|LTD)$/, '').replace(/\w+/g, (w) => w[0] + w.slice(1).toLowerCase()).replace('Creditaccess', 'CreditAccess')
    : s;

/** The bond's name in the reader's language. English comes from the pipeline. */
export function bondTitle(b: BondRow, lang: Lang): string {
  if (lang === 'en') return b.issuer && SHOUT.test(b.issuer) ? b.title.replace(b.issuer, tidy(b.issuer)) : b.title;
  const c = b.coupon ? `${b.coupon}% ` : '';
  switch (b.kind) {
    case 'gsec':
      return `${c}भारत सरकार ${year(b)}`;
    case 'sdl':
      return `${c}${b.state ? stateName(b.state, 'hi') : 'राज्य सरकार'} ${year(b)}`;
    case 'tbill': {
      const days = b.nse_name.match(/TBILL\s*(\d+)D/)?.[1] ?? '';
      return `${days} दिन का टी-बिल, ${new Date(b.maturity).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
    }
    case 'sgb': {
      const series = b.nse_name.toUpperCase().split('SR-')[1];
      return `गोल्ड बॉन्ड ${year(b)}${series ? ` सीरीज़ ${series}` : ''}`;
    }
    default: {
      const who = tidy(b.issuer ?? b.issuer_code ?? '').split(' (')[0].replace(/ Limited| Ltd/, '');
      const what = b.kind === 'taxfree' ? 'टैक्स-फ़्री बॉन्ड' : 'बॉन्ड';
      return `${b.coupon === 0 ? 'ज़ीरो-कूपन ' : c}${who} ${what} ${year(b)}`.trim();
    }
  }
}

export function issuerName(b: BondRow, lang: Lang): string {
  if (lang === 'hi') {
    if (b.kind === 'gsec' || b.kind === 'tbill') return 'भारत सरकार';
    if (b.kind === 'sgb') return 'भारतीय रिज़र्व बैंक, भारत सरकार की ओर से';
    if (b.kind === 'sdl') return b.state ? `${stateName(b.state, 'hi')} सरकार` : 'राज्य सरकार';
  }
  if (b.issuer) return tidy(b.issuer);
  return b.issuer_code
    ? lang === 'hi'
      ? `${b.issuer_code} (NSE का छोटा नाम)`
      : `${b.issuer_code} (NSE's short name)`
    : lang === 'hi'
      ? 'पता नहीं'
      : 'Not given';
}

/** How easy it is to sell: by how many of the last ~3 months' trading days it changed hands. */
export function liquidity(b: BondRow, days: number): Trade {
  const share = b.days_traded_3m / Math.max(1, Math.min(days, 62));
  return share >= 0.6 ? 'high' : share >= 0.2 ? 'some' : 'low';
}

type BondRow = Pick<
  Bond,
  'isin' | 'kind' | 'title' | 'nse_name' | 'issuer' | 'issuer_code' | 'state' | 'coupon' | 'maturity' | 'days_traded_3m'
>;

/* ---------- is the price believable? ---------- */

/** Today's Government of India yield for the same length, read off the main market's (CCIL) closing yields. */
export const govYield = (years: number) => fairYield(centre(), years).ytm;

/** Days between the bond's last trade and the newest prices we have. */
export const priceAge = (b: Bond) => Math.round((Date.parse(bondsData.asof) - Date.parse(b.last_traded)) / 86_400_000);

/**
 * The yield, when there is one to speak of. With under half a year to run and a known date, the pipeline's formula for
 * coupon bonds still counts a whole year, and T-bills under 30 days fall into it too: those figures are dropped.
 */
export const yieldOf = (b: Bond) => (b.maturity_exact && b.years < (b.kind === 'tbill' ? 30 / 365.25 : 0.5) ? null : b.ytm);

/** A T-bill's price climbs a little every day until it reaches ₹100, so an old one says nothing about today. */
const staleBill = (b: Bond) => b.kind === 'tbill' && priceAge(b) > 7;

/**
 * Yields not to show. Governments and government-owned companies don't pay 3 points more than the Government of India. A yield that says so
 * comes from a stale price, or from a face value misread by the pipeline (it is worked out from the price).
 */
export const oddYield = (b: Bond) => {
  const y = yieldOf(b);
  return y != null && (staleBill(b) || ((b.kind !== 'corporate' || isPsu(b)) && y > govYield(b.years) + 3));
};

/** The price is more than every payment still to come, even if the bond runs to the end of its last year. */
const overpriced = (b: Bond) =>
  b.kind === 'tbill' ? b.price >= 100 : b.face != null && b.coupon != null && b.coupon > 0 && b.price / b.face > 1 + (b.coupon / 100) * (b.years + (b.maturity_exact ? 0 : 0.5));

/* ---------- what ₹10,000 would pay ---------- */

export interface Payout {
  units: number;
  /** One bond costs more than ₹10,000, so the figures are for one. */
  single: boolean;
  cost: number;
  back: number;
  /** Interest in a year, and in each payment when we know how often it pays. */
  yearly: number;
  each: number | null;
  /** All the interest to the end; null when too little is known to add it up. */
  interest: number | null;
  /** The total rests on a maturity year, not a date. */
  approx: boolean;
}
export type NoPayout = 'due' | 'stale' | 'odd' | 'overpriced' | 'face' | 'coupon' | 'zero' | 'gold';

/**
 * What ₹10,000 buys at the last NSE price, in whole bonds, and what those bonds pay if held to the end. Uses the coupon,
 * face value and price as published, before tax and charges. Says why not when the data can't support an answer.
 */
export function payout(b: Bond, amount = 10_000): Payout | NoPayout {
  if (b.kind === 'sgb') return 'gold';
  if (b.coupon === 0 && b.kind !== 'tbill' && !(b.maturity_exact && b.maturity <= bondsData.asof)) return 'zero'; // may repay more than face value; NSE's file doesn't say
  if (b.maturity <= bondsData.asof) return 'due';
  if (b.face == null) return 'face';
  if (staleBill(b)) return 'stale';
  if (oddYield(b)) return 'odd';
  if (overpriced(b)) return 'overpriced';
  const units = Math.max(1, Math.floor(amount / b.price));
  const base = { units, single: b.price > amount, cost: units * b.price, back: units * b.face };
  if (b.kind === 'tbill') return { ...base, yearly: 0, each: null, interest: 0, approx: false };
  if (b.coupon == null) return 'coupon';
  const yearly = (base.back * b.coupon) / 100;
  const each = b.kind === 'gsec' || b.kind === 'sdl' ? yearly / 2 : null; // others may pay monthly, yearly or at the end
  let interest: number | null = null;
  if (b.maturity_exact) interest = each ? each * schedule({ coupon: b.coupon, maturity: b.maturity, freq: 2 }, bondsData.asof).next.length : yearly * b.years;
  else if (b.years >= 2) interest = yearly * b.years;
  return { ...base, yearly, each, interest, approx: !b.maturity_exact || !each };
}

/* ---------- rows for the directory and "similar bonds" ---------- */

export function toRow(b: Bond, lang: Lang): Row {
  const other = lang === 'hi' ? 'en' : 'hi';
  const extra = [
    b.issuer ?? b.issuer_code ?? '',
    b.kind === 'sdl' && b.state ? stateName(b.state, other) : b.kind === 'tbill' ? (lang === 'hi' ? 'T-bill' : 'टी-बिल') : b.kind === 'sgb' ? 'SGB gold सोना' : '',
    b.kind === 'taxfree' ? 'tax-free' : '',
  ].join(' ').trim();
  return {
    isin: b.isin, symbol: b.symbol, kind: b.kind, name: bondTitle(b, lang), find: extra, state: b.state ?? '',
    due: b.maturity_exact ? b.maturity : b.maturity.slice(0, 4), years: b.years, price: b.price, ytm: yieldOf(b), pm: b.ytm_pm ?? 0, odd: oddYield(b),
    premium: b.premium_pct == null ? null : b.premium_pct + 0 /* never -0 */, trade: liquidity(b, bondsData.days_of_history), value: b.value_3m,
  };
}
