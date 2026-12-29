/** Number and date formatting, Indian style (lakh and crore grouping). Hindi keeps Latin digits, as Hindi finance writing does. */
import type { Lang } from './i18n';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** ₹1,24,896 */
export const rupees = (x: number) => `₹${inr.format(Math.round(x))}`;

/** ₹12.5 lakh / ₹1.2 crore for big amounts, full figures below a lakh. */
export function rupeesShort(x: number, lang: Lang = 'en'): string {
  const a = Math.abs(x);
  const sign = x < 0 ? '−' : '';
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)} ${lang === 'hi' ? 'करोड़' : 'crore'}`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)} ${lang === 'hi' ? 'लाख' : 'lakh'}`;
  return `${sign}₹${inr.format(Math.round(a))}`;
}
const trim = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)).replace(/\.?0+$/, '');

export const rupeesPrecise = (x: number) => `₹${inr2.format(x)}`;

/** 7.20% from a percent value (7.2). */
export const pct = (x: number, digits = 2) => `${x.toFixed(digits)}%`;

/** 15.1% from a fraction (0.151); signed when asked. */
export const fracPct = (x: number, digits = 1, signed = false) =>
  `${signed && x > 0 ? '+' : ''}${x < 0 ? '−' : ''}${Math.abs(x * 100).toFixed(digits)}%`;

/** A change in basis points, written for beginners as a percent: +0.12%, −0.03%. */
export const bp = (x: number) => {
  const size = Math.abs(x / 100).toFixed(2);
  return `${size === '0.00' ? '' : x > 0 ? '+' : '−'}${size}%`; // too small to show is no change
};

const dateFmt = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
};
const monthFmt = {
  en: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
};

/** 16 Dec 2026 · 16 दिसंबर 2026 */
export const date = (iso: string, lang: Lang = 'en') => dateFmt[lang].format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** Dec 2026 · दिसंबर 2026 */
export const month = (iso: string, lang: Lang = 'en') => monthFmt[lang].format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`));

/** "2 years", "6 months", "91 days" from a maturity in years. */
export function tenor(years: number, lang: Lang = 'en'): string {
  const hi = lang === 'hi';
  if (years < 0.75) return `${Math.round(years * 365)} ${hi ? 'दिन' : 'days'}`;
  if (years < 1.5) return hi ? '1 साल' : '1 year';
  return `${Math.round(years)} ${hi ? 'साल' : 'years'}`;
}

/** The whole rupees in what someone typed or pasted: "Rs. 1,50,000.75" is 150000, not 15000075. */
export const rupeeDigits = (typed: string) => typed.replace(/(\d)\.\d*/, '$1').replace(/\D/g, '').slice(0, 12);
