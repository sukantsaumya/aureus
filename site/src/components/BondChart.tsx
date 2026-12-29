import Chart from './Chart';
import { priceText } from '../lib/bondRows';
import { date } from '../lib/format';
import type { Lang } from '../lib/i18n';

/** A bond's closing prices on the days it traded on NSE. */
export default function BondChart({ history, lang, name }: { history: [string, number][]; lang: Lang; name: string }) {
  const hi = lang === 'hi';
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const fmtDay = new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (
    <Chart
      series={[{ id: 'price', name: hi ? 'आख़िरी कीमत (₹)' : 'Closing price (₹)', color: 'var(--series-1)', points: history.map(([d, v]) => ({ x: t(d), y: v })), endLabel: true }]}
      xType="time"
      formatX={(x) => fmtDay.format(x)}
      formatPoint={(x) => date(new Date(x).toISOString(), lang)}
      formatY={priceText}
      ariaLabel={hi ? `${name} की NSE पर रोज़ की कीमत` : `${name}: closing price on NSE each day it traded`}
      tableXLabel={hi ? 'तारीख़' : 'Date'}
      lang={lang}
      height={240}
    />
  );
}
