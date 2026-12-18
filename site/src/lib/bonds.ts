/** Shape of public/data/bonds.json, written daily by pipeline/bonds.py, and helpers for the bond pages. */
import raw from '../../public/data/bonds.json';
import { TYPES, type BondType } from './bondTypes';
import type { Lang } from './i18n';

export type Kind = 'tbill' | 'gsec' | 'sdl' | 'sgb' | 'taxfree' | 'corporate';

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

/** The bond's name in the reader's language. English comes from the pipeline. */
export function bondTitle(b: BondRow, lang: Lang): string {
  if (lang === 'en') return b.title;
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
      const who = (b.issuer ?? b.issuer_code ?? '').split(' (')[0].replace(/ Limited| Ltd/, '');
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
  if (b.issuer) return b.issuer;
  return b.issuer_code
    ? lang === 'hi'
      ? `${b.issuer_code} (NSE का छोटा नाम)`
      : `${b.issuer_code} (NSE's short name)`
    : lang === 'hi'
      ? 'पता नहीं'
      : 'Not given';
}

/** How easy it is to sell: by how many of the last ~3 months' trading days it changed hands. */
export function liquidity(b: BondRow, days: number): 'high' | 'some' | 'low' {
  const share = b.days_traded_3m / Math.max(1, Math.min(days, 62));
  return share >= 0.6 ? 'high' : share >= 0.2 ? 'some' : 'low';
}

/** What the bond helpers and the directory list need: no price history or page-only figures. */
export type BondRow = Pick<
  Bond,
  'isin' | 'symbol' | 'kind' | 'title' | 'nse_name' | 'issuer' | 'issuer_code' | 'state' | 'coupon' | 'maturity' |
  'maturity_exact' | 'price' | 'ytm' | 'premium_pct' | 'days_traded_3m' | 'value_3m'
>;
export const rows = (): BondRow[] =>
  bondsData.bonds.map((b) => ({
    isin: b.isin, symbol: b.symbol, kind: b.kind, title: b.title, nse_name: b.nse_name, issuer: b.issuer,
    issuer_code: b.issuer_code, state: b.state, coupon: b.coupon, maturity: b.maturity, maturity_exact: b.maturity_exact,
    price: b.price, ytm: b.ytm, premium_pct: b.premium_pct ?? null, days_traded_3m: b.days_traded_3m, value_3m: b.value_3m,
  }));
