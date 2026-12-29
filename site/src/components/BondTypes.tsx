import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GOALS, TYPES, grow, yieldOf, type BondType, type Goal, type Live } from '../lib/bondTypes';
import { matchTypes, needsEarly } from '../lib/typeMatch';
import { rupees } from '../lib/format';
import type { Lang } from '../lib/i18n';
import { Certificate, Field, Segmented } from './ui';

const SLABS = [0, 5, 10, 15, 20, 25, 30];
const FD = TYPES[0];
const START = ['fd', 'tbill', 'gsec', 'frsb'];
const MAX = 4;

const T = {
  en: {
    band: 'Find your type',
    goal: 'What do you want from this money?',
    early: 'Might you need it back early?',
    earlyOptions: ['Maybe', 'No, I can wait'],
    slab: 'Your tax slab',
    slabHint: 'Your highest income tax rate. Most bond interest is taxed at it.',
    pickFirst: 'Pick a goal to see which types fit it, and why.',
    foot: 'Your matches below',
    matches: (n: number) => (n === 1 ? 'One type fits' : n === 2 ? 'Two types fit' : 'Three types that fit'),
    filter: 'This only filters the facts on this page by your answers. It doesn’t know your situation, and it isn’t advice.',
    why: 'Why it matched',
    but: 'Know before you choose',
    risky: 'Higher risk',
    safest: (n: number, word: string, who: string) => `Safety ${n} of 5 on our scale (${word.toLowerCase()}). You lend to: ${who}.`,
    beatFd: (y: string, fd: string) => `Its rate is ${y}, against ${fd} for a big-bank FD, before tax.`,
    income: 'It pays you interest while you hold it.',
    incomeFund: 'The fund’s bonds pay interest, but it doesn’t promise you a fixed payout.',
    short: 'It can last under a year:',
    ends5: (v: string, s: number) => `₹1 lakh would be about ${v} after 5 years, after tax at ${s}%.`,
    selling: 'Selling early:',
    alsoLower: (s: number) => `Also fit, but leave less after tax at ${s}% (or have no fixed rate):`,
    alsoHard: 'Also fit, but are hard or impossible to sell early:',
    cmpTitle: 'Compare side by side',
    cmpIntro: (s: number) => `Up to ${MAX} at a time. After-tax figures use a ${s}% slab.`,
    cmpFd: 'The bank FD is there as a yardstick.',
    changeSlab: 'Change slab',
    empty: 'Nothing to compare yet. Add a type below.',
    add: 'Add a type',
    addPick: 'Choose…',
    full: `That’s ${MAX}, the most that fit side by side. Remove one to add another.`,
    remove: 'Remove',
    removeName: (n: string) => `Remove ${n} from the comparison`,
    grows: '₹1 lakh after 5 years, after tax',
    growsNote:
      'If interest is reinvested at today’s rate, after tax at your slab plus cess. A rough guide, not a promise: rates change, and some of these can’t be held for exactly 5 years.',
    noNumber: 'Depends on the gold price or the fund',
    vsFd: (d: string) => `${d} vs an FD`,
    yield: 'Yield a year',
    safety: 'Safety',
    ofFive: (n: number) => `${n} of 5`,
    safetyWords: ['', 'High risk', 'Some risk', 'Safe', 'Very safe', 'As safe as it gets'],
    swings: 'Price if sold early',
    swingWords: ['Can’t be sold', 'Barely moves', 'Moves a little', 'Moves with rates', 'Moves a lot', 'Moves with gold'],
    min: 'Minimum',
    tenure: 'How long',
    tax: 'Tax',
    sell: 'Selling early',
    buy: 'How to buy',
    watch: 'Watch out',
    issuer: 'Who you lend to',
    examples: 'Names you’ll see',
    today: 'today',
    all: 'Every type, one by one',
    allNote: 'Open any type for the full details.',
    inCompare: 'In the comparison',
    addThis: 'Add to the comparison',
    aaa: '5-year government bond + 0.6–0.8%',
  },
  hi: {
    band: 'अपना प्रकार ढूँढें',
    goal: 'इस पैसे से आप क्या चाहते हैं?',
    early: 'क्या पैसा बीच में चाहिए हो सकता है?',
    earlyOptions: ['हो सकता है', 'नहीं, रुक सकते हैं'],
    slab: 'आपका टैक्स स्लैब',
    slabHint: 'आपकी सबसे ऊँची आयकर दर। ज़्यादातर बॉन्ड के ब्याज पर इसी दर से टैक्स लगता है।',
    pickFirst: 'ऊपर से चुनें, फिर देखें कि कौन से प्रकार मेल खाते हैं और क्यों।',
    foot: 'नतीजे नीचे देखें',
    matches: (n: number) => (n === 1 ? 'एक प्रकार मेल खाता है' : n === 2 ? 'दो प्रकार मेल खाते हैं' : 'तीन प्रकार जो मेल खाते हैं'),
    filter: 'यह सिर्फ़ आपके जवाबों के हिसाब से इस पेज की जानकारी छाँटता है। इसे आपकी स्थिति नहीं पता, और यह निवेश की सलाह नहीं है।',
    why: 'क्यों मेल खाता है',
    but: 'चुनने से पहले जानें',
    risky: 'ऊँचा जोखिम',
    safest: (n: number, word: string, who: string) => `हमारे पैमाने पर सुरक्षा 5 में से ${n} (${word})। उधार किसे: ${who}।`,
    beatFd: (y: string, fd: string) => `इसकी दर ${y} है, जबकि बड़े बैंक की एफडी ${fd} देती है, टैक्स से पहले।`,
    income: 'जब तक यह आपके पास है, ब्याज मिलता रहता है।',
    incomeFund: 'फ़ंड के बॉन्ड ब्याज देते हैं, पर आपको तय रक़म मिलने का वादा नहीं है।',
    short: 'इसकी अवधि एक साल से कम हो सकती है:',
    ends5: (v: string, s: number) => `₹1 लाख 5 साल में लगभग ${v} हो जाएँगे, ${s}% स्लैब का टैक्स देने के बाद।`,
    selling: 'जल्दी बेचना:',
    alsoLower: (s: number) => `ये भी मेल खाते हैं, पर ${s}% स्लैब में टैक्स के बाद कम बचता है (या इनकी कोई तय दर नहीं है):`,
    alsoHard: 'ये भी मेल खाते हैं, पर इन्हें जल्दी बेचना मुश्किल या नामुमकिन है:',
    cmpTitle: 'आमने-सामने तुलना',
    cmpIntro: (s: number) => `एक बार में ${MAX} तक। टैक्स के बाद की रक़म ${s}% स्लैब के हिसाब से है।`,
    cmpFd: 'बैंक एफडी तुलना के पैमाने के तौर पर है।',
    changeSlab: 'स्लैब बदलें',
    empty: 'अभी तुलना के लिए कुछ नहीं है। नीचे से कोई प्रकार जोड़ें।',
    add: 'एक प्रकार जोड़ें',
    addPick: 'चुनें…',
    full: `एक साथ ज़्यादा से ज़्यादा ${MAX} की तुलना हो सकती है। दूसरा जोड़ने के लिए पहले एक हटाएँ।`,
    remove: 'हटाएँ',
    removeName: (n: string) => `${n} को तुलना से हटाएँ`,
    grows: '5 साल में ₹1 लाख, टैक्स के बाद',
    growsNote:
      'अगर ब्याज आज की दर पर दोबारा लगाया जाए, आपके स्लैब और सेस के टैक्स के बाद। यह मोटा अनुमान है, वादा नहीं: दरें बदलती हैं, और इनमें से कुछ ठीक 5 साल तक नहीं रखे जा सकते।',
    noNumber: 'सोने के भाव या फ़ंड पर निर्भर',
    vsFd: (d: string) => `एफडी से ${d}`,
    yield: 'सालाना यील्ड',
    safety: 'सुरक्षा',
    ofFive: (n: number) => `5 में से ${n}`,
    safetyWords: ['', 'ऊँचा जोखिम', 'कुछ जोखिम', 'सुरक्षित', 'बहुत सुरक्षित', 'सबसे सुरक्षित'],
    swings: 'जल्दी बेचने पर कीमत',
    swingWords: ['बेच नहीं सकते', 'लगभग नहीं बदलती', 'थोड़ी बदलती है', 'दरों के साथ बदलती है', 'बहुत बदलती है', 'सोने के साथ बदलती है'],
    min: 'कम से कम कितना',
    tenure: 'कितने समय',
    tax: 'टैक्स',
    sell: 'जल्दी बेचना',
    buy: 'कैसे ख़रीदें',
    watch: 'ध्यान दें',
    issuer: 'आप किसे उधार देते हैं',
    examples: 'जो नाम आप देखेंगे',
    today: 'आज',
    all: 'सभी प्रकार, एक-एक करके',
    allNote: 'पूरी जानकारी के लिए कोई भी प्रकार खोलें।',
    inCompare: 'तुलना में है',
    addThis: 'तुलना में जोड़ें',
    aaa: '5 साल के सरकारी बॉन्ड + 0.6–0.8%',
  },
};

const isGoal = (v: string | null): v is Goal => GOALS.some((g) => g.id === v);

export default function BondTypes({ live, lang = 'en' }: { live: Live; lang?: Lang }) {
  const t = T[lang];
  const [goal, setGoal] = useState<Goal | null>(null);
  const [early, setEarly] = useState(true);
  const [slab, setSlab] = useState(20);
  const [picked, setPicked] = useState<string[]>(START);
  const [openType, setOpenType] = useState<string | null>(null);
  const slabRef = useRef<HTMLSelectElement>(null);

  const withFd = (types: BondType[]) => [...types.map((b) => b.id), ...(types.some((b) => b.id === 'fd') ? [] : ['fd'])];
  /** New answers bring a new comparison: the matches, plus the FD as the yardstick. */
  const answer = (next: { goal?: Goal; early?: boolean; slab?: number }) => {
    const g = next.goal ?? goal;
    const e = next.early ?? early;
    const s = next.slab ?? slab;
    setGoal(g);
    setEarly(e);
    setSlab(s);
    if (!g) return;
    // A new slab can reorder the matches, but it shouldn't undo the reader's own choice of columns.
    const before = goal && withFd(matchTypes(goal, early, live, slab).shown).join();
    if (next.slab === undefined || picked.join() === before) setPicked(withFd(matchTypes(g, e, live, s).shown));
    const q = new URLSearchParams({ goal: g });
    if (needsEarly(g) && !e) q.set('early', 'no');
    if (s !== 20) q.set('slab', String(s));
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${q}`);
  };

  // Answers from the link, and #gsec style links from bond pages, which open that type's details.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const g = q.get('goal');
    if (isGoal(g)) {
      const e = q.get('early') !== 'no';
      const s = SLABS.includes(Number(q.get('slab') ?? 20)) ? Number(q.get('slab') ?? 20) : 20;
      setGoal(g);
      setEarly(e);
      setSlab(s);
      setPicked(withFd(matchTypes(g, e, live, s).shown));
    }
    const openHash = () => {
      const id = window.location.hash.slice(1);
      if (!TYPES.some((b) => b.id === id)) return;
      setOpenType(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    };
    openHash();
    window.addEventListener('hashchange', openHash);
    return () => window.removeEventListener('hashchange', openHash);
  }, []);

  const m = goal ? matchTypes(goal, early, live, slab) : null;
  const asksEarly = goal !== null && needsEarly(goal);
  const chosen = picked.map((id) => TYPES.find((b) => b.id === id)!);
  const spare = TYPES.filter((b) => !picked.includes(b.id));
  const add = (id: string) => setPicked((p) => (p.includes(id) || p.length >= MAX ? p : [...p, id]));
  const drop = (id: string) => setPicked((p) => p.filter((x) => x !== id));
  const fdGrow = grow(FD, live, slab)!;

  const rate = (b: BondType) => {
    const y = b.yield;
    if (y.kind === 'live') return { big: `${live[y.key].toFixed(2)}%`, small: `${t.today}, ${live.asOf}` };
    if (y.kind === 'aaa') return { big: `${(live.gsec5 + 0.6).toFixed(1)}–${(live.gsec5 + 0.8).toFixed(1)}%`, small: t.aaa };
    if (y.kind === 'fixed') return { big: `${y.v.toFixed(2)}%`, small: y.asOf[lang] };
    if (y.kind === 'range') return { big: `${y.lo}–${y.hi}%`, small: y.note[lang] };
    return { big: y.big[lang], small: y.note[lang] };
  };

  /** Why a type matched, said with the same facts the filter used. */
  const reasons = (b: BondType, g: Goal): ReactNode[] => {
    const out: ReactNode[] = [];
    if (g === 'safest') out.push(t.safest(b.safety, t.safetyWords[b.safety], b.issuer[lang]));
    if (g === 'beat-fd') out.push(t.beatFd(rate(b).big, `${yieldOf(FD, live)!.toFixed(2)}%`));
    if (g === 'income') out.push(b.taxKind === 'fund' ? t.incomeFund : t.income);
    if (g === 'short') out.push(<>{t.short} {b.tenure[lang]}</>);
    if (g === 'tax-gain' || g === 'high-slab') out.push(b.tax[lang]);
    if (g === 'gold') out.push(b.yield.kind === 'none' ? b.yield.note[lang] : b.what[lang]);
    if (asksEarly) {
      const v = grow(b, live, slab);
      if (early) out.push(<>{t.selling} {b.sellNote[lang]}</>);
      else if (v !== null) out.push(t.ends5(rupees(v), slab));
    }
    return out;
  };

  const names = (types: BondType[]) => types.map((b, i) => (
    <span key={b.id}>{i > 0 && ', '}<a href={`#${b.id}`} onClick={() => setOpenType(b.id)}>{b.name[lang]}</a></span>
  ));

  const row = (label: string, cell: (b: BondType) => ReactNode, cls = '') => (
    <tbody className={cls}>
      <tr className="kt-row"><th scope="rowgroup" colSpan={chosen.length}><span>{label}</span></th></tr>
      <tr>{chosen.map((b) => <td key={b.id}>{cell(b)}</td>)}</tr>
    </tbody>
  );

  return (
    <div className="kt">
      <Certificate label={t.band} foot={m ? t.foot : undefined}>
        <div className="kt-ask">
          <fieldset className="field">
            <legend className="kt-q">{t.goal}</legend>
            <div className="kt-goals">
              {GOALS.map((g) => (
                <label key={g.id}>
                  <input type="radio" name="kt-goal" checked={goal === g.id} onChange={() => answer({ goal: g.id })} />
                  <span>{g.label[lang]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="kt-more">
            {asksEarly && (
              <Segmented label={t.early} options={t.earlyOptions.map((label, i) => ({ value: i, label }))} value={early ? 0 : 1} onChange={(v) => answer({ early: v === 0 })} />
            )}
            <Field label={t.slab} hint={t.slabHint}>
              <select id="kt-slab" ref={slabRef} value={slab} onChange={(e) => answer({ slab: Number(e.target.value) })}>
                {SLABS.map((s) => <option key={s} value={s}>{s}%</option>)}
              </select>
            </Field>
          </div>
          {!m && <p className="kt-prompt">{t.pickFirst}</p>}
        </div>
      </Certificate>

      <p className="visually-hidden" role="status">{m ? `${t.matches(m.shown.length)}: ${m.shown.map((b) => b.name[lang]).join(', ')}` : ''}</p>
      {m && goal && (
        <section className="kt-matches" aria-labelledby="kt-m-h">
          <h2 id="kt-m-h">{t.matches(m.shown.length)}</h2>
          <p className="muted">{t.filter}</p>
          <ul className="kt-slips" role="list">
            {m.shown.map((b) => (
              <li key={b.id}>
                <h3>{b.name[lang]}</h3>
                <p className="kt-rate"><strong>{rate(b).big}</strong><span>{rate(b).small}</span></p>
                <p>{b.what[lang]}</p>
                <h4>{t.why}</h4>
                <ul>{reasons(b, goal).map((r, i) => <li key={i}>{r}</li>)}</ul>
                <h4>{t.but}</h4>
                <p>{b.watch[lang]}</p>
              </li>
            ))}
          </ul>
          {m.hardToSell.length > 0 && <p className="kt-also">{t.alsoHard} {names(m.hardToSell)}</p>}
          {m.lower.length > 0 && <p className="kt-also">{t.alsoLower(slab)} {names(m.lower)}</p>}
        </section>
      )}

      <section className="section" id="compare" aria-labelledby="kt-c-h">
        <div className="section-head"><h2 id="kt-c-h">{t.cmpTitle}</h2></div>
        <p>
          {t.cmpIntro(slab)} {picked.includes('fd') && t.cmpFd}{' '}
          <button type="button" className="kt-text" onClick={() => { slabRef.current?.focus({ preventScroll: true }); slabRef.current?.scrollIntoView({ block: 'center' }); }}>{t.changeSlab}</button>
        </p>
        {chosen.length === 0 ? <p>{t.empty}</p> : (
          <div className="table-wrap kt-wrap" role="region" aria-label={chosen.map((b) => b.name[lang]).join(', ')} tabIndex={0}>
            <table className="kt-table" style={{ '--cols': chosen.length } as React.CSSProperties}>
              <thead>
                <tr>
                  {chosen.map((b) => (
                    <th key={b.id} scope="col">
                      <span>{b.name[lang]}</span>
                      {b.tone === 'risk' && <em>{t.risky}</em>}
                      <button type="button" className="kt-text" aria-label={t.removeName(b.name[lang])} onClick={() => drop(b.id)}>{t.remove}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              {row(t.grows, (b) => {
                const v = grow(b, live, slab);
                if (v === null) return <span className="muted">{t.noNumber}</span>;
                const diff = v - fdGrow;
                return (
                  <>
                    <strong className="kt-big">{rupees(v)}</strong>
                    {b.id !== 'fd' && <span className={diff >= 0 ? 'pos' : 'neg'}>{t.vsFd(`${diff >= 0 ? '+' : '−'}${rupees(Math.abs(diff))}`)}</span>}
                  </>
                );
              })}
              {row(t.yield, (b) => <><strong className="kt-mid">{rate(b).big}</strong><span className="muted">{rate(b).small}</span></>)}
              {row(t.safety, (b) => (
                <>
                  <span className="kt-ticks" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= b.safety ? 'on' : ''} />)}</span>
                  <span>{t.ofFive(b.safety)}: {t.safetyWords[b.safety].toLowerCase()}</span>
                </>
              ))}
              {row(t.swings, (b) => t.swingWords[b.swings])}
              {row(t.min, (b) => b.min[lang])}
              {row(t.tenure, (b) => b.tenure[lang])}
              {row(t.tax, (b) => b.tax[lang])}
              {row(t.sell, (b) => b.sellNote[lang])}
              {row(t.buy, (b) => b.buy[lang])}
              {row(t.watch, (b) => b.watch[lang])}
            </table>
          </div>
        )}
        <div className="kt-add">
          {picked.length < MAX ? (
            <Field label={t.add}>
              <select value="" onChange={(e) => add(e.target.value)}>
                <option value="" disabled>{t.addPick}</option>
                {spare.map((b) => <option key={b.id} value={b.id}>{b.name[lang]}</option>)}
              </select>
            </Field>
          ) : <p>{t.full}</p>}
        </div>
        <p className="muted small">{t.growsNote}</p>
      </section>

      <section className="section" id="all" aria-labelledby="kt-a-h">
        <div className="section-head"><h2 id="kt-a-h">{t.all}</h2><p className="muted small">{t.allNote}</p></div>
        <div className="kt-all">
          {TYPES.map((b) => {
            const on = picked.includes(b.id);
            return (
              <details key={b.id} id={b.id} open={openType === b.id || undefined}>
                <summary>
                  <span className="kt-name">{b.name[lang]}{b.tone === 'risk' && <em>{t.risky}</em>}</span>
                  <span className="kt-sum-rate">{rate(b).big}</span>
                </summary>
                <div className="kt-detail">
                  <p>{b.what[lang]}</p>
                  <dl>
                    {([
                      [t.yield, <>{rate(b).big} <span className="muted">({rate(b).small})</span></>],
                      [t.safety, `${t.ofFive(b.safety)}: ${t.safetyWords[b.safety].toLowerCase()}`],
                      [t.issuer, b.issuer[lang]],
                      [t.min, b.min[lang]],
                      [t.tenure, b.tenure[lang]],
                      [t.tax, b.tax[lang]],
                      [t.sell, b.sellNote[lang]],
                      [t.buy, b.buy[lang]],
                      [t.watch, b.watch[lang]],
                      [t.examples, <span lang="en">{b.examples(live).join(' · ')}</span>],
                    ] as [string, ReactNode][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                  </dl>
                  {b.id === 'fund' && <p><a href={lang === 'hi' ? '/hi/india/etfs' : '/india/etfs'}>{lang === 'hi' ? 'गोल्ड और बॉन्ड ईटीएफ़: फ़ीस और टैक्स' : 'Gold and bond ETFs: fees and tax'}</a></p>}
                  {on ? <p className="muted">{t.inCompare}</p>
                    : picked.length < MAX ? <button type="button" className="kt-text" onClick={() => add(b.id)}>{t.addThis}</button>
                    : <p className="muted">{t.full}</p>}
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
