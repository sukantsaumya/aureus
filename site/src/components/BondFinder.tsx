import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import BondList from './BondList';
import { Button, Certificate, Field, Notice } from './ui';
import { NO_FILTERS, PAGE, SORTS, WHEN, WHO, WHO_LABEL, matches, readFilters, search, unpackRows, writeFilters, type Filters, type Kind, type Sort } from '../lib/bondRows';
import type { Lang } from '../lib/i18n';
import './BondFinder.css';

/**
 * The bond finder: who borrows, when the money comes back, then the matching bonds. Every choice is kept in the page's
 * address (?who=gsec&when=4-6), so it survives a reload, the back button and being sent to someone else.
 */

const T = {
  en: {
    title: 'Find a bond',
    who: 'Who borrows your money?',
    anyone: 'Anyone',
    when: 'When do you want it back?',
    anytime: 'Any time',
    whens: { '0-1': 'Under 1 year', '1-4': '1–4 years', '4-6': 'About 5 years', '6-12': '6–12 years', '12-up': 'Over 12 years' } as Record<string, string>,
    whenSaid: { '0-1': 'back within a year', '1-4': 'back in 1–4 years', '4-6': 'back in 4–6 years', '6-12': 'back in 6–12 years', '12-up': 'back in 12 years or more' } as Record<string, string>,
    inYear: (y: string) => `back in ${y}`,
    more: 'More choices',
    year: 'Exact year',
    anyYear: 'Any year',
    state: 'Which state?',
    anyState: 'All states',
    easy: 'Only bonds that trade most days',
    easyNote: 'Easier to sell before the end',
    q: 'Or search by name',
    qHint: 'A name, year, ISIN or NSE symbol',
    show: (n: number) => (n ? `Show ${count(n, 'en')}` : 'Nothing matches'),
    count: (n: number) => count(n, 'en'),
    sort: 'Sort',
    sorts: { traded: 'Most traded first', yield: 'Highest yield first', soonest: 'Soonest first' } as Record<Sort, string>,
    clear: 'Clear all',
    next: (n: number) => `Show ${n} more`,
    none: 'No bond fits all of that.',
    drop: 'Try removing one choice:',
    dropWho: 'Any borrower', dropWhen: 'Any time', dropEasy: 'Include rarely traded', dropQ: 'Clear the search', dropState: 'All states',
    risk: 'Careful:',
    riskNote: 'the highest yields usually come with the highest risk. A company that fails may not pay you back.',
    list: 'Matching bonds',
    easySaid: 'trade most days',
  },
  hi: {
    title: 'बॉन्ड खोजें',
    who: 'पैसा किसे उधार देना है?',
    anyone: 'कोई भी',
    when: 'पैसा वापस कब चाहिए?',
    anytime: 'कभी भी',
    whens: { '0-1': '1 साल से कम', '1-4': '1–4 साल', '4-6': 'लगभग 5 साल', '6-12': '6–12 साल', '12-up': '12 साल से ज़्यादा' } as Record<string, string>,
    whenSaid: { '0-1': 'एक साल के भीतर वापसी', '1-4': '1–4 साल में वापसी', '4-6': '4–6 साल में वापसी', '6-12': '6–12 साल में वापसी', '12-up': '12 साल या उसके बाद वापसी' } as Record<string, string>,
    inYear: (y: string) => `${y} में वापसी`,
    more: 'और विकल्प',
    year: 'कोई एक साल',
    anyYear: 'कोई भी साल',
    state: 'कौन सा राज्य?',
    anyState: 'सभी राज्य',
    easy: 'सिर्फ़ वे बॉन्ड जो लगभग रोज़ बिकते हैं',
    easyNote: 'इन्हें समय से पहले बेचना आसान है',
    q: 'या नाम से खोजें',
    qHint: 'नाम, साल, ISIN या NSE सिंबल',
    show: (n: number) => (n ? `${count(n, 'hi')} देखें` : 'कुछ नहीं मिला'),
    count: (n: number) => count(n, 'hi'),
    sort: 'क्रम',
    sorts: { traded: 'सबसे ज़्यादा बिकने वाले पहले', yield: 'सबसे ज़्यादा यील्ड पहले', soonest: 'जल्दी मैच्योर होने वाले पहले' } as Record<Sort, string>,
    clear: 'सब हटाएँ',
    next: (n: number) => `${n} और दिखाएँ`,
    none: 'इन सब शर्तों वाला कोई बॉन्ड नहीं है।',
    drop: 'कोई एक शर्त हटाकर देखें:',
    dropWho: 'कोई भी उधार लेने वाला', dropWhen: 'कभी भी', dropEasy: 'कम बिकने वाले भी', dropQ: 'खोज हटाएँ', dropState: 'सभी राज्य',
    risk: 'ध्यान दें:',
    riskNote: 'सबसे ज़्यादा यील्ड में आमतौर पर सबसे ज़्यादा जोखिम होता है। कंपनी डूबी तो पैसा वापस नहीं भी मिल सकता।',
    list: 'मिले हुए बॉन्ड',
    easySaid: 'लगभग रोज़ बिकने वाले',
  },
};
const count = (n: number, lang: Lang) => `${n.toLocaleString('en-IN')} ${lang === 'hi' ? 'बॉन्ड' : n === 1 ? 'bond' : 'bonds'}`;

interface ChipsProps { legend: string; any: string; options: { id: string; label: string; n: number }[]; total: number; value: string; onPick: (id: string) => void }
function Chips({ legend, any, options, total, value, onPick }: ChipsProps) {
  return (
    <fieldset className="field finder-group">
      <legend>{legend}</legend>
      <div className="finder-chips">
        {[{ id: '', label: any, n: total }, ...options].map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} data-empty={o.n === 0 || undefined} onClick={() => onPick(value === o.id ? '' : o.id)}>
            {o.label} <small>{o.n.toLocaleString('en-IN')}</small>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface Props {
  /** Every bond, packed by packRows(): far smaller in the page than a list of objects. */
  data: string;
  /** State names in the reader's language, for state bonds. */
  states: [string, string][];
  lang: Lang;
}

export default function BondFinder({ data, states, lang }: Props) {
  const t = T[lang];
  const rows = useMemo(() => unpackRows(data), [data]);
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [moreOpen, setMoreOpen] = useState(false);

  // The server renders the unfiltered list; the address is read before the first paint after loading.
  useLayoutEffect(() => {
    const read = () => {
      const next = readFilters(location.search);
      setF(next);
      if (next.easy || next.when.length === 4) setMoreOpen(true);
    };
    read();
    addEventListener('popstate', read);
    // Coming back to a long list: the browser scrolls before those rows exist and lands in the wrong place, so do it here.
    const y = history.state?.finderY;
    if (y) {
      history.scrollRestoration = 'manual';
      requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' }));
    }
    const leave = () => { try { history.replaceState({ ...history.state, finderY: Math.round(scrollY) }, ''); } catch { /* the reader just starts from the top */ } };
    addEventListener('pagehide', leave);
    return () => { removeEventListener('popstate', read); removeEventListener('pagehide', leave); };
  }, []);
  // Switching language keeps the choices too.
  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>('.lang-switch');
    if (link) link.search = writeFilters(f);
  }, [f]);

  /** A new choice starts again from the first page of results. */
  const set = (patch: Partial<Filters>) => {
    const next = { ...f, n: PAGE, ...patch };
    setF(next);
    try { history.replaceState(history.state, '', `${location.pathname}${writeFilters(next)}${location.hash}`); } catch { /* the browser limits very fast changes; the next one catches up */ }
  };

  const list = useMemo(() => search(rows, f), [rows, f]);
  const tally = (without: Partial<Filters>) => rows.filter((r) => matches(r, { ...f, ...without }));
  const forWho = useMemo(() => tally({ who: '', state: '' }), [rows, f]);
  const forWhen = useMemo(() => tally({ when: '' }), [rows, f]);
  const years = useMemo(() => [...new Set(rows.map((r) => r.due.slice(0, 4)))].sort(), [rows]);

  const chosen = [
    f.who && WHO_LABEL[f.who][lang],
    f.state && (states.find(([id]) => id === f.state)?.[1] ?? f.state),
    f.when && (t.whenSaid[f.when] ?? t.inYear(f.when)),
    f.easy && t.easySaid,
    f.q.trim() && `“${f.q.trim()}”`,
  ].filter(Boolean);
  const drops: [boolean, string, Partial<Filters>][] = [
    [!!f.q.trim(), t.dropQ, { q: '' }],
    [f.easy, t.dropEasy, { easy: false }],
    [!!f.state, t.dropState, { state: '' }],
    [!!f.when, t.dropWhen, { when: '' }],
    [!!f.who, t.dropWho, { who: '', state: '' }],
  ];
  const left = list.length - f.n;

  return (
    <div className="finder">
      <div className="finder-form">
        <Certificate title={t.title}>
          <Chips legend={t.who} any={t.anyone} total={forWho.length} value={f.who}
            options={WHO.map((k) => ({ id: k, label: WHO_LABEL[k][lang], n: forWho.filter((r) => r.kind === k).length }))}
            onPick={(id) => set({ who: id as Kind | '', state: '' })} />
          {f.who === 'sdl' && (
            <Field label={t.state}>
              <select value={f.state} onChange={(e) => set({ state: e.target.value })}>
                <option value="">{t.anyState}</option>
                {states.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </Field>
          )}
          <Chips legend={t.when} any={t.anytime} total={forWhen.length} value={f.when}
            options={Object.entries(WHEN).map(([id, [from, to]]) => ({ id, label: t.whens[id], n: forWhen.filter((r) => r.years >= from && r.years < to).length }))}
            onPick={(when) => set({ when })} />
          <Field label={t.q} hint={t.qHint}>
            <input type="search" value={f.q} autoComplete="off" enterKeyHint="search" onChange={(e) => set({ q: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          </Field>
          <details className="more finder-more" open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
            <summary>{t.more}</summary>
            <Field label={t.year}>
              <select value={f.when.length === 4 ? f.when : ''} onChange={(e) => set({ when: e.target.value })}>
                <option value="">{t.anyYear}</option>
                {years.map((y) => <option key={y}>{y}</option>)}
              </select>
            </Field>
            <label className="finder-check">
              <input type="checkbox" checked={f.easy} onChange={(e) => set({ easy: e.target.checked })} />
              <span>{t.easy}<small>{t.easyNote}</small></span>
            </label>
          </details>
          <div className="finder-go"><Button href="#results">{t.show(list.length)}</Button></div>
        </Certificate>
      </div>

      <section className="finder-results" id="results" aria-labelledby="results-h">
        <div className="finder-head">
          <div>
            <h2 id="results-h" aria-live="polite">{t.count(list.length)}</h2>
            {chosen.length > 0 && (
              <p>{chosen.join(' · ')} <button type="button" className="link-button" onClick={() => set({ ...NO_FILTERS, sort: f.sort })}>{t.clear}</button></p>
            )}
          </div>
          <Field label={t.sort}>
            <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
              {SORTS.map((s) => <option key={s} value={s}>{t.sorts[s]}</option>)}
            </select>
          </Field>
        </div>
        {f.sort === 'yield' && (f.who === '' || f.who === 'corporate') && list.length > 0 && <Notice tone="warn" title={t.risk}>{t.riskNote}</Notice>}
        {list.length === 0 ? (
          <div className="finder-none">
            <p><strong>{t.none}</strong> {t.drop}</p>
            <div className="btn-row">
              {drops.filter(([on]) => on).map(([, label, patch]) => <Button key={label} variant="ghost" onClick={() => set(patch)}>{label}</Button>)}
            </div>
          </div>
        ) : (
          <BondList rows={list.slice(0, f.n)} lang={lang} label={t.list} />
        )}
        {left > 0 && <div className="btn-row"><Button variant="ghost" onClick={() => set({ n: f.n + PAGE * 2 })}>{t.next(Math.min(PAGE * 2, left))}</Button></div>}
      </section>
    </div>
  );
}
