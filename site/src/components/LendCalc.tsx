import { useState } from 'react';
import type { Lang } from '../lib/i18n';

export interface Term {
  label: string; // "1 year"
  years: number; // nominal length shown to the reader
  ytm: number; // today's yield, % a year
  bill: boolean; // T-bill (paid at the end) or bond (interest every six months)
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;
const PRESETS = [10000, 50000, 100000];

const T = {
  en: {
    title: 'Try it: lend to the Government of India',
    lend: 'If I lend',
    for: 'for',
    howLong: 'How long',
    back: (x: string) => <>I get back <strong>{x}</strong></>,
    billNote: (i: string, y: string) => `That's ${i} of interest, at ${y}% a year, paid when the loan ends.`,
    every: (x: string) => <>I get <strong>{x}</strong> every six months</>,
    bondNote: (i: string, term: string, y: string, a: string) => `${i} of interest over ${term} at ${y}% a year, and my ${a} back at the end.`,
    min: 'Enter an amount of ₹1,000 or more.',
    foot: (d: string) => `Today's government rates (CCIL, ${d}), before tax. Bonds assumed bought near face value.`,
  },
  hi: {
    title: 'आज़माएँ: भारत सरकार को उधार दें',
    lend: 'अगर मैं उधार दूँ',
    for: 'कितने समय के लिए',
    howLong: 'कितने समय के लिए',
    back: (x: string) => <>मुझे वापस मिलेंगे <strong>{x}</strong></>,
    billNote: (i: string, y: string) => `यानी ${i} ब्याज, ${y}% सालाना की दर से, कर्ज़ ख़त्म होने पर मिलेगा।`,
    every: (x: string) => <>मुझे हर छह महीने <strong>{x}</strong> मिलेंगे</>,
    bondNote: (i: string, term: string, y: string, a: string) => `${term} में कुल ${i} ब्याज, ${y}% सालाना की दर से, और अंत में मेरे ${a} वापस।`,
    min: '₹1,000 या उससे ज़्यादा रक़म डालें।',
    foot: (d: string) => `आज की सरकारी दरें (CCIL, ${d}), टैक्स से पहले। माना गया है कि बॉन्ड फेस वैल्यू के आसपास ख़रीदे गए।`,
  },
};

/** "If I lend ₹X to the government for Y, what do I get?" at today's yields, before tax. */
export default function LendCalc({ terms, asOf, lang = 'en' }: { terms: Term[]; asOf: string; lang?: Lang }) {
  const t = T[lang];
  const [amount, setAmount] = useState(10000);
  const [i, setI] = useState(1);
  const term = terms[i];
  const ok = amount >= 1000 && amount <= 1e9;
  const interest = amount * (term.ytm / 100) * term.years; // simple interest; T-bills pay it at the end, bonds every six months
  const perHalf = (amount * term.ytm) / 200;

  return (
    <div className="lend" aria-labelledby="lend-h">
      <h2 id="lend-h" className="lend-title">{t.title}</h2>
      <div className="field">
        <label htmlFor="lend-amt">{t.lend}</label>
        <div className="lend-amount">
          <span aria-hidden="true">₹</span>
          <input id="lend-amt" type="number" inputMode="numeric" min={1000} step={1000} value={amount} aria-invalid={!ok} aria-describedby="lend-out" onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
        <div className="lend-presets">
          {PRESETS.map((v) => (
            <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}>{rs(v)}</button>
          ))}
        </div>
      </div>
      <fieldset className="field" style={{ marginTop: 14 }}>
        <legend>{t.for}</legend>
        <div className="segmented lend-terms" role="group" aria-label={t.howLong}>
          {terms.map((x, k) => (
            <button key={x.label} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.label}</button>
          ))}
        </div>
      </fieldset>
      <div className="lend-out" id="lend-out" aria-live="polite">
        {ok ? (
          term.bill ? (
            <>
              <p className="lend-big">{t.back(rs(amount + interest))}</p>
              <p className="lend-note">{t.billNote(rs(interest), term.ytm.toFixed(2))}</p>
            </>
          ) : (
            <>
              <p className="lend-big">{t.every(rs(perHalf))}</p>
              <p className="lend-note">
                {t.bondNote(rs(interest), term.label, term.ytm.toFixed(2), rs(amount))}
              </p>
            </>
          )
        ) : (
          <p className="lend-note error">{t.min}</p>
        )}
      </div>
      <p className="lend-foot">{t.foot(asOf)}</p>
    </div>
  );
}
