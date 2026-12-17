import { useEffect, useState } from 'react';
import { fairYield, priceFromYield, yieldFromPrice, type Benchmark, type QuoteBond } from '../lib/quote';
import type { CurvePoint } from '../lib/data';
import type { Lang } from '../lib/i18n';

interface Props {
  points: CurvePoint[];
  curveDate: string;
  lang?: Lang;
}

type Issuer = 'central' | 'state' | 'corporate';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `${x < 0 ? '−' : ''}₹${inr.format(Math.abs(Math.round(x)))}`;
const dfmt = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
};
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const coupon = (name: string) => parseFloat(name.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? 'NaN');
/** A gap in basis points, shown as a percent for beginners. */
const gap = (bp: number) => `${Math.abs(bp / 100).toFixed(2)}%`;
const year = (name: string) => name.match(/(\d{4})\D*$/)?.[1];

type S = string;
const T = {
  en: {
    errDates: 'Enter the coupon and maturity date.',
    errQuote: 'Enter the price or yield the app shows.',
    tooExpensive: 'Too expensive',
    tooExpensiveText: (rs: S, g: S) => `You'd overpay by about ${rs}. This bond earns ${g} a year less than the same kind of bond in the market. Look for a better price, or buy at an RBI auction.`,
    pricey: 'A little pricey',
    priceyText: (rs: S, g: S) => `About ${rs} more than the market price: you'd earn ${g} a year less. Apps usually add a small markup like this; compare a couple of apps before buying.`,
    tooGood: 'Looks too good, double-check',
    tooGoodText: (g: S) => `It would earn ${g} a year more than similar government bonds, which is rare. Check you typed the interest rate, end date and price correctly.`,
    good: 'A good price',
    goodText: (g: S) => `It earns ${g} a year more than similar bonds did at yesterday's close. Prices move during the day, so this may already have changed.`,
    fair: 'A fair price',
    fairText: 'This is close to what the market paid for similar bonds yesterday. No sign of a big hidden markup.',
    summary: (face: S, pay: S, y: S, mat: S) => <>Buying {face} of this bond costs about <strong>{pay}</strong> today, and earns{' '}<strong>{y}% a year</strong> if you hold it until {mat}.</>,
    seeNumbers: 'See the numbers',
    thisEarns: 'This bond earns (yield to maturity)',
    similarState: 'Similar state bonds earn',
    similarGov: 'Similar government bonds earn',
    extraOverGov: 'Extra over government bonds',
    difference: 'Difference',
    priceAccrued: 'Price + interest built up since last payment',
    youPay: (face: S) => `You'd pay for ${face} face value`,
    exact: (sec: S, dt: S) => <>Compared with CCIL's closing yield for <strong>{sec}</strong> on {dt}.</>,
    interp: (dt: S) => `Compared with CCIL closing yields on ${dt}`,
    between: (a: S, ay: S, b: S, by: S) => <>, between <strong>{a}</strong> ({ay}%) and <strong>{b}</strong> ({by}%)</>,
    nearest: (a: S) => <>, nearest: <strong>{a}</strong></>,
    stateNote: (lo: S, hi: S) => `State bonds pay ${lo}–${hi} more than central ones today, depending on the state. `,
    perBp: (rs: S) => `Each 0.01% of yield is worth about ${rs} on this amount.`,
    corp: <><strong>We can't judge company bonds.</strong> They pay more than government bonds because the company might not repay you. A higher rate means more risk, not a better deal. Stick to AAA-rated bonds if you're new, and compare the same bond (same ISIN code) on two apps.</>,
    formLabel: 'The quote',
    who: '1. Who are you lending to?',
    issuers: [
      ['Government of India', 'Name has "GS" or "GOI", e.g. 7.10% GS 2034'],
      ['A state', 'Name has "SDL", e.g. 7.45% MH SDL 2036'],
      ['A company', 'NCD or corporate bond'],
    ],
    coupon: 'Interest rate (coupon) %',
    couponHint: "The % in the bond's name",
    maturity: 'Ends on (maturity date)',
    maturityHint: "Shown in the app's bond details",
    amount: 'How much do you want to buy? (₹)',
    whatPrice: '2. What price does the app show?',
    quoteType: 'Quote type',
    aPrice: 'A price',
    aYield: 'A yield',
    priceLabel: 'Price per ₹100 of face value',
    yieldLabel: 'Yield shown (% a year)',
    priceHint: 'Usually around 100, e.g. 99.20 or 101.50.',
    yieldHint: 'Called "yield", "YTM" or "returns" in apps. Not the coupon.',
    more: 'More options',
    paid: 'Interest paid',
    freqs: ['Every month', 'Every quarter', 'Every six months', 'Once a year'],
    allIn: 'The price already includes interest built up since the last payment',
    settle: 'Settlement date',
    settleHint: 'Usually the next working day',
    result: 'Result',
    verdict: 'Our verdict',
  },
  hi: {
    errDates: 'कूपन और मैच्योरिटी की तारीख़ डालें।',
    errQuote: 'ऐप में दिख रही कीमत या यील्ड डालें।',
    tooExpensive: 'बहुत महँगा',
    tooExpensiveText: (rs: S, g: S) => `आप लगभग ${rs} ज़्यादा देंगे। यह बॉन्ड बाज़ार में इसी तरह के बॉन्ड से सालाना ${g} कम कमाता है। बेहतर कीमत ढूँढें, या आरबीआई नीलामी में ख़रीदें।`,
    pricey: 'थोड़ा महँगा',
    priceyText: (rs: S, g: S) => `बाज़ार की कीमत से लगभग ${rs} ज़्यादा: आप सालाना ${g} कम कमाएँगे। ऐप आमतौर पर इतना छोटा मार्कअप जोड़ते हैं; ख़रीदने से पहले दो-तीन ऐप में तुलना करें।`,
    tooGood: 'बहुत अच्छा लग रहा है, दोबारा जाँचें',
    tooGoodText: (g: S) => `यह मिलते-जुलते सरकारी बॉन्ड से सालाना ${g} ज़्यादा कमाएगा, जो बहुत कम होता है। जाँच लें कि आपने ब्याज दर, आख़िरी तारीख़ और कीमत सही डाली है।`,
    good: 'अच्छी कीमत',
    goodText: (g: S) => `यह कल की क्लोज़िंग पर मिलते-जुलते बॉन्ड से सालाना ${g} ज़्यादा कमाता है। दिन में कीमतें बदलती रहती हैं, इसलिए हो सकता है यह पहले ही बदल गया हो।`,
    fair: 'सही कीमत',
    fairText: 'यह कल मिलते-जुलते बॉन्ड के लिए बाज़ार में दी गई कीमत के क़रीब है। किसी बड़े छिपे मार्कअप का संकेत नहीं है।',
    summary: (face: S, pay: S, y: S, mat: S) => <>इस बॉन्ड का {face} ख़रीदने पर आज लगभग <strong>{pay}</strong> लगेंगे, और {mat} तक रखने पर यह{' '}<strong>सालाना {y}%</strong> कमाएगा।</>,
    seeNumbers: 'आँकड़े देखें',
    thisEarns: 'यह बॉन्ड कमाता है (यील्ड टू मैच्योरिटी)',
    similarState: 'मिलते-जुलते राज्य बॉन्ड कमाते हैं',
    similarGov: 'मिलते-जुलते सरकारी बॉन्ड कमाते हैं',
    extraOverGov: 'सरकारी बॉन्ड से ज़्यादा',
    difference: 'अंतर',
    priceAccrued: 'कीमत + पिछले भुगतान के बाद जमा ब्याज',
    youPay: (face: S) => `${face} फेस वैल्यू के लिए आप देंगे`,
    exact: (sec: S, dt: S) => <>{dt} को <strong>{sec}</strong> की CCIL क्लोज़िंग यील्ड से तुलना की गई।</>,
    interp: (dt: S) => `${dt} की CCIL क्लोज़िंग यील्ड से तुलना की गई`,
    between: (a: S, ay: S, b: S, by: S) => <>, <strong>{a}</strong> ({ay}%) और <strong>{b}</strong> ({by}%) के बीच</>,
    nearest: (a: S) => <>, सबसे नज़दीकी: <strong>{a}</strong></>,
    stateNote: (lo: S, hi: S) => `आज राज्य बॉन्ड, राज्य के हिसाब से, केंद्र के बॉन्ड से ${lo}–${hi} ज़्यादा देते हैं। `,
    perBp: (rs: S) => `इस रक़म पर यील्ड का हर 0.01% लगभग ${rs} के बराबर है।`,
    corp: <><strong>हम कंपनी बॉन्ड को नहीं परख सकते।</strong> ये सरकारी बॉन्ड से ज़्यादा देते हैं क्योंकि कंपनी आपका पैसा न लौटाए, ऐसा हो सकता है। ज़्यादा दर का मतलब ज़्यादा जोखिम है, बेहतर सौदा नहीं। नए हैं तो AAA रेटिंग वाले बॉन्ड तक रहें, और एक ही बॉन्ड (एक ही ISIN कोड) की दो ऐप पर तुलना करें।</>,
    formLabel: 'कोटेशन',
    who: '1. आप किसे उधार दे रहे हैं?',
    issuers: [
      ['भारत सरकार', 'नाम में "GS" या "GOI" हो, जैसे 7.10% GS 2034'],
      ['कोई राज्य', 'नाम में "SDL" हो, जैसे 7.45% MH SDL 2036'],
      ['कोई कंपनी', 'एनसीडी या कॉरपोरेट बॉन्ड'],
    ],
    coupon: 'ब्याज दर (कूपन) %',
    couponHint: 'बॉन्ड के नाम में लिखा %',
    maturity: 'कब ख़त्म होगा (मैच्योरिटी की तारीख़)',
    maturityHint: 'ऐप में बॉन्ड की जानकारी में दिखता है',
    amount: 'आप कितने का ख़रीदना चाहते हैं? (₹)',
    whatPrice: '2. ऐप कौन सी कीमत दिखा रहा है?',
    quoteType: 'कोटेशन का प्रकार',
    aPrice: 'कीमत',
    aYield: 'यील्ड',
    priceLabel: '₹100 फेस वैल्यू पर कीमत',
    yieldLabel: 'दिखाई गई यील्ड (% सालाना)',
    priceHint: 'आमतौर पर 100 के आसपास, जैसे 99.20 या 101.50।',
    yieldHint: 'ऐप में इसे "yield", "YTM" या "returns" कहा जाता है। यह कूपन नहीं है।',
    more: 'और विकल्प',
    paid: 'ब्याज कब मिलता है',
    freqs: ['हर महीने', 'हर तिमाही', 'हर छह महीने', 'साल में एक बार'],
    allIn: 'कीमत में पिछले भुगतान के बाद जमा ब्याज पहले से शामिल है',
    settle: 'सेटलमेंट की तारीख़',
    settleHint: 'आमतौर पर अगला कामकाजी दिन',
    result: 'नतीजा',
    verdict: 'हमारा फ़ैसला',
  },
};

export default function QuoteChecker({ points, curveDate, lang = 'en' }: Props) {
  const t = T[lang];
  const d = (iso: string) => dfmt[lang].format(new Date(`${iso}T00:00:00Z`));
  const [issuer, setIssuer] = useState<Issuer>('central');
  const [cpn, setCpn] = useState(7.1);
  const [mat, setMat] = useState('2034-04-08');
  const [freq, setFreq] = useState<1 | 2 | 4 | 12>(2);
  const [kind, setKind] = useState<'price' | 'yield'>('price');
  const [quote, setQuote] = useState(99.2);
  const [allIn, setAllIn] = useState(false);
  const [face, setFace] = useState(100000);
  const [settle, setSettle] = useState(addDays(curveDate, 1));
  useEffect(() => setSettle(addDays(new Date().toISOString().slice(0, 10), 1)), []);

  const centre: Benchmark[] = points.filter((p) => p.issuer === 'Centre').map(({ security, years, ytm }) => ({ security, years, ytm }));
  const sdlSpreads = points.filter((p) => p.issuer !== 'Centre' && p.spread_bp !== null).map((p) => p.spread_bp!);
  const bond: QuoteBond = { coupon: cpn, maturity: mat, freq: issuer === 'corporate' ? freq : 2 };

  let out: React.ReactNode;
  try {
    if (!(cpn >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(mat)) throw new Error(t.errDates);
    if (!(quote > 0)) throw new Error(t.errQuote);
    const ytm = kind === 'yield' ? quote : yieldFromPrice(bond, settle, quote, allIn);
    const p = priceFromYield(bond, settle, ytm);

    // The government benchmark: an exact CCIL match if this is a listed central bond, else interpolate.
    const exact =
      issuer === 'central'
        ? points.find((pt) => pt.issuer === 'Centre' && Math.abs(coupon(pt.security) - cpn) < 1e-6 && year(pt.security) === mat.slice(0, 4))
        : undefined;
    const fy = fairYield(centre, p.years);
    const gov = exact ? exact.ytm : fy.ytm;

    // What "fair" means for each issuer.
    let lo = gov;
    let hi = gov;
    let tol = exact ? 5 : fy.nearestGap <= 1 ? 10 : 20;
    if (issuer === 'state' && sdlSpreads.length) {
      lo = gov + Math.min(...sdlSpreads) / 100;
      hi = gov + Math.max(...sdlSpreads) / 100;
      tol = 10;
    }
    const fairMid = (lo + hi) / 2;
    // Positive = the quote yields less than the market: you'd be paying more than fair.
    const overBp = issuer === 'corporate' ? 0 : (lo - ytm) * 100;
    const fairPrice = priceFromYield(bond, settle, issuer === 'state' ? Math.max(Math.min(ytm, hi), lo) : gov);
    const shown = allIn ? p.dirty : p.clean;
    const extraPer100 = issuer === 'corporate' ? 0 : shown - (allIn ? fairPrice.dirty : fairPrice.clean);
    const pay = (p.dirty / 100) * face;
    const perBp = (priceFromYield(bond, settle, ytm - 0.01).dirty - p.dirty) / 100 * face;

    let verdict: { label: string; cls: string; text: string } | null = null;
    if (issuer !== 'corporate') {
      const spreadOver = (ytm - hi) * 100; // positive = yields more than even the top of the fair band
      if (overBp > 3 * tol)
        verdict = { label: t.tooExpensive, cls: 'bad', text: t.tooExpensiveText(rs((extraPer100 / 100) * face), gap(overBp)) };
      else if (overBp > tol)
        verdict = { label: t.pricey, cls: 'meh', text: t.priceyText(rs((extraPer100 / 100) * face), gap(overBp)) };
      else if (spreadOver > 3 * tol)
        verdict = { label: t.tooGood, cls: 'bad', text: t.tooGoodText(gap(spreadOver)) };
      else if (spreadOver > tol)
        verdict = { label: t.good, cls: 'ok', text: t.goodText(gap(spreadOver)) };
      else verdict = { label: t.fair, cls: 'ok', text: t.fairText };
    }

    out = (
      <>
        {verdict && (
          <div className={`verdict-box ${verdict.cls}`}>
            <span className="verdict-label">{verdict.label}</span>
            <p>{verdict.text}</p>
          </div>
        )}
        <p className="result-sentence" style={{ marginTop: 14 }}>
          {t.summary(rs(face), rs(pay), ytm.toFixed(2), d(mat))}
        </p>
        <details className="more">
          <summary>{t.seeNumbers}</summary>
        <table className="breakdown">
          <tbody>
            <tr><th scope="row">{t.thisEarns}</th><td>{ytm.toFixed(2)}%</td></tr>
            <tr>
              <th scope="row">
                {issuer === 'state' ? t.similarState : t.similarGov}
              </th>
              <td>{issuer === 'state' ? `${lo.toFixed(2)}–${hi.toFixed(2)}%` : `${gov.toFixed(2)}%`}</td>
            </tr>
            <tr><th scope="row">{issuer === 'corporate' ? t.extraOverGov : t.difference}</th><td>{ytm - (issuer === 'corporate' ? gov : fairMid) >= 0 ? '+' : '−'}{gap((ytm - (issuer === 'corporate' ? gov : fairMid)) * 100)}</td></tr>
            <tr><th scope="row">{t.priceAccrued}</th><td>₹{p.clean.toFixed(2)} + ₹{p.accrued.toFixed(2)}</td></tr>
            <tr className="total"><th scope="row">{t.youPay(rs(face))}</th><td>{rs(pay)}</td></tr>
          </tbody>
        </table>
        <p className="muted small" style={{ marginTop: 10 }}>
          {exact
            ? t.exact(exact.security, d(curveDate))
            : <>{t.interp(d(curveDate))}{fy.below && fy.above && fy.below !== fy.above
                ? t.between(fy.below.security, fy.below.ytm.toFixed(2), fy.above.security, fy.above.ytm.toFixed(2))
                : t.nearest((fy.above ?? fy.below)!.security)}{lang === 'hi' ? '।' : '.'}
              </>}{' '}
          {issuer === 'state' && t.stateNote(gap(Math.min(...sdlSpreads)), gap(Math.max(...sdlSpreads)))}
          {t.perBp(rs(perBp))}
        </p>
        </details>
        {issuer === 'corporate' && (
          <div className="callout info small">
            <p>{t.corp}</p>
          </div>
        )}
      </>
    );
  } catch (e) {
    out = <p className="error">{(e as Error).message}</p>;
  }

  return (
    <div className="grid calc-grid">
      <form className="card" onSubmit={(e) => e.preventDefault()} aria-label={t.formLabel}>
        <fieldset className="field">
          <legend>{t.who}</legend>
          <div className="choice">
            {(['central', 'state', 'corporate'] as const).map((v, k) => (
              <label key={v}>
                <input type="radio" name="issuer" checked={issuer === v} onChange={() => setIssuer(v)} />
                <span>{t.issuers[k][0]}<small>{t.issuers[k][1]}</small></span>
              </label>
            ))}
          </div>
          <span className="hint">
            <a href={lang === 'hi' ? '/hi/india/bond-types' : '/india/bond-types'}>
              {lang === 'hi' ? 'पता नहीं यह किस तरह का बॉन्ड है? सभी प्रकार देखें और तुलना करें →' : 'Not sure what kind of bond this is? See every type and compare →'}
            </a>
          </span>
        </fieldset>

        <div className="grid grid-2" style={{ gap: 12, marginTop: 14 }}>
          <div className="field">
            <label htmlFor="q-c">{t.coupon}</label>
            <input id="q-c" type="number" step="0.01" min={0} value={cpn} onChange={(e) => setCpn(Number(e.target.value))} />
            <span className="hint">{t.couponHint}</span>
          </div>
          <div className="field">
            <label htmlFor="q-m">{t.maturity}</label>
            <input id="q-m" type="date" value={mat} onChange={(e) => setMat(e.target.value)} />
            <span className="hint">{t.maturityHint}</span>
          </div>
          <div className="field">
            <label htmlFor="q-face">{t.amount}</label>
            <input id="q-face" type="number" min={1000} step={10000} value={face} onChange={(e) => setFace(Number(e.target.value))} />
          </div>
        </div>

        <fieldset className="field" style={{ marginTop: 14 }}>
          <legend>{t.whatPrice}</legend>
          <div className="segmented" role="group" aria-label={t.quoteType}>
            <button type="button" aria-pressed={kind === 'price'} onClick={() => { setKind('price'); setQuote(99.2); }}>{t.aPrice}</button>
            <button type="button" aria-pressed={kind === 'yield'} onClick={() => { setKind('yield'); setQuote(7.0); }}>{t.aYield}</button>
          </div>
        </fieldset>
        <div className="field" style={{ marginTop: 10 }}>
          <label htmlFor="q-v">{kind === 'price' ? t.priceLabel : t.yieldLabel}</label>
          <input id="q-v" type="number" step="0.01" min={0} value={quote} onChange={(e) => setQuote(Number(e.target.value))} />
          <span className="hint">
            {kind === 'price'
              ? t.priceHint
              : t.yieldHint}
          </span>
        </div>
        <details className="more">
          <summary>{t.more}</summary>
          <div className="grid" style={{ gap: 12 }}>
            {issuer === 'corporate' && (
            <div className="field">
              <label htmlFor="q-f">{t.paid}</label>
              <select id="q-f" value={freq} onChange={(e) => setFreq(Number(e.target.value) as 1 | 2 | 4 | 12)}>
                <option value={12}>{t.freqs[0]}</option>
                <option value={4}>{t.freqs[1]}</option>
                <option value={2}>{t.freqs[2]}</option>
                <option value={1}>{t.freqs[3]}</option>
              </select>
            </div>
          )}
          {kind === 'price' && (
            <label className="hint" style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 400 }}>
              <input type="checkbox" checked={allIn} onChange={(e) => setAllIn(e.target.checked)} />
              {t.allIn}
            </label>
          )}
        <div className="field">
          <label htmlFor="q-s">{t.settle}</label>
          <input id="q-s" type="date" value={settle} onChange={(e) => setSettle(e.target.value)} />
          <span className="hint">{t.settleHint}</span>
        </div>
          </div>
        </details>
      </form>

      <section className="card calc-result" aria-live="polite" aria-label={t.result}>
        <h2 style={{ fontSize: '1.1rem' }}>{t.verdict}</h2>
        {out}
      </section>
    </div>
  );
}
