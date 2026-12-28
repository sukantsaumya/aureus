import { useState, type CSSProperties } from 'react';
import type { Lang } from '../lib/i18n';
import { lend, MAX_LEND, MIN_LEND, type Term } from '../lib/lend';
import GrowthChart from './GrowthChart';
import { Certificate, Field, MoneyInput, Segmented } from './ui';

export type { Term };

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;

const T = {
  en: {
    title: 'Lend to the government',
    amount: 'Amount you put in',
    unit: 'INR',
    hint: 'From ₹10,000. Government-backed.',
    howLong: 'Time period',
    rate: "Today's rate",
    perYear: 'a year',
    back: 'What you get back',
    note: (a: string, i: string) => `Your ${a} plus ${i} interest`,
    every: (x: string, n: number) => <><strong>{x}</strong> every six months, {n} times</>,
    once: 'Paid once, when the loan ends',
    chart: { today: 'Today', interest: 'Interest so far', money: 'Your money' },
    last: (x: string) => `+ ${x} back`,
    min: 'Enter an amount of ₹1,000 or more.',
    max: 'Enter an amount of ₹100 crore or less.',
    foot: (d: string) => `Today's government rates (CCIL, ${d}), before tax. Bonds assumed bought near face value.`,
  },
  hi: {
    title: 'सरकार को उधार दें',
    amount: 'आप कितना लगाएँगे',
    unit: 'रुपये',
    hint: '₹10,000 से शुरू करें। भारत सरकार की गारंटी।',
    howLong: 'कितने समय के लिए',
    rate: 'आज की दर',
    perYear: 'सालाना',
    back: 'आपको कुल मिलेगा',
    note: (a: string, i: string) => `आपके ${a} और ${i} ब्याज`,
    every: (x: string, n: number) => <>हर छह महीने <strong>{x}</strong>, कुल {n} बार</>,
    once: 'एक ही बार, कर्ज़ ख़त्म होने पर',
    chart: { today: 'आज', interest: 'अब तक का ब्याज', money: 'आपका पैसा' },
    last: (x: string) => `+ ${x} वापस`,
    min: '₹1,000 या उससे ज़्यादा रक़म डालें।',
    max: '₹100 करोड़ या उससे कम रक़म डालें।',
    foot: (d: string) => `आज की सरकारी दरें (CCIL, ${d}), टैक्स से पहले। माना गया है कि बॉन्ड फेस वैल्यू के आसपास ख़रीदे गए।`,
  },
};

/** The certificate a visitor fills in: "If I lend ₹X to the government for Y, what do I get?" at today's yields, before tax. */
export default function LendCalc({ terms, asOf, lang = 'en' }: { terms: Term[]; asOf: string; lang?: Lang }) {
  const t = T[lang];
  const [amount, setAmount] = useState(100000);
  const [i, setI] = useState(2);
  const term = terms[i];
  const ok = amount >= MIN_LEND && amount <= MAX_LEND;
  const { interest, total, perHalf, payments } = lend(amount, term);
  const face = ok ? rs(total) : '–';
  const longest = Math.max(...terms.map((x) => x.years * x.ytm)); // one scale for every period, so a longer loan looks bigger

  return (
    <Certificate title={t.title}>
      <div className="lc">
        <div className="lc-form">
          <Field label={t.amount} aside={t.unit} prefix="₹" hint={t.hint} error={ok ? undefined : amount > MAX_LEND ? t.max : t.min}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Segmented label={t.howLong} options={terms.map((x, k) => ({ value: k, label: x.label }))} value={i} onChange={setI} />
          <p className="ledger-line"><span>{t.rate}</span><span>{term.ytm.toFixed(2)}% {t.perYear}</span></p>
        </div>
        <div className="lc-result" aria-live="polite" aria-atomic="true">
          <p className="label lc-label">{t.back}</p>
          <p className="lc-face" style={{ '--chars': Math.max(face.length, 9) } as CSSProperties}>{face}</p>
          <p className="lc-note">{ok ? t.note(rs(amount), rs(interest)) : ' '}</p>
          <p className="lc-pay">{ok ? (term.bill ? t.once : t.every(rs(perHalf), payments)) : ' '}</p>
        </div>
        <GrowthChart years={term.years} rate={term.ytm} max={longest} end={term.label} labels={t.chart} />
        {/* the coupons this loan would pay: one stub each, then the money itself */}
        <div className="lc-stubs" aria-hidden="true">
          {Array.from({ length: payments }, (_, k) => <span key={k}>{k + 1}</span>)}
          <span className="lc-last">{t.last(ok ? rs(amount) : '₹–')}</span>
        </div>
      </div>
      <p className="lc-foot">{t.foot(asOf)}</p>
    </Certificate>
  );
}
