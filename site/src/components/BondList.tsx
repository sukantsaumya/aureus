import { TRADE_LABEL, dueText, priceText, timeLeft, yieldText, type Row, type Trade } from '../lib/bondRows';
import { href, type Lang } from '../lib/i18n';
import './BondList.css';

const T = {
  en: {
    due: 'Matures', price: 'Last price', year: 'a year', gram: 'per gram',
    none: 'No yield', noneWhy: 'not enough data', odd: 'Yield unclear', oddWhy: 'price old or wrong',
    gold: (p: number) => (Math.abs(p) < 0.05 ? 'same as gold' : `${Math.abs(p).toFixed(1)}% ${p < 0 ? 'below' : 'above'} gold`),
  },
  hi: {
    due: 'मैच्योरिटी', price: 'आख़िरी कीमत', year: 'सालाना', gram: 'प्रति ग्राम',
    none: 'यील्ड नहीं', noneWhy: 'जानकारी कम है', odd: 'यील्ड साफ़ नहीं', oddWhy: 'कीमत पुरानी या ग़लत',
    gold: (p: number) => (Math.abs(p) < 0.05 ? 'सोने के बराबर' : `सोने से ${Math.abs(p).toFixed(1)}% ${p < 0 ? 'नीचे' : 'ऊपर'}`),
  },
};

/** Three bars: how often the bond changes hands, always with the words beside it. */
export function TradeMeter({ level, lang }: { level: Trade; lang: Lang }) {
  return (
    <span className={`trade trade-${level}`}>
      <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true"><path d="M0 9h4v5H0z" /><path d="M6 5h4v9H6z" /><path d="M12 0h4v14h-4z" /></svg>
      {TRADE_LABEL[level][lang]}
    </span>
  );
}

function Figure({ r, lang }: { r: Row; lang: Lang }) {
  const t = T[lang];
  if (r.kind === 'sgb') return <span className="bond-fig gold"><b>{priceText(Math.round(r.price))}</b><small>{t.gram}</small></span>;
  if (r.odd) return <span className="bond-fig quiet"><b>{t.odd}</b><small>{t.oddWhy}</small></span>;
  if (r.ytm === null) return <span className="bond-fig quiet"><b>{t.none}</b><small>{t.noneWhy}</small></span>;
  return <span className="bond-fig"><b>{yieldText(r.ytm, r.pm)}</b><small>{t.year}</small></span>;
}

/** Bonds as tear-off strips, one link each. The same markup on a phone and a wide screen; no table to scroll sideways. */
export default function BondList({ rows, lang, label }: { rows: Row[]; lang: Lang; label: string }) {
  const t = T[lang];
  return (
    <ul className="bond-list" role="list" aria-label={label}>
      {rows.map((r) => (
        <li key={r.isin}>
          <a href={href(lang, `/india/bonds/${r.isin}`)}>
            <span className="bond-name">{r.name}</span>
            <span className="bond-due">{t.due} <b>{dueText(r.due, lang)}</b>, {timeLeft(r.years, r.due.length > 4, lang)}</span>
            <span className="bond-meta">
              <TradeMeter level={r.trade} lang={lang} />
              <span>{r.kind !== 'sgb' ? `${t.price} ${priceText(r.price)}` : r.premium !== null ? t.gold(r.premium) : ''}</span>
              <span className="bond-symbol" data-kind={r.kind}>{r.symbol}</span>
            </span>
            <Figure r={r} lang={lang} />
          </a>
        </li>
      ))}
    </ul>
  );
}
