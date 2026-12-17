/** Number and date formatting, Indian style (lakh and crore grouping). */

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** ₹1,24,896 */
export const rupees = (x: number) => `₹${inr.format(Math.round(x))}`;

/** ₹12.5 lakh / ₹1.2 crore for big amounts, full figures below a lakh. */
export function rupeesShort(x: number): string {
  const a = Math.abs(x);
  const sign = x < 0 ? '−' : '';
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)} crore`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)} lakh`;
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
export const bp = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x / 100).toFixed(2)}%`;

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** 16 Dec 2026 */
export const date = (iso: string) => dateFmt.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
/** Dec 2026 */
export const month = (iso: string) => monthFmt.format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`));

/** "2 years", "6 months", "91 days" from a maturity in years. */
export function tenor(years: number): string {
  if (years < 0.75) return `${Math.round(years * 365)} days`;
  if (years < 1.5) return '1 year';
  return `${Math.round(years)} years`;
}
