import { useEffect, useRef, useState, type ReactNode } from 'react';
import { evaluate, exitDates, maturity, projectPrice, RULE_CHANGE, type GainTax, type Holding, type Result } from '../lib/sgb';
import type { Lang } from '../lib/i18n';
import { BigNumber, Certificate, Field, Notice, Segmented, Table } from './ui';
import { Fit, Steady } from './Steady';

type Point = [string, number];

interface Props {
  today: string; // date of the latest gold price
  goldToday: number; // IBJA 999, ₹ per gram
  daily: Point[]; // IBJA daily closes (recent)
  weekly: Point[]; // long history (ETF-scaled before IBJA starts)
  /** Gold's yearly return over the last 10 years, and over the last 1, as fractions. */
  past?: [number, number];
  lang?: Lang;
  /** Shown between the certificate and the timeline: where to find the figures it asks for. */
  children?: ReactNode;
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

const SOURCES = ['ibja', 'approx', 'projected', 'yours'];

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
    example: 'We start with an example. Put in the figures from your own statement.',
    how: 'How did you get it?',
    fromRbi: 'From the RBI at issue',
    fromRbiHint: 'Bank, post office or broker, when the series opened',
    onExchange: 'On the stock exchange',
    onExchangeHint: 'Bought later from another investor on NSE/BSE',
    issueDate: 'Issue date',
    issueDateHint: 'On your SGB statement or broker app',
    issuePrice: 'Issue price',
    issuePriceHint: 'Per gram. You earn 2.5% of it a year',
    grams: 'How many grams?',
    gramsHint: '1 unit is 1 gram',
    errDate: 'Pick the issue date.',
    buyDateHint: 'In your order history',
    errBuyDate: 'Pick a date before maturity.',
    errBuyEarly: 'Pick a date after the issue date.',
    errPrice: 'Enter the price per gram.',
    errGrams: 'Enter the grams you hold.',
    income: 'Your yearly income',
    incomeHint: 'Decides the tax on the interest (new tax regime)',
    buyDate: 'Date you bought',
    buyPrice: 'Price you paid',
    perGram: 'Per gram',
    when: 'When do you want to cash out?',
    maturityTag: ' (maturity)',
    pastTag: ' (past)',
    whenHint: 'The RBI buys bonds back only on these dates: every six months from year 5, or at the end of year 8.',
    assumptions: (slab: number, own: boolean) => `Assumptions: ${slab}% income tax, ${own ? 'your' : 'our'} gold price`,
    growth: 'Suppose the gold price changes by',
    growthValue: (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)}% a year`,
    growthHint: (p: S, dt: S) => `From today's ${p}/g (IBJA, ${dt}). Nobody knows this: try a few values.`,
    growthPast: (ten: number, one: number) => ` Gold ${ten < 0 ? 'fell' : 'rose'} about ${Math.abs(ten).toFixed(0)}% a year over the past 10 years, and ${one < 0 ? 'fell' : 'rose'} ${Math.abs(one).toFixed(0)}% in the past year.`,
    redPrice: 'Redemption price (₹ per gram)',
    src: {
      ibja: 'Average of IBJA closing prices over the 3 business days before, which is how the RBI sets it. ',
      approx: 'Estimated from our gold history; type the RBI’s published price for an exact answer. ',
      projected: 'Projected from today’s price at the growth rate you set in the timeline. ',
      yours: 'Using the price you typed. ',
    } as Record<string, string>,
    blank: 'Leave blank to use ours.',
    result: 'Result',
    getBack: (dt: S) => <>Cash out on {dt} and you'd get back, after all tax</>,
    basis: (p: S, g: number) => <><strong>Not a forecast.</strong> This assumes gold at {p} a gram on that day: {g ? `today's price changing by ${g > 0 ? '+' : '−'}${Math.abs(g)}% a year` : "the same as today's price"}. Nobody knows the real price.</>,
    basisPast: (p: S) => <>Gold at {p} a gram. </>,
    putIn: 'You put in',
    gain: 'You gain',
    lose: 'You lose',
    taxLine: 'Tax on the gain',
    like: 'Like earning',
    aYear: (x: S) => `${x} a year`,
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
    bestTime: 'What you would get on each cash-out date',
    same: 'Same bond, same assumptions, after all tax.',
    subscribers: 'For subscribers, only holding to maturity keeps the gain tax-free under the 2026 rules.',
    cols: ['Cash out on', 'Gold / gram', 'Tax on gain', 'You get back', 'Like a yearly return of'],
    maturityDot: ' · maturity',
    past: 'Already past',
    future: 'Still to come: assumed gold price, not a forecast',
    early: 'Early',
    mature: 'Maturity',
    taxed: (x: S) => `Gain tax ${x}`,
    asTable: 'See all dates as a table, with the gold price used',
    taxFree: 'Tax-free',
    footnote: (g: number) => `* projected at ${g}% a year from today. ~ estimated from our history.`,
  },
  hi: {
    slabs: ['₹4 लाख सालाना तक', '₹4–8 लाख', '₹8–12 लाख', '₹12–16 लाख', '₹16–20 लाख', '₹20–24 लाख', '₹24 लाख से ज़्यादा'],
    slabTax: (x: number) => `(${x}% टैक्स)`,
    errNoExit: 'निकलने की तारीख़ें देखने के लिए सही इश्यू तारीख़ चुनें।',
    formLabel: 'आपका गोल्ड बॉन्ड',
    example: 'शुरुआत एक उदाहरण से है। अपने स्टेटमेंट के आँकड़े डालें।',
    how: 'आपने इसे कैसे लिया?',
    fromRbi: 'इश्यू के समय आरबीआई से',
    fromRbiHint: 'सीरीज़ खुलने पर बैंक, डाकघर या ब्रोकर से',
    onExchange: 'स्टॉक एक्सचेंज पर',
    onExchangeHint: 'बाद में NSE/BSE पर किसी दूसरे निवेशक से ख़रीदा',
    issueDate: 'इश्यू की तारीख़',
    issueDateHint: 'आपके एसजीबी स्टेटमेंट या ब्रोकर ऐप में',
    issuePrice: 'इश्यू कीमत',
    issuePriceHint: 'प्रति ग्राम। इसका 2.5% सालाना ब्याज',
    grams: 'कितने ग्राम?',
    gramsHint: '1 यूनिट यानी 1 ग्राम',
    errDate: 'इश्यू की तारीख़ चुनें।',
    buyDateHint: 'आपकी ऑर्डर हिस्ट्री में',
    errBuyDate: 'मैच्योरिटी से पहले की तारीख़ चुनें।',
    errBuyEarly: 'इश्यू के बाद की तारीख़ चुनें।',
    errPrice: 'प्रति ग्राम कीमत डालें।',
    errGrams: 'कितने ग्राम हैं, डालें।',
    income: 'आपकी सालाना आय',
    incomeHint: 'इसी से ब्याज पर टैक्स तय होता है (नई टैक्स व्यवस्था)',
    buyDate: 'ख़रीदने की तारीख़',
    buyPrice: 'आपने कितना दिया',
    perGram: 'प्रति ग्राम',
    when: 'आप कब निकलना चाहते हैं?',
    maturityTag: ' (मैच्योरिटी)',
    pastTag: ' (बीत चुकी)',
    whenHint: 'आरबीआई सिर्फ़ इन्हीं तारीख़ों पर बॉन्ड वापस लेता है: 5वें साल से हर छह महीने, या 8वें साल के अंत में।',
    assumptions: (slab: number, own: boolean) => `हमने माना है: ${slab}% इनकम टैक्स, सोने का भाव ${own ? 'आपका' : 'हमारा'}`,
    growth: 'मान लें कि सोने का भाव बदले',
    growthValue: (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)}% सालाना`,
    growthHint: (p: S, dt: S) => `आज के ${p}/ग्राम से (IBJA, ${dt})। यह कोई नहीं जानता: कुछ अलग-अलग मान आज़माएँ।`,
    growthPast: (ten: number, one: number) => ` पिछले 10 साल में सोना औसतन लगभग ${Math.abs(ten).toFixed(0)}% सालाना ${ten < 0 ? 'गिरा' : 'बढ़ा'} है, और पिछले एक साल में ${Math.abs(one).toFixed(0)}% ${one < 0 ? 'गिरा' : 'बढ़ा'} है।`,
    redPrice: 'रिडेम्पशन कीमत (₹ प्रति ग्राम)',
    src: {
      ibja: 'पिछले 3 कामकाजी दिनों की IBJA क्लोज़िंग कीमतों का औसत, आरबीआई इसी तरह तय करता है। ',
      approx: 'हमारे सोने के इतिहास से अनुमान; सटीक जवाब के लिए आरबीआई की घोषित कीमत डालें। ',
      projected: 'आज की कीमत और टाइमलाइन में चुनी बढ़त की दर से अनुमान। ',
      yours: 'आपकी डाली गई कीमत इस्तेमाल हो रही है। ',
    } as Record<string, string>,
    blank: 'हमारी कीमत इस्तेमाल करने के लिए ख़ाली छोड़ें।',
    result: 'नतीजा',
    getBack: (dt: S) => <>{dt} को निकलें तो सारे टैक्स के बाद आपको मिलेगा</>,
    basis: (p: S, g: number) => <><strong>यह भविष्यवाणी नहीं है।</strong> हमने माना है कि उस दिन सोना {p} प्रति ग्राम होगा: {g ? `आज का भाव, हर साल ${g > 0 ? '+' : '−'}${Math.abs(g)}% के बदलाव के साथ` : 'आज के भाव जितना ही'}। असली भाव कोई नहीं जानता।</>,
    basisPast: (p: S) => <>सोना {p} प्रति ग्राम। </>,
    putIn: 'आपने लगाया',
    gain: 'फ़ायदा',
    lose: 'नुक़सान',
    taxLine: 'मुनाफ़े पर टैक्स',
    like: 'इतनी कमाई जैसा',
    aYear: (x: S) => `${x} सालाना`,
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
    bestTime: 'निकलने की हर तारीख़ पर कितना मिलेगा',
    same: 'वही बॉन्ड, वही अनुमान, सारे टैक्स के बाद।',
    subscribers: 'इश्यू के समय लेने वालों के लिए, 2026 के नियमों में सिर्फ़ मैच्योरिटी तक रखने पर ही मुनाफ़ा टैक्स-फ़्री रहता है।',
    cols: ['निकलने की तारीख़', 'सोना / ग्राम', 'मुनाफ़े पर टैक्स', 'आपको मिलेगा', 'सालाना रिटर्न जैसा'],
    maturityDot: ' · मैच्योरिटी',
    past: 'बीत चुकी',
    future: 'आने वाली: माना हुआ भाव, भविष्यवाणी नहीं',
    early: 'जल्दी निकासी',
    mature: 'मैच्योरिटी',
    taxed: (x: S) => `मुनाफ़े पर ${x} टैक्स`,
    asTable: 'सारी तारीख़ें तालिका में देखें, सोने के भाव के साथ',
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

export default function SgbCalculator({ today, goldToday, daily, weekly, past, lang = 'en', children }: Props) {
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

  const rows = exits.flatMap((x) => {
    try {
      const p = priceFor(x);
      return [{ x, r: evaluate(holding, x, p.price, s.slab / 100), src: p.source as string }];
    } catch {
      return [];
    }
  });
  // While a field is half typed there is nothing to show; keep the last timeline's shape, with dashes for figures.
  const lastRows = useRef(rows);
  if (rows.length) lastRows.current = rows;
  const timeline = rows.length ? rows : lastRows.current;
  const live = rows.length > 0;
  const firstFuture = timeline.findIndex(({ x }) => x > today);
  const end = validDate ? maturity(holding) : '';

  const exitPrice = exit ? priceFor(exit) : null;
  const pick = (x: string) => { set('exit', x); set('priceOverride', ''); };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* the address bar holds the same link */ }
  };

  const taxCell = (r: Result) => (r.gainTax ? rs(r.gainTax) : r.tax.exempt ? t.taxFree : '₹0');
  const yearly = (r: Result) => (isFinite(r.xirr) ? pctf(r.xirr) : '–');
  const price = exitPrice ? rs(exitPrice.price) : '–';

  // Every tax note this bond could show, so the space fits the longest and nothing below moves.
  const rule = (kind: GainTax['kind'], longTerm: boolean, text: string): GainTax => ({ rate: 0, exempt: false, contested: false, kind, longTerm, rule: text });
  const note = (r: GainTax) => <Notice title={t.taxOnGain.trim()}>{t.rule(r)}</Notice>;
  const spare = s.mode === 'issue'
    ? <Notice tone="warn">{t.headsUp}</Notice>
    : note(rule('exchange', false, 'Taxable (short-term, at your slab rate): bonds bought on the exchange lost the exemption, even at maturity.'));
  const taxNote = !result ? <p className="error" role="alert">{error}</p>
    : result.tax.contested ? <Notice tone="warn">{t.headsUp}</Notice> : note(result.tax);

  const basis = exitPrice?.source === 'projected' ? t.basis(price, s.growth)
    : exitPrice ? <>{t.basisPast(price)}{t.src[exitPrice.source]}</> : null;

  return (
    <>
      <Certificate label={t.formLabel}>
        <div className="tl-split">
          <form className="tl-ask" onSubmit={(e) => e.preventDefault()}>
            <p className="small muted" style={{ margin: 0 }}>{t.example}</p>
            <div>
              <Segmented label={t.how} options={[{ value: 'issue', label: t.fromRbi }, { value: 'exchange', label: t.onExchange }]} value={s.mode} onChange={(v) => set('mode', v as State['mode'])} />
              <div className="small muted" style={{ marginTop: 8 }}>
                <Steady show={s.mode === 'issue' ? 0 : 1} options={[t.fromRbiHint, t.onExchangeHint]} />
              </div>
            </div>
            <Field label={t.issueDate} hint={validDate ? `${d(s.issueDate)}. ${t.issueDateHint}` : t.issueDateHint} error={validDate ? undefined : t.errDate}>
              <input type="date" value={s.issueDate} onChange={(e) => set('issueDate', e.target.value)} />
            </Field>
            <div className="tl-pair">
              <Field label={t.issuePrice} prefix="₹" hint={t.issuePriceHint} error={s.issuePrice > 0 ? undefined : t.errPrice}>
                <input type="number" inputMode="decimal" min={1} step="any" value={s.issuePrice || ''} onChange={(e) => set('issuePrice', Number(e.target.value))} />
              </Field>
              <Field label={t.grams} suffix={lang === 'hi' ? 'ग्राम' : 'g'} hint={t.gramsHint} error={s.grams > 0 ? undefined : t.errGrams}>
                <input type="number" inputMode="decimal" min={1} step="any" value={s.grams || ''} onChange={(e) => set('grams', Number(e.target.value))} />
              </Field>
              {s.mode === 'exchange' && (
                <div className="gb-bought">
                  <Field label={t.buyDate} hint={/^\d{4}-\d{2}-\d{2}$/.test(s.buyDate) ? `${d(s.buyDate)}. ${t.buyDateHint}` : t.buyDateHint} error={!validDate || (s.buyDate >= s.issueDate && s.buyDate < end) ? undefined : s.buyDate && s.buyDate < s.issueDate ? t.errBuyEarly : t.errBuyDate}>
                    <input type="date" value={s.buyDate} onChange={(e) => set('buyDate', e.target.value)} />
                  </Field>
                  <Field label={t.buyPrice} prefix="₹" hint={t.perGram} error={s.buyPrice > 0 ? undefined : t.errPrice}>
                    <input type="number" inputMode="decimal" min={1} step="any" value={s.buyPrice || ''} onChange={(e) => set('buyPrice', Number(e.target.value))} />
                  </Field>
                </div>
              )}
            </div>
            <Field label={t.when} hint={t.whenHint}>
              <select value={exit} onChange={(e) => pick(e.target.value)} disabled={!exits.length}>
                {exits.map((x) => (
                  <option key={x} value={x}>{d(x)}{x === end ? t.maturityTag : ''}{x < today ? t.pastTag : ''}</option>
                ))}
              </select>
            </Field>
            <details className="more">
              <summary>{t.assumptions(s.slab, Boolean(s.priceOverride))}</summary>
              <Field label={t.income} hint={t.incomeHint}>
                <select value={s.slab} onChange={(e) => set('slab', Number(e.target.value))}>
                  {SLAB_RATES.map((x, k) => <option key={x} value={x}>{t.slabs[k]} {t.slabTax(x)}</option>)}
                </select>
              </Field>
              <Field label={t.redPrice} hint={<Steady show={exitPrice ? SOURCES.indexOf(exitPrice.source) : 0} options={SOURCES.map((k) => <>{t.src[k]}{t.blank}</>)} />}>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  placeholder={exitPrice ? String(Math.round(exitPrice.price)) : ''}
                  value={s.priceOverride}
                  onChange={(e) => set('priceOverride', e.target.value)}
                />
              </Field>
            </details>
          </form>

          <section className="tl-answer" aria-label={t.result}>
            <p className="visually-hidden" aria-live="polite">
              {result && t.sentence(rs(result.invested), d(exit), result.netProfit >= 0, rs(Math.abs(result.netProfit)), yearly(result))}
            </p>
            <BigNumber center label={t.getBack(exit ? d(exit) : '–')} value={<Fit>{result ? rs(result.netReceived) : '–'}</Fit>} />
            <div className="gb-basis small">
              <Steady show={1} options={[t.basis('₹00,000', 10), basis]} />
            </div>
            <div className="tl-lines">
              <p className="ledger-line"><span>{t.putIn}</span><span>{result ? rs(result.invested) : '–'}</span></p>
              <p className="ledger-line">
                <span>{result && result.netProfit < 0 ? t.lose : t.gain}</span>
                <span className={!result ? undefined : result.netProfit < 0 ? 'neg' : 'pos'}>{result ? rs(Math.abs(result.netProfit)) : '–'}</span>
              </p>
              <p className="ledger-line"><span>{t.taxLine}</span><span>{result ? taxCell(result) : '–'}</span></p>
              <p className="ledger-line"><span>{t.like}</span><span>{result ? t.aYear(yearly(result)) : '–'}</span></p>
            </div>
            <Steady show={1} options={[spare, taxNote]} />
          </section>

          <div className="tl-more">
            <details className="more">
              <summary>{t.howGot}</summary>
              <table className="breakdown gb-breakdown">
                <tbody>
                  <tr><th scope="row">{t.invested}</th><td>{result ? rs(result.invested) : '–'}</td></tr>
                  <tr><th scope="row">{t.interest}</th><td>{result ? rs(result.interestGross) : '–'}</td></tr>
                  <tr className="minus"><th scope="row">{t.interestTax(s.slab)}</th><td>{result ? rs(-result.interestTax) : '–'}</td></tr>
                  <tr><th scope="row">{t.redemption(s.grams, price)}</th><td>{result ? rs(result.redemptionValue) : '–'}</td></tr>
                  <tr className="minus"><th scope="row">{t.gainTax(result ? rs(result.capitalGain) : '–')}</th><td>{result ? rs(-result.gainTax) : '–'}</td></tr>
                  <tr className="total"><th scope="row">{t.total}</th><td>{result ? rs(result.netReceived) : '–'}</td></tr>
                </tbody>
              </table>
              <p className="muted small" style={{ marginTop: 12 }}>
                {t.tds}
                {exit && exit < RULE_CHANGE && t.oldRule}
              </p>
            </details>
            <button type="button" className="link-button" onClick={share}><span aria-live="polite">{copied ? t.copied : t.copy}</span></button>
          </div>
        </div>
      </Certificate>

      {children}

      <section className="section" id="dates" aria-labelledby="dates-h">
        <div className="section-head"><h2 id="dates-h">{t.bestTime}</h2></div>
        <div className="gb-suppose">
          <p>{t.same} {s.mode === 'issue' && t.subscribers}</p>
          <div>
            <label htmlFor="gb-growth">
              <span className="label">{t.growth}</span>
              <output htmlFor="gb-growth">{t.growthValue(s.growth)}</output>
            </label>
            <input id="gb-growth" type="range" min={-10} max={15} step={1} value={s.growth} aria-valuetext={t.growthValue(s.growth)} aria-describedby="gb-growth-note" onChange={(e) => set('growth', Number(e.target.value))} />
            <p id="gb-growth-note" className="small muted">{t.growthHint(rs(goldToday), d(today))}{past && t.growthPast(past[0] * 100, past[1] * 100)}</p>
          </div>
        </div>

        <ol className="gb-dates" role="list">
          {timeline.map(({ x, r }, i) => {
            const future = x > today;
            const group = i === firstFuture ? t.future : i === 0 ? t.past : '';
            return (
              <li key={i} className={`${future ? 'ahead' : 'gone'}${i === firstFuture ? ' turn' : ''}${group ? ' lead' : ''}`}>
                {group && <span className="gb-group">{group}</span>}
                <button type="button" aria-pressed={live && x === exit} disabled={!live} onClick={() => pick(x)}>
                  <span className="gb-when">{live ? d(x) : '–'}</span>
                  <span className="gb-kind">{live && x === end ? t.mature : t.early}</span>
                  <span className="gb-amount"><Fit>{live ? rs(r.netReceived) : '–'}</Fit></span>
                  <span className="gb-tax">{!live ? '–' : r.gainTax ? t.taxed(rs(r.gainTax)) : r.tax.exempt ? t.taxFree : t.taxed('₹0')}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <details className="more">
          <summary>{t.asTable}</summary>
          <Table
            caption={t.asTable}
            hideCaption
            columns={t.cols}
            rows={rows.map(({ x, r, src }) => [
              <>{d(x)}{x === end && <span className="muted">{t.maturityDot}</span>}</>,
              `${rs(r.redemptionPrice)}${src === 'projected' ? '*' : src === 'approx' ? '~' : ''}`,
              taxCell(r),
              rs(r.netReceived),
              yearly(r),
            ])}
          />
          <p className="muted small" style={{ marginTop: 8 }}>{t.footnote(s.growth)}</p>
        </details>
      </section>
    </>
  );
}
