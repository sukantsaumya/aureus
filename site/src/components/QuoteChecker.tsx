import { useEffect, useRef, useState, type ReactNode } from 'react';
import { checkQuote, isPlainPricey, type Issuer, type QuoteInput, type QuoteResult, type Verdict } from '../lib/quoteCheck';
import type { CurvePoint } from '../lib/data';
import { date, rupees } from '../lib/format';
import { href, type Lang } from '../lib/i18n';
import { BigNumber, Button, Certificate, Explain, Field, MoneyInput, Notice, Segmented } from './ui';

interface Props {
  points: CurvePoint[];
  curveDate: string;
  lang?: Lang;
}

/* ---------- answers ---------- */

type Freq = QuoteInput['freq'];
type Question = 'issuer' | 'rate' | 'ends' | 'pays' | 'amount' | 'price';
type Step = Question | 'verdict';

/** What has been typed so far. Text stays text until it is checked, so a half-typed number is never lost. */
interface Answers {
  issuer: Issuer | null;
  rate: string;
  ends: string;
  pays: Freq | null; // asked for company bonds only
  amount: number;
  kind: 'price' | 'yield';
  price: string;
  yield: string;
  allIn: boolean;
  settle: string; // empty: the next day
}
const BLANK: Answers = { issuer: null, rate: '', ends: '', pays: null, amount: 0, kind: 'price', price: '', yield: '', allIn: false, settle: '' };
const EXAMPLE: Answers = { ...BLANK, issuer: 'central', rate: '7.10', ends: '2034-04-08', amount: 100000, price: '99.20' };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const num = (s: string) => {
  const x = s.replace(/[\s,%₹]/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : NaN;
};

const questionsFor = (a: Answers): Question[] => ['issuer', 'rate', 'ends', ...(a.issuer === 'corporate' ? (['pays'] as const) : []), 'amount', 'price'];
const toInput = (a: Answers, nextDay: string): QuoteInput => ({
  issuer: a.issuer ?? 'central',
  coupon: num(a.rate),
  maturity: a.ends,
  freq: a.pays ?? 2,
  kind: a.kind,
  quote: num(a[a.kind]),
  allIn: a.kind === 'price' && a.allIn,
  face: a.amount,
  settle: a.settle || nextDay,
});

/** The address bar carries the answers, so a check can be bookmarked, shared or filled in by a link from another page. */
const PAYS: Freq[] = [12, 4, 2, 1];
function readLink(q: URLSearchParams): Answers {
  const day = (v: string | null) => (v && ISO.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
  const amount = Math.round(Number(q.get('amount')));
  const who = q.get('issuer');
  const pays = Number(q.get('pays')) as Freq;
  return {
    issuer: who === 'central' || who === 'state' ? who : who === 'company' ? 'corporate' : null,
    rate: q.get('rate') ?? '',
    ends: day(q.get('ends')),
    pays: PAYS.includes(pays) ? pays : null,
    amount: amount > 0 && amount < 1e12 ? amount : 0,
    kind: q.has('yield') && !q.has('price') ? 'yield' : 'price',
    price: q.get('price') ?? '',
    yield: q.get('yield') ?? '',
    allIn: q.get('accrued') === '1',
    settle: day(q.get('settle')),
  };
}
function writeLink(a: Answers, example: boolean): string {
  const q = new URLSearchParams();
  if (a.issuer) q.set('issuer', a.issuer === 'corporate' ? 'company' : a.issuer);
  const plain = (s: string) => s.replace(/[\s,%₹]/g, '');
  if (a.rate) q.set('rate', plain(a.rate));
  if (a.ends) q.set('ends', a.ends);
  if (a.issuer === 'corporate' && a.pays) q.set('pays', String(a.pays));
  if (a.amount) q.set('amount', String(a.amount));
  if (a[a.kind]) q.set(a.kind, plain(a[a.kind]));
  if (a.kind === 'price' && a.allIn) q.set('accrued', '1');
  if (a.settle) q.set('settle', a.settle);
  if (example) q.set('example', '1');
  return `${window.location.pathname}${q.size ? `?${q}` : ''}`;
}

/* ---------- words ---------- */

/** A gap in basis points, shown as a percent for beginners. */
const gap = (bp: number) => `${Math.abs(bp / 100).toFixed(2)}%`;
const rs = (x: number) => rupees(Math.abs(x));

const T = {
  en: {
    band: 'Price check',
    count: (i: number, n: number) => `Question ${i} of ${n}`,
    questions: {
      issuer: 'Who would you be lending to?',
      rate: 'What interest rate is in the bond’s name?',
      ends: 'When does the bond end?',
      pays: 'How often does it pay interest?',
      amount: 'How much do you want to buy?',
      price: 'What does the app show?',
    },
    issuers: {
      central: ['Government of India', 'The name has “GS” or “GOI”, like 7.10% GS 2034'],
      state: ['A state government', 'The name has “SDL” or “SGS”, like 7.45% MH SDL 2036'],
      corporate: ['A company', 'An NCD or corporate bond'],
    },
    unsure: 'Not sure? See every kind of bond',
    rateLabel: 'Interest rate (coupon)',
    rateHint: 'In “7.10% GS 2034” it is 7.10.',
    endsLabel: 'Maturity date',
    endsHint: 'It’s in the app’s bond details. The name usually has only the year.',
    freqs: { 12: 'Every month', 4: 'Every three months', 2: 'Every six months', 1: 'Once a year' },
    amountLabel: 'Face value to buy',
    amountHint: 'The amount the bond pays back at the end. The price can be a little more or less.',
    kindLabel: 'The app shows',
    kinds: { price: 'A price', yield: 'A yield' },
    priceLabel: 'Price per ₹100 of face value',
    priceHint: 'Usually around 100, like 99.20 or 101.50.',
    yieldLabel: 'Yield a year',
    yieldHint: 'Called “yield”, “YTM” or “returns” in apps. It isn’t the rate in the name.',
    more: 'More options',
    allIn: 'This price already includes the interest built up since the last payment',
    settle: 'Settlement date',
    settleHint: 'The day the bond becomes yours. Usually the next working day.',
    next: 'Continue',
    finish: 'See the verdict',
    back: 'Back',
    example: 'No quote yet? Try an example',
    errors: {
      issuer: 'Choose who the bond is from.',
      rate: 'Enter the rate as a number, like 7.10.',
      ends: 'Enter the full date the bond ends.',
      endsPast: 'Enter a date after the settlement date. A bond that has already ended can’t be checked.',
      pays: 'Choose how often interest is paid.',
      amount: 'Enter the amount in rupees, like 1,00,000.',
      price: 'Enter the price per ₹100, like 99.20.',
      yield: 'Enter the yield as a number, like 7.05.',
      impossible: 'Check the price, rate and end date: together they give a return no bond would have. The price should be per ₹100.',
      settle: 'Choose a day before the bond ends.',
    },
    answers: 'Your answers',
    names: { issuer: 'Lending to', rate: 'Interest rate', ends: 'Ends on', pays: 'Pays interest', amount: 'Buying', price: 'Price shown', yield: 'Yield shown' },
    per100: (p: string) => `₹${p} per ₹100`,
    aYear: (p: string) => `${p}% a year`,
    withInterest: 'built-up interest included',
    settles: (d: string) => `settles ${d}`,
    change: 'Change',
    again: 'Check another bond',
    exampleNote: 'This is an example, not a real offer. Change any answer below to match what your app shows.',
    exampleTitle: 'Example:',
    foot: (d: string) => `Closing rates, ${d}`,
    verdicts: { 'too-expensive': 'Too expensive', pricey: 'A little pricey', fair: 'A fair price', good: 'A good price', 'too-good': 'Looks too good. Check it again' },
    pricey: 'Pricey',
    meter: ['Costs more', 'Costs less'],
    hidden: 'Hidden cost, about',
    hiddenNote: (face: string) => `This is how much more than the market price you’d pay for ${face} of this bond.`,
    below: 'Below the market price by about',
    belowNote: (face: string) => `For ${face} of this bond.`,
    diff: 'Difference from the market price',
    diffMore: 'more',
    diffLess: 'less',
    text: {
      'too-expensive': (g: string) => `It earns ${g} a year less than the same kind of bond in the market. Look for a better price, or buy at an RBI auction.`,
      pricey: (g: string) => `You’d earn ${g} a year less than the market rate. Apps usually add a markup to the price. Compare a couple of apps before buying.`,
      fair: (_: string, d: string) => `This is close to what the market paid for similar bonds on ${d}. There’s no sign of a big hidden markup.`,
      good: (g: string, d: string) => `It earns ${g} a year more than similar bonds did at the close on ${d}. Prices move during the day, so this may already have changed.`,
      'too-good': (g: string) => `It would earn ${g} a year more than similar government bonds, which is rare. Check that the interest rate, end date and price are typed correctly.`,
    } as Record<Verdict, (g: string, d: string) => string>,
    youPay: 'You’d pay today',
    youEarn: (d: string) => `You’d earn, if you hold until ${d}`,
    corpTitle: 'We can’t judge company bonds',
    corpLabel: 'Compared with government bonds, it pays',
    corpMore: 'more a year',
    corpLess: 'less a year',
    corp: 'Company bonds usually pay more because the company might not repay you. A higher rate means more risk, not a better deal. If you’re new, stick to AAA-rated bonds, and compare the same bond (same ISIN code) on two apps.',
    numbers: 'See the numbers',
    thisEarns: 'This bond earns',
    ytm: 'yield to maturity',
    ytmMeaning: 'What you’d earn a year if you buy at this price and keep the bond until it ends.',
    similarState: 'Similar state bonds earn',
    similarGov: 'Similar government bonds earn',
    difference: 'Difference',
    accrued: 'Price + interest built up since the last payment',
    payFor: (face: string) => `You’d pay for ${face} face value`,
    exact: (sec: ReactNode, d: string) => <>Compared with CCIL’s closing yield for {sec} on {d}.</>,
    between: (d: string, a: ReactNode, b: ReactNode) => <>Compared with CCIL closing yields on {d}, between {a} and {b}.</>,
    nearest: (d: string, a: ReactNode) => <>Compared with CCIL closing yields on {d}. The nearest bond is {a}.</>,
    stateNote: (a: string, b: string) => `State bonds pay ${a} to ${b} more than central ones today, depending on the state.`,
    perBp: (x: string) => `Each 0.01% of yield is worth about ${x} on this amount.`,
    limits: 'What this check can’t tell you',
    limitItems: (d: string): [string, string][] => [
      ['It isn’t live.', `We compare with closing rates from ${d}. Prices move during the day, so a gap of a few hundredths of a percent means nothing.`],
      ['It reads between bonds.', 'CCIL lists only a handful of government bonds. Between them we draw a straight line, and the numbers say which bonds we used.'],
      ['States differ.', 'For a state bond we use the range of today’s state yields, not that state’s own rate.'],
      ['It can’t judge a company.', 'We show how much more a company bond pays than the government. We can’t say if that’s enough for the risk.'],
    ],
    notAdvice: 'A learning tool, not investment advice.',
    noScript: <><strong>This check needs JavaScript.</strong> Without it, compare the yield your app shows with today’s rates on the Rates page.</>,
  },
  hi: {
    band: 'दाम की जाँच',
    count: (i: number, n: number) => `सवाल ${i} / ${n}`,
    questions: {
      issuer: 'आप किसे उधार दे रहे हैं?',
      rate: 'बॉन्ड के नाम में कितना ब्याज लिखा है?',
      ends: 'बॉन्ड कब ख़त्म होगा?',
      pays: 'ब्याज कितने समय पर मिलता है?',
      amount: 'आप कितने का बॉन्ड ख़रीदना चाहते हैं?',
      price: 'ऐप क्या दिखा रहा है?',
    },
    issuers: {
      central: ['भारत सरकार', 'नाम में “GS” या “GOI” होता है, जैसे 7.10% GS 2034'],
      state: ['कोई राज्य सरकार', 'नाम में “SDL” या “SGS” होता है, जैसे 7.45% MH SDL 2036'],
      corporate: ['कोई कंपनी', 'एनसीडी या कॉरपोरेट बॉन्ड'],
    },
    unsure: 'पक्का नहीं पता? बॉन्ड के सभी प्रकार देखें',
    rateLabel: 'ब्याज दर (कूपन)',
    rateHint: '“7.10% GS 2034” में यह 7.10 है।',
    endsLabel: 'मैच्योरिटी की तारीख़',
    endsHint: 'यह ऐप में बॉन्ड की जानकारी में मिलेगी। नाम में अक्सर सिर्फ़ साल होता है।',
    freqs: { 12: 'हर महीने', 4: 'हर तीन महीने में', 2: 'हर छह महीने में', 1: 'साल में एक बार' },
    amountLabel: 'कितनी फेस वैल्यू',
    amountHint: 'फेस वैल्यू वह रक़म है जो आख़िर में वापस मिलती है। कीमत इससे थोड़ी कम या ज़्यादा हो सकती है।',
    kindLabel: 'ऐप में दिख रहा है',
    kinds: { price: 'कीमत', yield: 'यील्ड' },
    priceLabel: '₹100 फेस वैल्यू की कीमत',
    priceHint: 'आमतौर पर 100 के आसपास, जैसे 99.20 या 101.50।',
    yieldLabel: 'सालाना यील्ड',
    yieldHint: 'ऐप में इसे “yield”, “YTM” या “returns” कहते हैं। यह नाम में लिखी दर नहीं है।',
    more: 'और विकल्प',
    allIn: 'इस कीमत में पिछले भुगतान के बाद जुड़ा ब्याज पहले से शामिल है',
    settle: 'सेटलमेंट की तारीख़',
    settleHint: 'जिस दिन बॉन्ड आपके नाम होता है। आमतौर पर अगला कामकाजी दिन।',
    next: 'आगे बढ़ें',
    finish: 'नतीजा देखें',
    back: 'पीछे',
    example: 'अभी कोई कीमत नहीं मिली? एक उदाहरण देखें',
    errors: {
      issuer: 'चुनें कि बॉन्ड किसका है।',
      rate: 'दर अंकों में लिखें, जैसे 7.10।',
      ends: 'बॉन्ड ख़त्म होने की पूरी तारीख़ डालें।',
      endsPast: 'सेटलमेंट के बाद की तारीख़ डालें। जो बॉन्ड ख़त्म हो चुका है, उसकी जाँच नहीं हो सकती।',
      pays: 'चुनें कि ब्याज कितने समय पर मिलता है।',
      amount: 'रक़म रुपये में लिखें, जैसे 1,00,000।',
      price: '₹100 पर कीमत लिखें, जैसे 99.20।',
      yield: 'यील्ड अंकों में लिखें, जैसे 7.05।',
      impossible: 'कीमत, ब्याज दर और आख़िरी तारीख़ दोबारा देखें: इन तीनों से जो कमाई निकलती है, वह किसी बॉन्ड में नहीं होती। कीमत ₹100 के हिसाब से होनी चाहिए।',
      settle: 'बॉन्ड ख़त्म होने से पहले का दिन चुनें।',
    },
    answers: 'आपके जवाब',
    names: { issuer: 'किसे उधार', rate: 'ब्याज दर', ends: 'कब ख़त्म', pays: 'ब्याज कब', amount: 'कितने का', price: 'ऐप की कीमत', yield: 'ऐप की यील्ड' },
    per100: (p: string) => `₹100 पर ₹${p}`,
    aYear: (p: string) => `सालाना ${p}%`,
    withInterest: 'जुड़ा हुआ ब्याज शामिल',
    settles: (d: string) => `सेटलमेंट ${d}`,
    change: 'बदलें',
    again: 'दूसरा बॉन्ड जाँचें',
    exampleNote: 'यह असली ऑफ़र नहीं है। अपने ऐप के हिसाब से नीचे कोई भी जवाब बदलें।',
    exampleTitle: 'उदाहरण:',
    foot: (d: string) => `क्लोज़िंग दरें, ${d}`,
    verdicts: { 'too-expensive': 'बहुत महँगा', pricey: 'थोड़ा महँगा', fair: 'सही कीमत', good: 'अच्छी कीमत', 'too-good': 'ज़रूरत से ज़्यादा अच्छा, दोबारा जाँचें' },
    pricey: 'महँगा',
    meter: ['महँगा', 'सस्ता'],
    hidden: 'छिपा हुआ ख़र्च, लगभग',
    hiddenNote: (face: string) => `इस बॉन्ड के ${face} पर आप बाज़ार की कीमत से इतना ज़्यादा देंगे।`,
    below: 'बाज़ार की कीमत से इतना कम, लगभग',
    belowNote: (face: string) => `इस बॉन्ड के ${face} पर।`,
    diff: 'बाज़ार की कीमत से अंतर',
    diffMore: 'ज़्यादा',
    diffLess: 'कम',
    text: {
      'too-expensive': (g: string) => `यह बाज़ार में इसी तरह के बॉन्ड से सालाना ${g} कम कमाता है। बेहतर कीमत ढूँढें, या आरबीआई की नीलामी में ख़रीदें।`,
      pricey: (g: string) => `आप बाज़ार की दर से सालाना ${g} कम कमाएँगे। ऐप आमतौर पर कीमत में थोड़ा मार्कअप जोड़ते हैं। ख़रीदने से पहले दो-तीन ऐप में कीमत देख लें।`,
      fair: (_: string, d: string) => `${d} को बाज़ार ने मिलते-जुलते बॉन्ड की लगभग यही कीमत दी थी। किसी बड़े छिपे मार्कअप का संकेत नहीं है।`,
      good: (g: string, d: string) => `${d} की क्लोज़िंग पर मिलते-जुलते बॉन्ड जितना दे रहे थे, यह उससे सालाना ${g} ज़्यादा कमाता है। दिन में कीमतें बदलती रहती हैं, इसलिए अब यह अंतर बदल चुका हो सकता है।`,
      'too-good': (g: string) => `यह मिलते-जुलते सरकारी बॉन्ड से सालाना ${g} ज़्यादा कमाएगा, जो बहुत कम होता है। देख लें कि ब्याज दर, आख़िरी तारीख़ और कीमत सही लिखी है।`,
    } as Record<Verdict, (g: string, d: string) => string>,
    youPay: 'आज आप देंगे',
    youEarn: (d: string) => `${d} तक रखने पर कमाई`,
    corpTitle: 'हम कंपनी के बॉन्ड को नहीं परख सकते',
    corpLabel: 'सरकारी बॉन्ड के मुक़ाबले यह देता है',
    corpMore: 'ज़्यादा, सालाना',
    corpLess: 'कम, सालाना',
    corp: 'कंपनी के बॉन्ड आमतौर पर ज़्यादा देते हैं क्योंकि हो सकता है कंपनी आपका पैसा न लौटा पाए। ज़्यादा दर का मतलब ज़्यादा जोखिम है, बेहतर सौदा नहीं। नए हैं तो AAA रेटिंग वाले बॉन्ड तक रहें, और एक ही बॉन्ड (एक ही ISIN कोड) की कीमत दो ऐप पर देखें।',
    numbers: 'पूरा हिसाब देखें',
    thisEarns: 'यह बॉन्ड कमाता है',
    ytm: 'यील्ड टू मैच्योरिटी',
    ytmMeaning: 'इस कीमत पर ख़रीदकर बॉन्ड को आख़िर तक रखने पर हर साल की कमाई।',
    similarState: 'मिलते-जुलते राज्य बॉन्ड कमाते हैं',
    similarGov: 'मिलते-जुलते सरकारी बॉन्ड कमाते हैं',
    difference: 'अंतर',
    accrued: 'कीमत + पिछले भुगतान के बाद जुड़ा ब्याज',
    payFor: (face: string) => `${face} फेस वैल्यू के लिए आप देंगे`,
    exact: (sec: ReactNode, d: string) => <>{d} को {sec} की CCIL क्लोज़िंग यील्ड से तुलना की गई।</>,
    between: (d: string, a: ReactNode, b: ReactNode) => <>{d} की CCIL क्लोज़िंग यील्ड से तुलना की गई, {a} और {b} के बीच।</>,
    nearest: (d: string, a: ReactNode) => <>{d} की CCIL क्लोज़िंग यील्ड से तुलना की गई। सबसे नज़दीकी बॉन्ड {a} है।</>,
    stateNote: (a: string, b: string) => `आज राज्यों के बॉन्ड केंद्र के बॉन्ड से ${a} से ${b} तक ज़्यादा देते हैं, जो राज्य पर निर्भर है।`,
    perBp: (x: string) => `इस रक़म पर यील्ड का हर 0.01% लगभग ${x} के बराबर है।`,
    limits: 'यह जाँच क्या नहीं बता सकती',
    limitItems: (d: string): [string, string][] => [
      ['ये लाइव दरें नहीं हैं।', `हम ${d} की क्लोज़िंग दरों से तुलना करते हैं। दिन में कीमतें बदलती हैं, इसलिए प्रतिशत के कुछ सौवें हिस्से के अंतर का कोई मतलब नहीं।`],
      ['बीच की दर एक अंदाज़ा है।', 'CCIL कुछ ही सरकारी बॉन्ड की सूची देता है। उनके बीच हम सीधी रेखा खींचते हैं, और हिसाब में बताते हैं कि कौन से बॉन्ड इस्तेमाल हुए।'],
      ['हर राज्य अलग है।', 'राज्य के बॉन्ड के लिए हम आज की सभी राज्य यील्ड की रेंज लेते हैं, उसी राज्य की अपनी दर नहीं।'],
      ['कंपनी को नहीं परख सकती।', 'हम दिखाते हैं कि कंपनी का बॉन्ड सरकार से कितना ज़्यादा देता है। वह जोखिम के हिसाब से काफ़ी है या नहीं, यह नहीं बता सकते।'],
    ],
    notAdvice: 'यह सीखने का साधन है, निवेश की सलाह नहीं।',
    noScript: <><strong>इस जाँच के लिए JavaScript चाहिए।</strong> उसके बिना, ऐप की यील्ड को “दरें” पेज की आज की दरों से मिलाकर देखें।</>,
  },
};

/* ---------- the checker ---------- */

type Problem = keyof (typeof T)['en']['errors'];

export default function QuoteChecker({ points, curveDate, lang = 'en' }: Props) {
  const t = T[lang];
  const d = (iso: string) => date(iso, lang);
  const [a, setA] = useState<Answers>(BLANK);
  const [example, setExample] = useState(false);
  const [asked, setAsked] = useState<Step>('issuer');
  const [showError, setShowError] = useState(false);
  const [nextDay, setNextDay] = useState(addDays(curveDate, 1));
  const [moved, setMoved] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);

  /** What is wrong with one answer, or null. */
  const problemIn = (x: Answers, q: Question, tomorrow = nextDay): Problem | null => {
    const settle = x.settle || tomorrow;
    switch (q) {
      case 'issuer': return x.issuer ? null : 'issuer';
      case 'rate': return num(x.rate) >= 0 ? null : 'rate';
      case 'ends': return !ISO.test(x.ends) ? 'ends' : !x.settle && x.ends <= settle ? 'endsPast' : null;
      case 'pays': return x.pays ? null : 'pays';
      case 'amount': return x.amount > 0 ? null : 'amount';
      case 'price': {
        if (!(num(x[x.kind]) > 0)) return x.kind;
        const r = checkQuote(toInput(x, tomorrow), points);
        return 'problem' in r ? (r.problem === 'impossible' ? 'impossible' : r.problem === 'matured' ? 'settle' : null) : null;
      }
    }
  };
  const firstOpen = (x: Answers, tomorrow = nextDay): Step => questionsFor(x).find((q) => problemIn(x, q, tomorrow)) ?? 'verdict';

  // Never show a verdict with a gap in the answers, or a question that no longer applies.
  const questions = questionsFor(a);
  const step: Step = asked === 'verdict' ? firstOpen(a) : questions.includes(asked) ? asked : 'amount';
  const problem = step === 'verdict' ? null : problemIn(a, step);
  const typed = step === 'price' ? a[a.kind] !== '' : step === 'rate' ? a.rate !== '' : step === 'ends' ? a.ends !== '' : false;
  const error = problem && (showError || (asked === 'verdict' && typed)) ? problem : null;

  // Fill in from the link, then keep the browser's own Back button working as "previous question".
  useEffect(() => {
    const tomorrow = addDays(new Date().toISOString().slice(0, 10), 1);
    const q = new URLSearchParams(window.location.search);
    const filled = readLink(q);
    const saved = window.history.state?.priceStep as Step | undefined;
    const start = saved ?? firstOpen(filled, tomorrow);
    setNextDay(tomorrow);
    setA(filled);
    setExample(q.get('example') === '1');
    setAsked(start);
    window.history.replaceState({ ...window.history.state, priceStep: start }, '');
    const onPop = (e: PopStateEvent) => {
      if (!e.state?.priceStep) return;
      setAsked(e.state.priceStep);
      setShowError(false);
      setMoved((n) => n + 1);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // After moving to another question: update the link, and put the reader at its heading.
  useEffect(() => {
    if (!moved) return;
    window.history.replaceState(window.history.state, '', writeLink(a, example));
    heading.current?.focus({ preventScroll: true });
    const box = top.current?.getBoundingClientRect();
    if (box && (box.top < 0 || box.top > window.innerHeight / 2)) top.current!.scrollIntoView({ block: 'start' });
  }, [moved]);

  const go = (to: Step) => {
    window.history.pushState({ ...window.history.state, priceStep: to }, '');
    setAsked(to);
    setShowError(false);
    setMoved((n) => n + 1);
  };
  const set = (change: Partial<Answers>) => {
    setA((x) => ({ ...x, ...change }));
    setExample(false);
    setShowError(false);
  };
  const submit = () => {
    if (step === 'verdict') return;
    if (problem) {
      setShowError(true);
      requestAnimationFrame(() => top.current?.querySelector<HTMLElement>('[aria-invalid="true"], input')?.focus());
      return;
    }
    go(firstOpen(a)); // skips anything already answered, so changing one answer leads straight back to the verdict
  };
  const tryExample = () => {
    setA(EXAMPLE);
    setExample(true);
    go('verdict');
  };
  const restart = () => {
    setA(BLANK);
    setExample(false);
    go('issuer');
  };
  /** Leaving a filled-in box with something wrong in it says so at once. */
  const onBlur = () => { if (typed && problem) setShowError(true); };

  const say = (q: Question): string => {
    switch (q) {
      case 'issuer': return t.issuers[a.issuer!][0];
      case 'rate': return `${a.rate.replace(/[\s%]/g, '')}%`;
      case 'ends': return d(a.ends);
      case 'pays': return t.freqs[a.pays!];
      case 'amount': return rupees(a.amount);
      case 'price': return a.kind === 'price' ? t.per100(a.price.replace(/[\s₹]/g, '')) : t.aYear(a.yield.replace(/[\s%]/g, ''));
    }
  };

  const question = (q: Question) => {
    const err = error ? t.errors[error] : undefined;
    switch (q) {
      case 'issuer':
        return (
          <Choices name="pc-issuer" legend={t.questions.issuer} error={err} value={a.issuer} onChange={(issuer) => set({ issuer })}
            options={(['central', 'state', 'corporate'] as const).map((v) => ({ value: v, label: t.issuers[v][0], note: t.issuers[v][1] }))} />
        );
      case 'rate':
        return (
          <Field label={t.rateLabel} suffix="%" hint={t.rateHint} error={err}>
            <input type="text" inputMode="decimal" autoComplete="off" value={a.rate} onChange={(e) => set({ rate: e.target.value })} onBlur={onBlur} />
          </Field>
        );
      case 'ends':
        return (
          <Field label={t.endsLabel} hint={t.endsHint} error={err}>
            <input type="date" value={a.ends} onChange={(e) => set({ ends: e.target.value })} />
          </Field>
        );
      case 'pays':
        return (
          <Choices name="pc-pays" legend={t.questions.pays} error={err} value={a.pays} onChange={(pays) => set({ pays })}
            options={PAYS.map((v) => ({ value: v, label: t.freqs[v] }))} />
        );
      case 'amount':
        return (
          <Field label={t.amountLabel} prefix="₹" hint={t.amountHint} error={err}>
            <MoneyInput value={a.amount} onChange={(amount) => set({ amount })} />
          </Field>
        );
      case 'price':
        return (
          <div className="grid">
            <Segmented label={t.kindLabel} hideLabel options={(['price', 'yield'] as const).map((v) => ({ value: v, label: t.kinds[v] }))} value={a.kind} onChange={(kind) => set({ kind })} />
            <Field
              key={a.kind}
              label={a.kind === 'price' ? t.priceLabel : t.yieldLabel}
              prefix={a.kind === 'price' ? '₹' : undefined}
              suffix={a.kind === 'yield' ? '%' : undefined}
              hint={a.kind === 'price' ? t.priceHint : t.yieldHint}
              error={error === 'settle' ? undefined : err}
            >
              <input type="text" inputMode="decimal" autoComplete="off" value={a[a.kind]} onChange={(e) => set({ [a.kind]: e.target.value })} onBlur={onBlur} />
            </Field>
            <details className="more pc-more" open={a.allIn || !!a.settle || error === 'settle' || undefined}>
              <summary>{t.more}</summary>
              <div className="grid">
                {a.kind === 'price' && (
                  <label className="pc-check">
                    <input type="checkbox" checked={a.allIn} onChange={(e) => set({ allIn: e.target.checked })} />
                    <span>{t.allIn}</span>
                  </label>
                )}
                <Field label={t.settle} hint={t.settleHint} error={error === 'settle' ? err : undefined}>
                  <input type="date" value={a.settle || nextDay} onChange={(e) => set({ settle: e.target.value })} />
                </Field>
              </div>
            </details>
          </div>
        );
    }
  };

  const at = step === 'verdict' ? questions.length : questions.indexOf(step);
  const done = questions.filter((q) => q !== step && !problemIn(a, q));
  const result = step === 'verdict' ? (checkQuote(toInput(a, nextDay), points) as QuoteResult) : null;
  const last = questions.every((q) => q === step || !problemIn(a, q));

  const answers = done.length > 0 && (
    <section className="pc-answers" aria-labelledby="pc-answers-h" key="answers">
      <h2 id="pc-answers-h" className="label">{t.answers}</h2>
      <ul role="list">
        {done.map((q) => {
          const name = q === 'price' ? t.names[a.kind] : t.names[q];
          const extra = q === 'price' ? [a.kind === 'price' && a.allIn && t.withInterest, a.settle && t.settles(d(a.settle))].filter(Boolean).join(', ') : '';
          return (
            <li key={q}>
              <span className="pc-name">{name}</span>
              <span className="pc-value">{say(q)}{extra && <small>{extra}</small>}</span>
              <button type="button" onClick={() => go(q)} aria-label={`${t.change}: ${name}`}>{t.change}</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
  const limits = (
    <aside className="pc-limits" aria-labelledby="pc-limits-h" key="limits">
      <h2 id="pc-limits-h">{t.limits}</h2>
      <ul role="list">
        {t.limitItems(d(curveDate)).map(([head, text]) => <li key={head}><strong>{head}</strong> {text}</li>)}
      </ul>
      <p className="small">{t.notAdvice}</p>
    </aside>
  );

  return (
    <div className="pc" ref={top}>
      <div className="pc-main" key="main">
        <Certificate label={t.band} title={step === 'verdict' ? undefined : t.count(at + 1, questions.length)} foot={t.foot(d(curveDate))}>
          {result ? (
            <>
              <VerdictFace r={result} a={a} t={t} d={d} curveDate={curveDate} heading={heading} />
              {example && <Notice title={t.exampleTitle}>{t.exampleNote}</Notice>}
              <div className="btn-row"><Button variant="ghost" onClick={restart}>{t.again}</Button></div>
            </>
          ) : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <div className="pc-progress" aria-hidden="true">
                {questions.map((q, i) => <span key={q} className={i <= at ? 'on' : ''} />)}
              </div>
              <h2 className="pc-question" ref={heading} tabIndex={-1}>{t.questions[step as Question]}</h2>
              {question(step as Question)}
              <div className="btn-row">
                <Button type="submit">{last ? t.finish : t.next}</Button>
                {at > 0 && <Button variant="ghost" onClick={() => go(questions[at - 1])}>{t.back}</Button>}
              </div>
              {step === 'issuer' && <p className="pc-aside"><a href={href(lang, '/india/bond-types')}>{t.unsure}</a></p>}
              {step === 'issuer' && !done.length && <button type="button" className="link-button" onClick={tryExample}>{t.example}</button>}
            </form>
          )}
        </Certificate>
        <noscript><p className="callout warn">{t.noScript}</p></noscript>
      </div>
      {/* On a phone the limits come straight after a verdict; before that, the answers do. */}
      {step === 'verdict' ? [limits, answers] : [answers, limits]}
    </div>
  );
}

/* ---------- pieces ---------- */

interface ChoicesProps<V extends string | number> {
  name: string;
  legend: string;
  error?: string;
  options: { value: V; label: string; note?: string }[];
  value: V | null;
  onChange: (v: V) => void;
}
function Choices<V extends string | number>({ name, legend, error, options, value, onChange }: ChoicesProps<V>) {
  return (
    <fieldset className="field" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="visually-hidden">{legend}</legend>
      <div className="choice pc-choice">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
      {error && <span id={`${name}-error`} className="error small" role="alert">{error}</span>}
    </fieldset>
  );
}

const SCALE: Verdict[] = ['too-expensive', 'pricey', 'fair', 'good', 'too-good'];
const TONE: Record<Verdict, string> = { 'too-expensive': 'bad', pricey: 'careful', fair: 'ok', good: 'ok', 'too-good': 'bad' };
const MARK = { ok: 'M5 12.5l4.5 4.5L19 7.5', careful: 'M12 3v12M12 18.5v3', bad: 'M12 3v12M12 18.5v3', none: 'M6 12h12' };

interface FaceProps {
  r: QuoteResult;
  a: Answers;
  t: (typeof T)['en'] | (typeof T)['hi'];
  d: (iso: string) => string;
  curveDate: string;
  heading: React.RefObject<HTMLHeadingElement | null>;
}
function VerdictFace({ r, a, t, d, curveDate, heading }: FaceProps) {
  const face = rupees(a.amount);
  const v = r.verdict;
  const tone = v ? TONE[v] : 'none';
  const bond = (b: { security: string; ytm: number }) => <strong>{b.security} ({b.ytm.toFixed(2)}%)</strong>;
  const { below, above } = r.fair;
  const over = r.extra > 0;

  return (
    <>
      <div className={`pc-verdict ${tone}`}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d={MARK[tone as keyof typeof MARK]} /></svg>
        <h2 ref={heading} tabIndex={-1}>{isPlainPricey(r) ? t.pricey : v ? t.verdicts[v] : t.corpTitle}</h2>
      </div>
      {v && (
        <div className="pc-meter" aria-hidden="true">
          {SCALE.map((s) => <span key={s} className={s === v ? 'on' : ''} />)}
          <small>{t.meter[0]}</small><small>{t.meter[1]}</small>
        </div>
      )}
      {!v ? (
        <BigNumber center size="section" label={t.corpLabel} value={gap(r.diffBp)} unit={r.diffBp >= 0 ? t.corpMore : t.corpLess} />
      ) : v === 'too-expensive' || v === 'pricey' ? (
        <BigNumber center label={t.hidden} value={rs(r.extra)} note={t.hiddenNote(face)} />
      ) : v === 'fair' ? (
        <BigNumber center size="section" label={t.diff} value={rs(r.extra)} unit={Math.round(r.extra) === 0 ? undefined : over ? t.diffMore : t.diffLess} />
      ) : (
        <BigNumber center size="section" label={t.below} value={rs(r.extra)} note={t.belowNote(face)} />
      )}
      <p className="pc-text">{v ? t.text[v](gap(r.gapBp), d(curveDate)) : t.corp}</p>
      <dl className="pc-ledger">
        <div><dt>{t.youPay}</dt><dd>{rupees(r.pay)}</dd></div>
        <div><dt>{t.youEarn(d(a.ends))}</dt><dd>{t.aYear(r.ytm.toFixed(2))}</dd></div>
      </dl>
      <details className="more">
        <summary>{t.numbers}</summary>
        <table className="pc-numbers">
          <tbody>
            <tr><th scope="row">{t.thisEarns} (<Explain meaning={t.ytmMeaning}>{t.ytm}</Explain>)</th><td>{r.ytm.toFixed(2)}%</td></tr>
            <tr>
              <th scope="row">{a.issuer === 'state' ? t.similarState : t.similarGov}</th>
              <td>{a.issuer === 'state' ? `${r.lo.toFixed(2)}–${r.hi.toFixed(2)}%` : `${r.gov.toFixed(2)}%`}</td>
            </tr>
            <tr><th scope="row">{t.difference}</th><td>{r.diffBp >= 0 ? '+' : '−'}{gap(r.diffBp)}</td></tr>
            <tr><th scope="row">{t.accrued}</th><td>₹{r.priced.clean.toFixed(2)} + ₹{r.priced.accrued.toFixed(2)}</td></tr>
            <tr><th scope="row">{t.payFor(face)}</th><td>{rupees(r.pay)}</td></tr>
          </tbody>
        </table>
        <p className="muted small">
          {r.exact
            ? t.exact(bond(r.exact), d(curveDate))
            : below && above && below !== above
              ? t.between(d(curveDate), bond(below), bond(above))
              : t.nearest(d(curveDate), bond((above ?? below)!))}{' '}
          {a.issuer === 'state' && r.stateSpread && `${t.stateNote(gap(r.stateSpread[0]), gap(r.stateSpread[1]))} `}
          {t.perBp(rs(r.perBp))}
        </p>
      </details>
    </>
  );
}
