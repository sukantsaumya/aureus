import { useState } from 'react';
import Chart, { type Series } from './Chart';
import type { CurvePoint, Point } from '../lib/data';
import type { Lang } from '../lib/i18n';

const DAY = 86_400_000;
const t = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const monthYear = {
  en: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
};
const fullDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const yearOnly = (x: number) => String(new Date(x).getUTCFullYear());
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

const tenorLabel = (y: number, lang: Lang = 'en') =>
  lang === 'hi' ? (y < 0.75 ? `${Math.round(y * 12)} महीने` : `${Math.round(y)} साल`) : y < 0.75 ? `${Math.round(y * 12)}m` : `${Math.round(y)}y`;

/* ------------------------------------------------------------------ yield curve */

export function CurveChart({ points, fit, lang = 'en' }: { points: CurvePoint[]; fit: [number, number, number][]; lang?: Lang }) {
  const hi = lang === 'hi';
  const centre = points.filter((p) => p.issuer === 'Centre');
  const states = points.filter((p) => p.issuer !== 'Centre');
  const series: Series[] = [
    {
      id: 'fit',
      name: hi ? 'फ़िट किया गया कर्व (Nelson-Siegel)' : 'Fitted curve (Nelson-Siegel)',
      color: 'var(--series-1)',
      points: fit.map(([x, ns]) => ({ x, y: ns })),
    },
    {
      id: 'centre',
      name: hi ? 'केंद्र सरकार' : 'Central government',
      color: 'var(--series-1)',
      kind: 'dots',
      points: centre.map((p) => ({ x: p.years, y: p.ytm, label: `${p.security} · ${tenorLabel(p.years, lang)}` })),
    },
  ];
  if (states.length)
    series.push({
      id: 'states',
      name: hi ? 'राज्य सरकारें' : 'State governments',
      color: 'var(--series-2)',
      kind: 'dots',
      points: states.map((p) => ({ x: p.years, y: p.ytm, label: `${p.security} · ${tenorLabel(p.years, lang)}` })),
    });
  return (
    <Chart
      series={series}
      xType="number"
      formatX={(x) => (x < 1 ? `${Math.round(x * 12)}${hi ? ' महीने' : 'm'}` : `${Math.round(x)}${hi ? ' साल' : 'y'}`)}
      formatY={(y) => `${y.toFixed(2)}%`}
      ticksX={[0, 5, 10, 15, 20, 25, 30]}
      tableXLabel={hi ? 'मैच्योरिटी तक साल' : 'Years to maturity'}
      ariaLabel={hi ? 'मैच्योरिटी तक के सालों के हिसाब से भारतीय सरकारी बॉन्ड की यील्ड, फ़िट किए गए कर्व के साथ' : 'Indian government bond yields by years to maturity, with a fitted curve'}
      lang={lang}
      height={300}
    />
  );
}

/* ------------------------------------------------------------------ gold */

type Range = '1Y' | '5Y' | '10Y' | 'All';

export function GoldChart({ daily, weekly, lang = 'en' }: { daily: Point[]; weekly: Point[]; lang?: Lang }) {
  const hi = lang === 'hi';
  const rangeLabel = (r: Range) => (hi ? { '1Y': '1 साल', '5Y': '5 साल', '10Y': '10 साल', All: 'सब' }[r] : r);
  const [range, setRange] = useState<Range>('5Y');
  const end = t(weekly[weekly.length - 1][0]);
  const span: Record<Range, number> = { '1Y': 365, '5Y': 5 * 365, '10Y': 10 * 365, All: Infinity };
  const src = range === '1Y' ? daily : weekly;
  const pts = src.filter(([d]) => end - t(d) <= span[range] * DAY).map(([d, v]) => ({ x: t(d), y: v }));
  const first = pts[0]?.y ?? 0;
  const last = pts[pts.length - 1]?.y ?? 0;
  const change = first ? last / first - 1 : 0;
  return (
    <div>
      <div className="section-head" style={{ marginBottom: 8 }}>
        <div className="segmented" role="group" aria-label={hi ? 'समय अवधि' : 'Time range'}>
          {(['1Y', '5Y', '10Y', 'All'] as Range[]).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
              {rangeLabel(r)}
            </button>
          ))}
        </div>
        <span className="muted small">
          {hi
            ? `इस अवधि में ${Math.abs(change * 100).toFixed(0)}% ${change >= 0 ? 'ऊपर' : 'नीचे'}`
            : `${change >= 0 ? 'Up' : 'Down'} ${Math.abs(change * 100).toFixed(0)}% over this period`}
        </span>
      </div>
      <Chart
        series={[{ id: 'gold', name: hi ? 'सोना, ₹ प्रति ग्राम' : 'Gold, ₹ per gram', color: 'var(--series-1)', points: pts, endLabel: true }]}
        xType="time"
        formatX={(x) => (range === '1Y' ? monthYear[lang].format(x) : yearOnly(x))}
        formatY={(y) => `₹${inr.format(y)}`}
        ariaLabel={hi ? `भारत में सोने का प्रति ग्राम भाव, ${rangeLabel(range)}` : `Gold price in India per gram, ${range}`}
        lang={lang}
        height={280}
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
        { id: 'in', name: hi ? 'भारत 10 साल' : 'India 10-year', color: 'var(--series-1)', points: india.map(([d, v]) => ({ x: t(d), y: v })), endLabel: true },
        { id: 'us', name: hi ? 'अमेरिका 10 साल' : 'US 10-year', color: 'var(--series-2)', points: us.map(([d, v]) => ({ x: t(d), y: v })), endLabel: true },
      ]}
      xType="time"
      formatX={yearOnly}
      formatY={(y) => `${y.toFixed(1)}%`}
      yZero
      tableXLabel={hi ? 'महीना' : 'Month'}
      ariaLabel={hi ? 'भारत और अमेरिका के 10 साल के सरकारी बॉन्ड की यील्ड, मासिक' : 'India and US 10-year government bond yields, monthly'}
      lang={lang}
      height={260}
    />
  );
}

export function FxChart({ fx, lang = 'en' }: { fx: Point[]; lang?: Lang }) {
  const hi = lang === 'hi';
  return (
    <Chart
      series={[{ id: 'fx', name: hi ? 'प्रति अमेरिकी डॉलर रुपये' : 'Rupees per US dollar', color: 'var(--series-3)', points: fx.map(([d, v]) => ({ x: t(d), y: v })), endLabel: true }]}
      xType="time"
      formatX={yearOnly}
      formatY={(y) => `₹${y.toFixed(0)}`}
      tableXLabel={hi ? 'महीना' : 'Month'}
      ariaLabel={hi ? 'प्रति अमेरिकी डॉलर रुपये, मासिक औसत' : 'Rupees per US dollar, monthly average'}
      lang={lang}
      height={220}
    />
  );
}

export { fullDate };
