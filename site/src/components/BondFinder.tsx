import { useMemo, useState } from 'react';
import { KINDS, KIND_LABEL, bondTitle, issuerName, liquidity, stateName, type BondRow, type Kind } from '../lib/bonds';
import { href, type Lang } from '../lib/i18n';

/**
 * The bond finder: every bond traded on NSE, searchable by name, issuer, ISIN or symbol,
 * filtered by kind (and state, for state bonds), sorted, and shown 40 at a time.
 */

type Sort = 'maturity' | 'yield' | 'traded';

const T = {
  en: {
    search: 'Search by name, issuer, ISIN or NSE symbol',
    searchPh: 'e.g. Tamil Nadu, PFC, 2033, IN0020…',
    all: 'All',
    state: 'State',
    anyState: 'All states',
    sort: 'Sort by',
    sorts: { traded: 'Most traded', yield: 'Highest yield', maturity: 'Matures soonest' } as Record<Sort, string>,
    found: (n: number) => `${n.toLocaleString('en-IN')} bond${n === 1 ? '' : 's'}`,
    cols: ['Bond', 'Coupon', 'Matures', 'Last price', 'Yield', 'Trading'],
    liq: { high: 'Trades most days', some: 'Trades some days', low: 'Rarely trades' },
    more: (n: number) => `Show ${n} more`,
    none: 'No bonds match. Try fewer words, or another kind.',
    approx: 'Approximate: only the maturity year is published',
    zero: 'Zero coupon',
  },
  hi: {
    search: 'नाम, जारीकर्ता, ISIN या NSE सिंबल से खोजें',
    searchPh: 'जैसे तमिलनाडु, PFC, 2033, IN0020…',
    all: 'सभी',
    state: 'राज्य',
    anyState: 'सभी राज्य',
    sort: 'क्रम',
    sorts: { traded: 'सबसे ज़्यादा ट्रेड', yield: 'सबसे ज़्यादा यील्ड', maturity: 'सबसे पहले मैच्योर' } as Record<Sort, string>,
    found: (n: number) => `${n.toLocaleString('en-IN')} बॉन्ड`,
    cols: ['बॉन्ड', 'कूपन', 'मैच्योरिटी', 'आख़िरी कीमत', 'यील्ड', 'ट्रेडिंग'],
    liq: { high: 'लगभग रोज़ ट्रेड', some: 'कभी-कभी ट्रेड', low: 'बहुत कम ट्रेड' },
    more: (n: number) => `${n} और दिखाएँ`,
    none: 'कोई बॉन्ड नहीं मिला। कम शब्द लिखें, या दूसरा प्रकार चुनें।',
    approx: 'अनुमानित: सिर्फ़ मैच्योरिटी का साल पता है',
    zero: 'ज़ीरो कूपन',
  },
};

const PAGE = 40;
const fmtPrice = (x: number) => `₹${x.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function BondFinder({ rows, lang, days, initialKind }: { rows: BondRow[]; lang: Lang; days: number; initialKind?: Kind | null }) {
  const t = T[lang];
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | null>(initialKind ?? null);
  const [st, setSt] = useState('');
  const [sort, setSort] = useState<Sort>('traded');
  const [shown, setShown] = useState(PAGE);

  const counts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, rows.filter((r) => r.kind === k).length])) as Record<Kind, number>, [rows]);
  const states = useMemo(() => [...new Set(rows.filter((r) => r.state).map((r) => r.state!))].sort(), [rows]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = rows.filter((r) => {
      if (kind && r.kind !== kind) return false;
      if (kind === 'sdl' && st && r.state !== st) return false;
      if (!words.length) return true;
      const hay = [r.title, bondTitle(r, 'hi'), r.issuer, r.issuer_code, r.isin, r.symbol, r.nse_name, r.state && stateName(r.state, 'hi'), r.maturity.slice(0, 4)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const key = {
      maturity: (r: BondRow) => r.maturity,
      yield: (r: BondRow) => -(r.ytm ?? -99),
      traded: (r: BondRow) => -r.value_3m,
    }[sort];
    return out.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  }, [rows, q, kind, st, sort]);

  const pick = (k: Kind | null) => {
    setKind(k);
    setSt('');
    setShown(PAGE);
  };

  return (
    <div className="bf">
      <div className="bf-controls">
        <div className="field bf-search">
          <label htmlFor="bf-q">{t.search}</label>
          <input id="bf-q" type="search" value={q} placeholder={t.searchPh} autoComplete="off" onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
        </div>
        <div className="field">
          <label htmlFor="bf-sort">{t.sort}</label>
          <select id="bf-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {(Object.keys(t.sorts) as Sort[]).map((s) => (
              <option key={s} value={s}>{t.sorts[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="chips-row bf-kinds" role="group" aria-label={lang === 'hi' ? 'बॉन्ड का प्रकार' : 'Kind of bond'}>
        <button type="button" aria-pressed={kind === null} onClick={() => pick(null)}>
          {t.all} <span className="bf-n">{rows.length.toLocaleString('en-IN')}</span>
        </button>
        {KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => pick(k)}>
            {KIND_LABEL[k][lang]} <span className="bf-n">{counts[k]}</span>
          </button>
        ))}
      </div>

      {kind === 'sdl' && (
        <div className="field bf-state">
          <label htmlFor="bf-state">{t.state}</label>
          <select id="bf-state" value={st} onChange={(e) => { setSt(e.target.value); setShown(PAGE); }}>
            <option value="">{t.anyState}</option>
            {states.map((s) => (
              <option key={s} value={s}>{stateName(s, lang)}</option>
            ))}
          </select>
        </div>
      )}

      <p className="muted small" aria-live="polite">{t.found(list.length)}</p>

      {list.length === 0 ? (
        <p className="callout info">{t.none}</p>
      ) : (
        <div className="card table-wrap bf-table">
          <table>
            <thead>
              <tr>{t.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {list.slice(0, shown).map((r) => {
                const liq = liquidity(r, days);
                return (
                  <tr key={r.isin}>
                    <th scope="row">
                      <a href={href(lang, `/india/bonds/${r.isin}`)}>{bondTitle(r, lang)}</a>
                      <span className="bf-sub">{r.kind === 'sdl' || r.kind === 'gsec' || r.kind === 'tbill' ? r.symbol : issuerName(r, lang)}</span>
                    </th>
                    <td>{r.coupon === 0 ? t.zero : r.coupon != null ? `${r.coupon}%` : '–'}</td>
                    <td title={r.maturity_exact ? undefined : t.approx}>{r.maturity_exact ? r.maturity.split('-').reverse().join('/') : r.maturity.slice(0, 4)}</td>
                    <td>{fmtPrice(r.price)}</td>
                    <td>{r.ytm != null ? `${r.ytm.toFixed(2)}%` : r.kind === 'sgb' && r.premium_pct != null ? <span className="muted">{r.premium_pct > 0 ? '+' : ''}{r.premium_pct.toFixed(1)}% {lang === 'hi' ? 'बनाम सोना' : 'vs gold'}</span> : '–'}</td>
                    <td><span className={`bf-liq bf-liq-${liq}`}>{t.liq[liq]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {shown < list.length && (
        <button type="button" className="btn btn-ghost bf-more" onClick={() => setShown((n) => n + PAGE * 2)}>
          {t.more(Math.min(PAGE * 2, list.length - shown))}
        </button>
      )}
    </div>
  );
}
