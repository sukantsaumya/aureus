import { useEffect, useMemo, useState } from 'react';
import { evaluate, exitDates, maturity, projectPrice, RULE_CHANGE, type GainTax, type Holding, type Result } from '../lib/sgb';
import type { Lang } from '../lib/i18n';

type Point = [string, number];

interface Props {
  today: string; // date of the latest gold price
  goldToday: number; // IBJA 999, ₹ per gram
  daily: Point[]; // IBJA daily closes (recent)
  weekly: Point[]; // long history (ETF-scaled before IBJA starts)
  lang?: Lang;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `${x < 0 ? '−' : ''}₹${inr.format(Math.abs(Math.round(x)))}`;
const pctf = (x: number, d = 1) => `${x < 0 ? '−' : ''}${Math.abs(x * 100).toFixed(d)}%`;
const dfmt = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
};

// New tax regime slabs (FY 2026-27): what each income range pays on its top rupee.
const SLAB_RATES = [0, 5, 10, 15, 20, 25, 30];

type S = string;
// lib/sgb.ts raises these in English; the Hindi page shows them in Hindi.
const HI_ERRORS: Record<string, string> = {
  'Grams and issue price must be positive.': 'ग्राम और इश्यू कीमत शून्य से ज़्यादा होने चाहिए।',
  'Add the date and price you bought at.': 'ख़रीदने की तारीख़ और कीमत डालें।',
  'The purchase date must be between the issue date and maturity.': 'ख़रीदने की तारीख़ इश्यू और मैच्योरिटी के बीच होनी चाहिए।',
  'Redemption has to be on an RBI exit date (from year 5) or at maturity.': 'रिडेम्पशन आरबीआई की निकासी तारीख़ (5वें साल से) या मैच्योरिटी पर ही हो सकता है।',
  'Redemption has to come after the purchase.': 'रिडेम्पशन ख़रीद के बाद ही हो सकता है।',
};
const T = {
  en: {
    slabs: ['Up to ₹4 lakh a year', '₹4–8 lakh', '₹8–12 lakh', '₹12–16 lakh', '₹16–20 lakh', '₹20–24 lakh', 'Over ₹24 lakh'],
    slabTax: (x: number) => `(${x}% tax)`,
    errNoExit: 'Pick a valid issue date to see the exit dates.',
    formLabel: 'Your gold bond',
    how: 'How did you get it?',
    fromRbi: 'From the RBI at issue',
    fromRbiHint: 'Bank, post office or broker, when the series opened',
    onExchange: 'On the stock exchange',
    onExchangeHint: 'Bought later from another investor on NSE/BSE',
    issueDate: 'Issue date',
    issueDateHint: 'On your SGB statement or broker app',
    issuePrice: 'Issue price (₹ per gram)',
    issuePriceHint: 'Interest is 2.5% a year of this',
    grams: 'How many grams?',
    income: 'Your yearly income',
    incomeHint: 'Decides the tax on the interest (new tax regime)',
    buyDate: 'Date you bought',
    buyPrice: 'Price you paid (₹ per gram)',
    when: 'When do you want to cash out?',
    maturityTag: ' (maturity)',
    pastTag: ' (past)',
    whenHint: 'The RBI buys bonds back only on these dates: every six months from year 5, or at the end of year 8.',
    moreOptions: (future: boolean) => `More options: gold price ${future ? 'forecast' : 'used'}`,
    growth: (g: number) => `Gold growth until then: ${g > 0 ? '+' : ''}${g}% a year`,
    growthHint: (p: S, dt: S) => `From today's ${p}/g (IBJA, ${dt}). Nobody knows this: try a few values. Gold has averaged about 15% a year over 10 years, and fell this year.`,
    redPrice: 'Redemption price (₹ per gram)',
    src: {
      ibja: 'Average of IBJA closing prices over the 3 business days before, which is how the RBI sets it. ',
      approx: 'Estimated from our gold history; type the RBI’s published price for an exact answer. ',
      projected: 'Projected from today’s price at the growth rate above. ',
      yours: 'Using the price you typed. ',
    } as Record<string, string>,
    blank: 'Leave blank to use ours.',
    result: 'Result',
    getBack: "You'd get back, after all tax",
    sentence: (inv: S, dt: S, gain: boolean, amt: React.ReactNode, x: S) => <>You put in {inv}. Cashing out on <strong>{dt}</strong>, you'd {gain ? 'gain' : 'lose'}{' '}{amt}, like earning{' '}<strong>{x} a year</strong>.</>,
    headsUp: <><strong>Heads up:</strong> experts disagree whether cashing out early is taxed. We've assumed it is (12.5%), so the real answer can only be better. A tax adviser can confirm.</>,
    taxOnGain: 'Tax on the gain: ',
    rule: (r: GainTax) => r.rule,
    howGot: 'How we got this number',
    invested: 'You invested',
    interest: 'Interest received (2.5% a year)',
    interestTax: (slab: number) => `Tax on interest (${slab}% + cess)`,
    redemption: (g: number, p: S) => `Redemption: ${g} g × ${p}`,
    gainTax: (g: S) => `Tax on gain of ${g}`,
    total: 'Total you get back',
    tds: 'Interest is paid every six months and has no TDS, so you must declare it in your tax return yourself.',
    oldRule: ' This exit was before 1 April 2026, so the old tax-free rule applies.',
    copied: 'Link copied',
    copy: 'Copy a link to this calculation',
    bestTime: 'When is the best time to cash out?',
    same: 'Same bond, same assumptions, after all tax.',
    subscribers: 'For subscribers, only holding to maturity keeps the gain tax-free under the 2026 rules.',
    cols: ['Cash out on', 'Gold / gram', 'Tax on gain', 'You get back', 'Like a yearly return of'],
    maturityDot: ' · maturity',
    taxFree: 'Tax-free',
    footnote: (g: number) => `* projected at ${g}% a year from today. ~ estimated from our history.`,
  },
  hi: {
    slabs: ['₹4 लाख सालाना तक', '₹4–8 लाख', '₹8–12 लाख', '₹12–16 लाख', '₹16–20 लाख', '₹20–24 लाख', '₹24 लाख से ज़्यादा'],
    slabTax: (x: number) => `(${x}% टैक्स)`,
    errNoExit: 'निकलने की तारीख़ें देखने के लिए सही इश्यू तारीख़ चुनें।',
    formLabel: 'आपका गोल्ड बॉन्ड',
    how: 'आपने इसे कैसे लिया?',
    fromRbi: 'इश्यू के समय आरबीआई से',
    fromRbiHint: 'सीरीज़ खुलने पर बैंक, डाकघर या ब्रोकर से',
    onExchange: 'स्टॉक एक्सचेंज पर',
    onExchangeHint: 'बाद में NSE/BSE पर किसी दूसरे निवेशक से ख़रीदा',
    issueDate: 'इश्यू की तारीख़',
    issueDateHint: 'आपके एसजीबी स्टेटमेंट या ब्रोकर ऐप में',
    issuePrice: 'इश्यू कीमत (₹ प्रति ग्राम)',
    issuePriceHint: 'इसी का 2.5% सालाना ब्याज मिलता है',
    grams: 'कितने ग्राम?',
    income: 'आपकी सालाना आय',
    incomeHint: 'इसी से ब्याज पर टैक्स तय होता है (नई टैक्स व्यवस्था)',
    buyDate: 'ख़रीदने की तारीख़',
    buyPrice: 'आपने कितना दिया (₹ प्रति ग्राम)',
    when: 'आप कब निकलना चाहते हैं?',
    maturityTag: ' (मैच्योरिटी)',
    pastTag: ' (बीत चुकी)',
    whenHint: 'आरबीआई सिर्फ़ इन्हीं तारीख़ों पर बॉन्ड वापस लेता है: 5वें साल से हर छह महीने, या 8वें साल के अंत में।',
    moreOptions: (future: boolean) => `और विकल्प: सोने का ${future ? 'अनुमानित' : 'इस्तेमाल किया गया'} भाव`,
    growth: (g: number) => `तब तक सोने की बढ़त: ${g > 0 ? '+' : ''}${g}% सालाना`,
    growthHint: (p: S, dt: S) => `आज के ${p}/ग्राम से (IBJA, ${dt})। यह कोई नहीं जानता: कुछ अलग-अलग मान आज़माएँ। पिछले 10 साल में सोना औसतन लगभग 15% सालाना बढ़ा है, और इस साल गिरा है।`,
    redPrice: 'रिडेम्पशन कीमत (₹ प्रति ग्राम)',
    src: {
      ibja: 'पिछले 3 कामकाजी दिनों की IBJA क्लोज़िंग कीमतों का औसत, आरबीआई इसी तरह तय करता है। ',
      approx: 'हमारे सोने के इतिहास से अनुमान; सटीक जवाब के लिए आरबीआई की घोषित कीमत डालें। ',
      projected: 'ऊपर दी गई बढ़त की दर से आज की कीमत से अनुमान। ',
      yours: 'आपकी डाली गई कीमत इस्तेमाल हो रही है। ',
    } as Record<string, string>,
    blank: 'हमारी कीमत इस्तेमाल करने के लिए ख़ाली छोड़ें।',
    result: 'नतीजा',
    getBack: 'सारे टैक्स के बाद आपको वापस मिलेगा',
    sentence: (inv: S, dt: S, gain: boolean, amt: React.ReactNode, x: S) => <>आपने {inv} लगाए। <strong>{dt}</strong> को निकलने पर आपको{' '}{amt} का {gain ? 'फ़ायदा' : 'नुक़सान'} होगा, यानी{' '}<strong>सालाना {x}</strong> कमाई जैसा।</>,
    headsUp: <><strong>ध्यान दें:</strong> जानकारों में मतभेद है कि जल्दी निकलने पर टैक्स लगता है या नहीं। हमने माना है कि लगता है (12.5%), इसलिए असली नतीजा इससे बेहतर ही होगा। कोई टैक्स सलाहकार पुष्टि कर सकता है।</>,
    taxOnGain: 'मुनाफ़े पर टैक्स: ',
    rule: (r: GainTax) => {
      const term = r.longTerm ? 'लॉन्ग-टर्म, 12.5%' : 'शॉर्ट-टर्म, आपकी स्लैब दर से';
      if (r.kind === 'old-rule') return 'टैक्स-फ़्री: 1 अप्रैल 2026 से पहले आरबीआई के साथ रिडीम किया, पुराने नियम के तहत।';
      if (r.kind === 'held-to-maturity') return 'टैक्स-फ़्री: आपने इश्यू के समय लिया और मैच्योरिटी तक रखा।';
      if (r.kind === 'early-redemption') return `टैक्स लगेगा (${term}): जल्दी रिडेम्पशन, बजट 2026 की NISM की व्याख्या के अनुसार।`;
      return `टैक्स लगेगा (${term}): एक्सचेंज पर ख़रीदे गए बॉन्ड की छूट ख़त्म हो गई, मैच्योरिटी पर भी।`;
    },
    howGot: 'यह संख्या कैसे निकली',
    invested: 'आपने लगाया',
    interest: 'मिला ब्याज (2.5% सालाना)',
    interestTax: (slab: number) => `ब्याज पर टैक्स (${slab}% + सेस)`,
    redemption: (g: number, p: S) => `रिडेम्पशन: ${g} ग्राम × ${p}`,
    gainTax: (g: S) => `${g} के मुनाफ़े पर टैक्स`,
    total: 'कुल वापसी',
    tds: 'ब्याज हर छह महीने मिलता है और इस पर TDS नहीं कटता, इसलिए इसे अपने टैक्स रिटर्न में ख़ुद दिखाना होगा।',
    oldRule: ' यह निकासी 1 अप्रैल 2026 से पहले हुई, इसलिए पुराना टैक्स-फ़्री नियम लागू है।',
    copied: 'लिंक कॉपी हो गया',
    copy: 'इस हिसाब का लिंक कॉपी करें',
    bestTime: 'निकलने का सबसे अच्छा समय कब है?',
    same: 'वही बॉन्ड, वही अनुमान, सारे टैक्स के बाद।',
    subscribers: 'इश्यू के समय लेने वालों के लिए, 2026 के नियमों में सिर्फ़ मैच्योरिटी तक रखने पर ही मुनाफ़ा टैक्स-फ़्री रहता है।',
    cols: ['निकलने की तारीख़', 'सोना / ग्राम', 'मुनाफ़े पर टैक्स', 'आपको मिलेगा', 'सालाना रिटर्न जैसा'],
    maturityDot: ' · मैच्योरिटी',
    taxFree: 'टैक्स-फ़्री',
    footnote: (g: number) => `* आज से ${g}% सालाना की दर पर अनुमान। ~ हमारे इतिहास से अनुमान।`,
  },
};

/**
 * RBI's redemption price is the simple average of IBJA's 999 closing price over the
 * three business days before redemption. For past dates we estimate it from our
 * history (exact for IBJA days we have, approximate before that); for future dates
 * we project today's price at the growth rate you choose.
 */
function goldOn(when: string, daily: Point[], weekly: Point[]): { price: number; exact: boolean } | null {
  const before = daily.filter(([x]) => x < when).slice(-3);
  if (before.length === 3 && daily[0][0] < when) return { price: before.reduce((s, [, v]) => s + v, 0) / 3, exact: true };
  const w = weekly.filter(([x]) => x <= when);
  return w.length ? { price: w[w.length - 1][1], exact: false } : null;
}

interface State {
  mode: 'issue' | 'exchange';
  issueDate: string;
  issuePrice: number;
  grams: number;
  buyDate: string;
  buyPrice: number;
  exit: string;
  growth: number; // % a year, for future exits
  slab: number; // %
  priceOverride: string;
}

const DEFAULTS: State = {
  mode: 'issue',
  issueDate: '2020-12-31',
  issuePrice: 5000,
  grams: 10,
  buyDate: '2024-06-28',
  buyPrice: 7000,
  exit: '',
  growth: 0,
  slab: 20,
  priceOverride: '',
};

const KEYS: Record<keyof State, string> = {
  mode: 'm', issueDate: 'id', issuePrice: 'ip', grams: 'g', buyDate: 'bd', buyPrice: 'bp', exit: 'x', growth: 'gr', slab: 's', priceOverride: 'p',
};

function fromUrl(): Partial<State> {
  if (typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const out: Record<string, unknown> = {};
  for (const [k, short] of Object.entries(KEYS)) {
    const v = q.get(short);
    if (v === null) continue;
    out[k] = typeof DEFAULTS[k as keyof State] === 'number' ? Number(v) : v;
  }
  return out as Partial<State>;
}

export default function SgbCalculator({ today, goldToday, daily, weekly, lang = 'en' }: Props) {
  const t = T[lang];
  const d = (iso: string) => dfmt[lang].format(new Date(`${iso}T00:00:00Z`));
  const [s, setS] = useState<State>(DEFAULTS);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof State>(k: K, v: State[K]) => setS((old) => ({ ...old, [k]: v }));

  useEffect(() => setS((old) => ({ ...old, ...fromUrl() })), []);
  useEffect(() => {
    const q = new URLSearchParams();
    for (const [k, short] of Object.entries(KEYS)) {
      const v = s[k as keyof State];
      if (v !== DEFAULTS[k as keyof State] && v !== '') q.set(short, String(v));
    }
    const url = `${window.location.pathname}${q.size ? `?${q}` : ''}`;
    window.history.replaceState(null, '', url);
  }, [s]);

  const holding: Holding = {
    issueDate: s.issueDate,
    issuePrice: s.issuePrice,
    grams: s.grams,
    boughtAtIssue: s.mode === 'issue',
    purchaseDate: s.mode === 'exchange' ? s.buyDate : undefined,
    purchasePrice: s.mode === 'exchange' ? s.buyPrice : undefined,
  };

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(s.issueDate);
  const exits = validDate ? exitDates(holding).filter((x) => s.mode === 'issue' || x > s.buyDate) : [];
  const exit = exits.includes(s.exit) ? s.exit : exits.find((x) => x >= today) ?? exits[exits.length - 1] ?? '';

  /** Price for any exit date: typed-in override for the chosen one, else history or projection. */
  const priceFor = (when: string) => {
    if (when === exit && s.priceOverride) return { price: Number(s.priceOverride), source: 'yours' as const };
    if (when <= today) {
      const g = goldOn(when, daily, weekly);
      if (g) return { price: g.price, source: g.exact ? ('ibja' as const) : ('approx' as const) };
    }
    return { price: projectPrice(goldToday, today, when, s.growth / 100), source: 'projected' as const };
  };

  let result: Result | null = null;
  let error = '';
  try {
    if (!exit) throw new Error(t.errNoExit);
    result = evaluate(holding, exit, priceFor(exit).price, s.slab / 100);
  } catch (e) {
    const msg = (e as Error).message;
    error = lang === 'hi' ? (HI_ERRORS[msg] ?? msg) : msg;
  }

  const table = useMemo(
    () =>
      exits.map((x) => {
        try {
          const r = evaluate(holding, x, priceFor(x).price, s.slab / 100);
          return { x, r, src: priceFor(x).source };
        } catch {
          return null;
        }
      }).filter(Boolean) as { x: string; r: Result; src: string }[],
    [JSON.stringify(s), exit],
  );

  const exitPrice = exit ? priceFor(exit) : null;
  const share = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
    <div className="grid calc-grid">
      <form className="card sgb-form" onSubmit={(e) => e.preventDefault()} aria-label={t.formLabel}>
        <fieldset className="field">
          <legend>{t.how}</legend>
          <div className="choice">
            <label>
              <input type="radio" name="mode" checked={s.mode === 'issue'} onChange={() => set('mode', 'issue')} />
              <span>{t.fromRbi}<small>{t.fromRbiHint}</small></span>
            </label>
            <label>
              <input type="radio" name="mode" checked={s.mode === 'exchange'} onChange={() => set('mode', 'exchange')} />
              <span>{t.onExchange}<small>{t.onExchangeHint}</small></span>
            </label>
          </div>
        </fieldset>

        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="sg-id">{t.issueDate}</label>
            <input id="sg-id" type="date" value={s.issueDate} onChange={(e) => set('issueDate', e.target.value)} />
            <span className="hint">{t.issueDateHint}</span>
          </div>
          <div className="field">
            <label htmlFor="sg-ip">{t.issuePrice}</label>
            <input id="sg-ip" type="number" min={1} value={s.issuePrice} onChange={(e) => set('issuePrice', Number(e.target.value))} />
            <span className="hint">{t.issuePriceHint}</span>
          </div>
          <div className="field">
            <label htmlFor="sg-g">{t.grams}</label>
            <input id="sg-g" type="number" min={1} step={1} value={s.grams} onChange={(e) => set('grams', Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="sg-slab">{t.income}</label>
            <select id="sg-slab" value={s.slab} onChange={(e) => set('slab', Number(e.target.value))}>
              {SLAB_RATES.map((x, k) => <option key={x} value={x}>{t.slabs[k]} {t.slabTax(x)}</option>)}
            </select>
            <span className="hint">{t.incomeHint}</span>
          </div>
          {s.mode === 'exchange' && (
            <>
              <div className="field">
                <label htmlFor="sg-bd">{t.buyDate}</label>
                <input id="sg-bd" type="date" value={s.buyDate} onChange={(e) => set('buyDate', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="sg-bp">{t.buyPrice}</label>
                <input id="sg-bp" type="number" min={1} value={s.buyPrice} onChange={(e) => set('buyPrice', Number(e.target.value))} />
              </div>
            </>
          )}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="sg-exit">{t.when}</label>
          <select id="sg-exit" value={exit} onChange={(e) => { set('exit', e.target.value); set('priceOverride', ''); }} disabled={!exits.length}>
            {exits.map((x) => (
              <option key={x} value={x}>{d(x)}{x === maturity(holding) ? t.maturityTag : ''}{x < today ? t.pastTag : ''}</option>
            ))}
          </select>
          <span className="hint">{t.whenHint}</span>
        </div>

        <details className="more">
          <summary>{t.moreOptions(Boolean(exit && exit > today))}</summary>
        {exit && exit > today ? (
          <div className="field" style={{ marginTop: 8 }}>
            <label htmlFor="sg-gr">{t.growth(s.growth)}</label>
            <input id="sg-gr" type="range" min={-10} max={15} step={1} value={s.growth} onChange={(e) => set('growth', Number(e.target.value))} />
            <span className="hint">
              {t.growthHint(rs(goldToday), d(today))}
            </span>
          </div>
        ) : null}

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="sg-price">{t.redPrice}</label>
          <input
            id="sg-price"
            type="number"
            min={1}
            placeholder={exitPrice ? String(Math.round(exitPrice.price)) : ''}
            value={s.priceOverride}
            onChange={(e) => set('priceOverride', e.target.value)}
          />
          <span className="hint">
            {exitPrice ? t.src[exitPrice.source] : ''}
            {t.blank}
          </span>
        </div>
        </details>
      </form>

      <section className="card calc-result" aria-live="polite" aria-label={t.result}>
        {error || !result ? (
          <p className="error">{error}</p>
        ) : (
          <>
            <p className="muted small" style={{ margin: 0 }}>{t.getBack}</p>
            <div className="result-hero num">{rs(result.netReceived)}</div>
            <p className="result-sentence" style={{ marginTop: 8 }}>
              {t.sentence(
                rs(result.invested),
                d(exit),
                result.netProfit >= 0,
                <strong className={result.netProfit >= 0 ? 'pos' : 'neg'}>{rs(Math.abs(result.netProfit))}</strong>,
                isFinite(result.xirr) ? pctf(result.xirr) : '–',
              )}
            </p>

            <div className={`callout ${result.tax.contested ? 'warn' : result.tax.exempt ? 'info' : 'info'} small`} style={{ margin: '12px 0' }}>
              <p>
                {result.tax.contested ? (
                  t.headsUp
                ) : (
                  <>
                    <strong>{t.taxOnGain}</strong>
                    {t.rule(result.tax)}
                  </>
                )}
              </p>
            </div>

            <details className="more">
              <summary>{t.howGot}</summary>
            <table className="breakdown">
              <tbody>
                <tr><th scope="row">{t.invested}</th><td>{rs(result.invested)}</td></tr>
                <tr><th scope="row">{t.interest}</th><td>{rs(result.interestGross)}</td></tr>
                <tr className="minus"><th scope="row">{t.interestTax(s.slab)}</th><td>{rs(-result.interestTax)}</td></tr>
                <tr><th scope="row">{t.redemption(s.grams, rs(result.redemptionPrice))}</th><td>{rs(result.redemptionValue)}</td></tr>
                <tr className="minus"><th scope="row">{t.gainTax(rs(result.capitalGain))}</th><td>{rs(-result.gainTax)}</td></tr>
                <tr className="total"><th scope="row">{t.total}</th><td>{rs(result.netReceived)}</td></tr>
              </tbody>
            </table>
            <p className="muted small" style={{ marginTop: 10 }}>
              {t.tds}
              {exit < RULE_CHANGE && t.oldRule}
            </p>
            </details>
            <button type="button" className="link-button" onClick={share}>{copied ? t.copied : t.copy}</button>
          </>
        )}
      </section>
    </div>

      {table.length > 1 && (
        <section className="card section" aria-labelledby="sgb-all-h">
          <h2 id="sgb-all-h" style={{ fontSize: "1.3rem" }}>{t.bestTime}</h2>
          <p className="muted small">
            {t.same} {s.mode === 'issue' && t.subscribers}
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {table.map(({ x, r, src }) => (
                  <tr key={x} aria-current={x === exit ? 'true' : undefined} className={x === exit ? 'current' : ''}>
                    <th scope="row">
                      <button type="button" className="link-button" style={{ margin: 0 }} onClick={() => { set('exit', x); set('priceOverride', ''); }}>
                        {d(x)}
                      </button>
                      {x === maturity(holding) && <span className="muted">{t.maturityDot}</span>}
                    </th>
                    <td>{rs(r.redemptionPrice)}{src === 'projected' ? '*' : src === 'approx' ? '~' : ''}</td>
                    <td>{r.gainTax ? rs(r.gainTax) : r.tax.exempt ? t.taxFree : '₹0'}</td>
                    <td>{rs(r.netReceived)}</td>
                    <td>{isFinite(r.xirr) ? pctf(r.xirr) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: 8, marginBottom: 0 }}>
            {t.footnote(s.growth)}
          </p>
        </section>
      )}
    </>
  );
}
