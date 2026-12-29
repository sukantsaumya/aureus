import { useState } from 'react';
import Chart, { type Series } from './Chart';
import { Segmented } from './ui';
import type { CurvePoint, Point } from '../lib/data';
import { date, month } from '../lib/format';
import type { Lang } from '../lib/i18n';

const DAY = 86_400_000;
const t = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const iso = (x: number) => new Date(x).toISOString().slice(0, 10);
const line = (pts: Point[]) => pts.map(([d, v]) => ({ x: t(d), y: v }));
const monthYear = {
  en: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
};
const yearOnly = (x: number) => String(new Date(x).getUTCFullYear());
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 3 months, 2 years: the length of a loan in round words. */
export const loanLength = (y: number, lang: Lang = 'en') => {
  const n = y < 0.75 ? Math.round(y * 12) : Math.round(y);
  if (lang === 'hi') return `${n} ${y < 0.75 ? 'महीने' : 'साल'}`;
  return `${n} ${y < 0.75 ? 'month' : 'year'}${n === 1 ? '' : 's'}`;
};

/* ------------------------------------------------------------------ yield curve */

export function CurveChart({ points, fit, lang = 'en' }: { points: CurvePoint[]; fit: [number, number, number][]; lang?: Lang }) {
  const hi = lang === 'hi';
  const states = points.filter((p) => p.issuer !== 'Centre');
  const pct = (y: number) => `${y.toFixed(2)}%`;
  // the labelled dots: the shortest loan, the 10-year and the longest
  const centre = points.filter((p) => p.issuer === 'Centre').sort((a, b) => a.years - b.years);
  const tagged = [centre[0], centre.find((p) => p.bucket.startsWith('9Y')), centre[centre.length - 1]];
  const mark = (p: CurvePoint) => ({ x: p.years, y: p.ytm, label: `${loanLength(p.years, lang)} · ${p.security}` });
  const series: Series[] = [
    {
      id: 'centre',
      name: hi ? 'केंद्र सरकार' : 'Central government',
      color: 'var(--series-1)',
      kind: 'dots',
      points: centre.map((p) => ({ ...mark(p), tag: tagged.includes(p) ? pct(p.ytm) : undefined, tagAt: p === tagged[0] ? 'right' as const : p === tagged[1] ? 'below' as const : 'above' as const })),
    },
    {
      id: 'fit',
      name: hi ? 'केंद्र का रुझान' : 'Central government trend',
      color: 'var(--series-1)',
      points: fit.map(([x, ns]) => ({ x, y: ns })),
    },
  ];
  if (states.length)
    series.splice(1, 0, {
      id: 'states',
      name: hi ? 'राज्य सरकारें' : 'State governments',
      color: 'var(--series-2)',
      kind: 'dots',
      shape: 'diamond',
      points: states.map(mark),
    });
  return (
    <Chart
      series={series}
      xType="number"
      formatX={(x) => String(Math.round(x))}
      formatPoint={(x) => loanLength(x, lang)}
      formatY={pct}
      formatTick={(y) => `${+y.toFixed(2)}%`}
      ticksX={[0, 5, 10, 15, 20, 25, 30]}
      xTitle={hi ? 'कितने साल के लिए उधार' : 'Length of the loan, in years'}
      tableXLabel={hi ? 'बॉन्ड' : 'Bond'}
      valueLabel={hi ? 'सालाना दर' : 'Rate a year'}
      ariaLabel={hi ? 'उधार की अवधि के हिसाब से भारतीय सरकारी बॉन्ड की सालाना दर' : 'Yearly rate on Indian government bonds, by length of the loan'}
      lang={lang}
      height={310}
    />
  );
}

/* ------------------------------------------------------------------ gold */

type Range = 1 | 5 | 10 | 0;

export function GoldChart({ daily, weekly, lang = 'en' }: { daily: Point[]; weekly: Point[]; lang?: Lang }) {
  const hi = lang === 'hi';
  const [range, setRange] = useState<Range>(5);
  const end = t(weekly[weekly.length - 1][0]);
  // weekly points carry the Friday's date; the newest one can't be later than the last price
  const newest = t(daily[daily.length - 1][0]);
  const pts = line(range === 1 ? daily : weekly).map((p) => ({ ...p, x: Math.min(p.x, newest) })).filter((p) => !range || end - p.x <= range * 365 * DAY);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const change = first?.y ? (last.y / first.y - 1) * 100 : 0;
  const size = Math.abs(change).toFixed(0);
  // over a single year the day matters: it can move the percentage by a point
  const since = first && (range === 1 ? date : month)(iso(first.x), lang);
  return (
    <div>
      <p className="gold-take" aria-live="polite">
        {hi
          ? `${since} से सोना ${size}% ${change >= 0 ? 'चढ़ा' : 'गिरा'} है।`
          : `Gold is ${change >= 0 ? 'up' : 'down'} ${size}% since ${since}.`}
      </p>
      <Segmented<Range>
        label={hi ? 'कितने समय का भाव' : 'How far back'}
        hideLabel
        options={[
          { value: 1, label: hi ? '1 साल' : '1 year' },
          { value: 5, label: hi ? '5 साल' : '5 years' },
          { value: 10, label: hi ? '10 साल' : '10 years' },
          { value: 0, label: hi ? 'पूरा' : 'All' },
        ]}
        value={range}
        onChange={setRange}
      />
      <Chart
        series={[{ id: `gold${range}`, name: hi ? 'सोना, ₹ प्रति ग्राम' : 'Gold, ₹ per gram', unit: hi ? 'प्रति ग्राम' : 'per gram', color: 'var(--gold)', points: pts, endLabel: true }]}
        xType="time"
        formatX={(x) => (range === 1 ? monthYear[lang].format(x) : yearOnly(x))}
        formatPoint={(x) => date(iso(x), lang)}
        formatY={(y) => `₹${inr.format(y)}`}
        ariaLabel={hi ? 'भारत में सोने का प्रति ग्राम भाव' : 'Gold price in India per gram'}
        lang={lang}
        height={270}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ India vs US */

export function RatesChart({ india, us, lang = 'en' }: { india: Point[]; us: Point[]; lang?: Lang }) {
  const hi = lang === 'hi';
  return (
    <Chart
      series={[
        { id: 'in', name: hi ? 'भारत' : 'India', shortName: hi ? 'भारत' : 'India', color: 'var(--series-1)', points: line(india), endLabel: true },
        { id: 'us', name: hi ? 'अमेरिका' : 'US', shortName: hi ? 'अमेरिका' : 'US', color: 'var(--series-2)', dashed: true, points: line(us), endLabel: true },
      ]}
      gapName={hi ? 'अंतर' : 'Gap'}
      xType="time"
      formatX={yearOnly}
      formatPoint={(x) => month(iso(x), lang)}
      formatY={(y) => `${y.toFixed(2)}%`}
      formatTick={(y) => `${+y.toFixed(1)}%`}
      yZero
      tableXLabel={hi ? 'महीना' : 'Month'}
      ariaLabel={hi ? 'भारत और अमेरिका के 10 साल के सरकारी बॉन्ड की सालाना दर, मासिक' : 'Yearly rate on India and US 10-year government bonds, monthly'}
      lang={lang}
      height={270}
    />
  );
}

export function FxChart({ fx, lang = 'en' }: { fx: Point[]; lang?: Lang }) {
  const hi = lang === 'hi';
  return (
    <Chart
      series={[{ id: 'fx', name: hi ? 'प्रति अमेरिकी डॉलर रुपये' : 'Rupees per US dollar', unit: hi ? 'में एक डॉलर, महीने का औसत' : 'for one dollar, monthly average', color: 'var(--series-1)', points: line(fx), endLabel: true }]}
      xType="time"
      formatX={yearOnly}
      formatPoint={(x) => month(iso(x), lang)}
      formatY={(y) => `₹${y.toFixed(2)}`}
      formatTick={(y) => `₹${y.toFixed(0)}`}
      tableXLabel={hi ? 'महीना' : 'Month'}
      ariaLabel={hi ? 'एक अमेरिकी डॉलर के लिए रुपये, मासिक औसत' : 'Rupees per US dollar, monthly average'}
      lang={lang}
      height={270}
    />
  );
}
