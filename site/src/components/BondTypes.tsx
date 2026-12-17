import { useEffect, useMemo, useRef, useState } from 'react';
import { GOALS, TYPES, grow, type BondType, type Goal, type Live } from '../lib/bondTypes';
import type { Lang } from '../lib/i18n';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;
const SLABS = [0, 5, 10, 15, 20, 25, 30];
const DEFAULT = ['fd', 'tbill', 'gsec', 'frsb'];
const MAX = 4;

const T = {
  en: {
    goals: 'What are you after?',
    all: 'Show all',
    others: (n: number) => `Show the other ${n} types`,
    hideOthers: 'Hide the others',
    fits: (n: number) => `${n} ${n === 1 ? 'type fits' : 'types fit'}`,
    compare: 'Compare',
    examples: 'Names you’ll see',
    safety: 'Safety',
    yieldToday: 'Yield',
    min: 'Minimum',
    tenure: 'How long',
    more: 'Tax, selling early and how to buy',
    tax: 'Tax',
    sell: 'Selling early',
    buy: 'How to buy',
    watch: 'Watch out',
    issuer: 'Who you lend to',
    safetyWords: ['', 'High risk', 'Some risk', 'Safe', 'Very safe', 'As safe as it gets'],
    swingWords: ['Can’t be sold', 'Barely moves', 'Moves a little', 'Moves with rates', 'Moves a lot', 'Moves with gold'],
    swings: 'Price if sold early',
    today: 'today',
    cmpTitle: 'Compare side by side',
    cmpHint: `Tick “Compare” on up to ${MAX} cards.`,
    cmpEmpty: 'Tick “Compare” on any card to add it here.',
    slab: 'Your tax slab',
    grows: '₹1 lakh after 5 years, after tax',
    growsNote:
      'If interest is reinvested at today’s rate, after tax at your slab plus cess. A rough guide, not a promise: rates change, and some of these can’t be held for exactly 5 years.',
    noNumber: 'Depends on the gold price or the fund',
    remove: (n: string) => `Remove ${n} from the comparison`,
    bar: (n: number) => `${n} selected · Compare ↓`,
    full: `You can compare up to ${MAX} at once.`,
    vsFd: (d: string) => `${d} vs an FD`,
    risky: 'Higher risk',
  },
  hi: {
    goals: 'आप क्या चाहते हैं?',
    all: 'सभी दिखाएँ',
    others: (n: number) => `बाक़ी ${n} प्रकार दिखाएँ`,
    hideOthers: 'बाक़ी छिपाएँ',
    fits: (n: number) => `${n} प्रकार फ़िट बैठते हैं`,
    compare: 'तुलना करें',
    examples: 'जो नाम आप देखेंगे',
    safety: 'सुरक्षा',
    yieldToday: 'यील्ड',
    min: 'न्यूनतम',
    tenure: 'कितने समय',
    more: 'टैक्स, जल्दी बेचना और ख़रीदने का तरीका',
    tax: 'टैक्स',
    sell: 'जल्दी बेचना',
    buy: 'कैसे ख़रीदें',
    watch: 'ध्यान दें',
    issuer: 'आप किसे उधार देते हैं',
    safetyWords: ['', 'ऊँचा जोखिम', 'कुछ जोखिम', 'सुरक्षित', 'बहुत सुरक्षित', 'सबसे सुरक्षित'],
    swingWords: ['बेच नहीं सकते', 'लगभग नहीं बदलती', 'थोड़ी बदलती है', 'दरों के साथ बदलती है', 'बहुत बदलती है', 'सोने के साथ बदलती है'],
    swings: 'जल्दी बेचने पर कीमत',
    today: 'आज',
    cmpTitle: 'आमने-सामने तुलना',
    cmpHint: `ज़्यादा से ज़्यादा ${MAX} कार्ड पर “तुलना करें” चुनें।`,
    cmpEmpty: 'किसी भी कार्ड पर “तुलना करें” चुनकर उसे यहाँ जोड़ें।',
    slab: 'आपका टैक्स स्लैब',
    grows: '5 साल में ₹1 लाख, टैक्स के बाद',
    growsNote:
      'अगर ब्याज आज की दर पर दोबारा लगाया जाए, आपके स्लैब और सेस के टैक्स के बाद। यह मोटा अनुमान है, वादा नहीं: दरें बदलती हैं, और इनमें से कुछ ठीक 5 साल तक नहीं रखे जा सकते।',
    noNumber: 'सोने के भाव या फ़ंड पर निर्भर',
    remove: (n: string) => `${n} को तुलना से हटाएँ`,
    bar: (n: number) => `${n} चुने गए · तुलना देखें ↓`,
    full: `एक बार में ${MAX} तक की तुलना कर सकते हैं।`,
    vsFd: (d: string) => `एफडी से ${d}`,
    risky: 'ऊँचा जोखिम',
  },
};

function yieldText(b: BondType, live: Live, lang: Lang, today: string) {
  const y = b.yield;
  if (y.kind === 'live') return { big: `${live[y.key].toFixed(2)}%`, small: `${today}, ${live.asOf}` };
  if (y.kind === 'aaa')
    return {
      big: `${(live.gsec5 + 0.6).toFixed(1)}–${(live.gsec5 + 0.8).toFixed(1)}%`,
      small: lang === 'hi' ? '5 साल के सरकारी बॉन्ड + 0.6–0.8%' : '5-year government bond + 0.6–0.8%',
    };
  if (y.kind === 'fixed') return { big: `${y.v.toFixed(2)}%`, small: y.asOf[lang] };
  if (y.kind === 'range') return { big: `${y.lo}–${y.hi}%`, small: y.note[lang] };
  return { big: y.big[lang], small: y.note[lang] };
}

function Dots({ n, label }: { n: number; label: string }) {
  return (
    <span className="dots" role="img" aria-label={label} data-level={n}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

export default function BondTypes({ live, lang = 'en' }: { live: Live; lang?: Lang }) {
  const t = T[lang];
  const [goal, setGoal] = useState<Goal | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const [picked, setPicked] = useState<string[]>(DEFAULT);
  const [slab, setSlab] = useState(20);
  const [note, setNote] = useState('');
  const cmpRef = useRef<HTMLElement>(null);
  const [cmpVisible, setCmpVisible] = useState(false);

  useEffect(() => {
    const el = cmpRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCmpVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fits = goal ? TYPES.filter((b) => b.goals.includes(goal)) : TYPES;
  const rest = goal ? TYPES.filter((b) => !b.goals.includes(goal)) : [];
  const chosen = useMemo(() => picked.map((id) => TYPES.find((b) => b.id === id)!).filter(Boolean), [picked]);
  const fdGrow = grow(TYPES[0], live, slab)!;

  const toggle = (id: string) => {
    setNote('');
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (p.length >= MAX) {
        setNote(t.full);
        return p;
      }
      return [...p, id];
    });
  };

  const card = (b: BondType) => {
    const y = yieldText(b, live, lang, t.today);
    const on = picked.includes(b.id);
    return (
      <article key={b.id} id={b.id} className={`card bt-card tone-${b.tone}`}>
        <header className="bt-head">
          <h3>{b.name[lang]}</h3>
          <label className={`bt-pick ${on ? 'on' : ''}`}>
            <input type="checkbox" checked={on} onChange={() => toggle(b.id)} />
            {t.compare}
          </label>
        </header>
        {b.tone === 'risk' && <span className="bt-flag">{t.risky}</span>}
        <p className="bt-what">{b.what[lang]}</p>
        <dl className="bt-stats">
          <div>
            <dt>{t.yieldToday}</dt>
            <dd>
              <strong className="bt-yield">{y.big}</strong>
              <span className="muted small">{y.small}</span>
            </dd>
          </div>
          <div>
            <dt>{t.safety}</dt>
            <dd>
              <Dots n={b.safety} label={`${t.safety}: ${b.safety}/5, ${t.safetyWords[b.safety]}`} />
              <span className="muted small">{t.safetyWords[b.safety]}</span>
            </dd>
          </div>
          <div>
            <dt>{t.min}</dt>
            <dd>{b.min[lang]}</dd>
          </div>
          <div>
            <dt>{t.tenure}</dt>
            <dd>{b.tenure[lang]}</dd>
          </div>
        </dl>
        <div className="bt-examples">
          <span className="muted small">{t.examples}</span>
          <ul>
            {b.examples(live).map((e) => (
              <li key={e} lang="en">{e}</li>
            ))}
          </ul>
        </div>
        <details className="more">
          <summary>{t.more}</summary>
          <dl className="bt-more">
            <dt>{t.issuer}</dt>
            <dd>{b.issuer[lang]}</dd>
            <dt>{t.tax}</dt>
            <dd>{b.tax[lang]}</dd>
            <dt>{t.sell}</dt>
            <dd>{b.sellNote[lang]}</dd>
            <dt>{t.buy}</dt>
            <dd>{b.buy[lang]}</dd>
            <dt>{t.watch}</dt>
            <dd>{b.watch[lang]}</dd>
          </dl>
        </details>
      </article>
    );
  };

  return (
    <div className="bt">
      <div className="bt-goals">
        <span className="bt-goals-label">{t.goals}</span>
        <div className="chips-row" role="group" aria-label={t.goals}>
          <button type="button" aria-pressed={goal === null} onClick={() => { setGoal(null); setShowOthers(false); }}>
            {t.all}
          </button>
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={goal === g.id} onClick={() => { setGoal(g.id); setShowOthers(false); }}>
              {g.label[lang]}
            </button>
          ))}
        </div>
        {goal && <p className="muted small" aria-live="polite" style={{ margin: '8px 0 0' }}>{t.fits(fits.length)}</p>}
      </div>

      <div className="bt-grid">{fits.map(card)}</div>
      {rest.length > 0 && (
        <>
          <button type="button" className="link-button bt-others" aria-expanded={showOthers} onClick={() => setShowOthers((v) => !v)}>
            {showOthers ? t.hideOthers : t.others(rest.length)}
          </button>
          {showOthers && <div className="bt-grid bt-dim">{rest.map(card)}</div>}
        </>
      )}

      <section ref={cmpRef} className="section bt-compare" id="compare" aria-labelledby="cmp-h">
        <div className="section-head">
          <div>
            <h2 id="cmp-h">{t.cmpTitle}</h2>
            <p className="muted small" style={{ margin: 0 }}>{t.cmpHint}</p>
          </div>
          <div className="field bt-slab">
            <label htmlFor="bt-slab">{t.slab}</label>
            <select id="bt-slab" value={slab} onChange={(e) => setSlab(Number(e.target.value))}>
              {SLABS.map((s) => <option key={s} value={s}>{s}%</option>)}
            </select>
          </div>
        </div>
        {note && <p className="callout warn small" role="status">{note}</p>}
        {chosen.length === 0 ? (
          <p className="muted">{t.cmpEmpty}</p>
        ) : (
          <div className="card table-wrap">
            <table className="bt-table">
              <thead>
                <tr>
                  <td />
                  {chosen.map((b) => (
                    <th key={b.id} scope="col" className={`tone-${b.tone}`}>
                      <span>{b.name[lang]}</span>
                      <button type="button" className="bt-x" aria-label={t.remove(b.name[lang])} onClick={() => toggle(b.id)}>×</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="bt-key">
                  <th scope="row">{t.grows}</th>
                  {chosen.map((b) => {
                    const v = grow(b, live, slab);
                    const d = v === null ? null : v - fdGrow;
                    return (
                      <td key={b.id}>
                        {v === null ? <span className="muted small">{t.noNumber}</span> : (
                          <>
                            <strong className="num">{rs(v)}</strong>
                            {b.id !== 'fd' && d !== null && (
                              <span className={`small ${d >= 0 ? 'pos' : 'neg'}`}>{t.vsFd(`${d >= 0 ? '+' : '−'}${rs(Math.abs(d))}`)}</span>
                            )}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row">{t.yieldToday}</th>
                  {chosen.map((b) => {
                    const y = yieldText(b, live, lang, t.today);
                    return <td key={b.id}><strong>{y.big}</strong><span className="muted small">{y.small}</span></td>;
                  })}
                </tr>
                <tr>
                  <th scope="row">{t.safety}</th>
                  {chosen.map((b) => (
                    <td key={b.id}><Dots n={b.safety} label={`${b.safety}/5`} /><span className="small">{t.safetyWords[b.safety]}</span></td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t.swings}</th>
                  {chosen.map((b) => <td key={b.id}>{t.swingWords[b.swings]}</td>)}
                </tr>
                <tr><th scope="row">{t.min}</th>{chosen.map((b) => <td key={b.id}>{b.min[lang]}</td>)}</tr>
                <tr><th scope="row">{t.tenure}</th>{chosen.map((b) => <td key={b.id}>{b.tenure[lang]}</td>)}</tr>
                <tr><th scope="row">{t.tax}</th>{chosen.map((b) => <td key={b.id}>{b.tax[lang]}</td>)}</tr>
                <tr><th scope="row">{t.sell}</th>{chosen.map((b) => <td key={b.id}>{b.sellNote[lang]}</td>)}</tr>
                <tr><th scope="row">{t.buy}</th>{chosen.map((b) => <td key={b.id}>{b.buy[lang]}</td>)}</tr>
                <tr><th scope="row">{t.watch}</th>{chosen.map((b) => <td key={b.id}>{b.watch[lang]}</td>)}</tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small" style={{ marginTop: 10 }}>{t.growsNote}</p>
      </section>

      {picked.length > 0 && !cmpVisible && (
        <a className="bt-bar" href="#compare">{t.bar(picked.length)}</a>
      )}
    </div>
  );
}
