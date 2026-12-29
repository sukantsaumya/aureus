import { useState, type CSSProperties } from 'react';
import type { Lang } from '../lib/i18n';
import { lend, MAX_LEND, MIN_LEND, type Term } from '../lib/lend';
import { Certificate, Field, MoneyInput, Segmented } from './ui';

export type { Term };

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;

const T = {
  en: {
    title: 'Lend to the government',
    amount: 'Amount you lend the government',
    hint: 'From ₹10,000. Government-backed.',
    howLong: "For how long, at today's yearly rate",
    back: 'What you get back',
    every: (x: string, p: string, a: string) => <><strong>{x}</strong> every six months for {p}, then your {a} back</>,
    once: (p: string) => <>All in one payment, after {p}</>,
    money: 'Your money',
    interest: (n: number) => (n > 1 ? `Interest, in ${n} payments` : 'Interest'),
    min: 'Enter an amount of ₹1,000 or more.',
    max: 'Enter an amount of ₹100 crore or less.',
    foot: (d: string) => `Today's government rates (CCIL, ${d}), before tax. Bonds assumed bought near face value.`,
  },
  hi: {
    title: 'सरकार को उधार दें',
    amount: 'सरकार को कितना उधार देंगे',
    hint: '₹10,000 से शुरू करें। भारत सरकार की गारंटी।',
    howLong: 'कितने समय के लिए, आज की सालाना दर पर',
    back: 'आपको कुल मिलेगा',
    every: (x: string, p: string, a: string) => <>{p} तक हर छह महीने <strong>{x}</strong>, फिर आपके {a} वापस</>,
    once: (p: string) => <>{p} बाद, एक ही बार में</>,
    money: 'आपका पैसा',
    interest: (n: number) => (n > 1 ? `ब्याज, ${n} बार में` : 'ब्याज'),
    min: '₹1,000 या उससे ज़्यादा रक़म डालें।',
    max: '₹100 करोड़ या उससे कम रक़म डालें।',
    foot: (d: string) => `आज की सरकारी दरें (CCIL, ${d}), टैक्स से पहले। माना गया है कि बॉन्ड फेस वैल्यू के आसपास ख़रीदे गए।`,
  },
};

/** The panel a visitor fills in: "If I lend ₹X to the government for Y, what do I get?" at today's yields, before tax. */
export default function LendCalc({ terms, asOf, lang = 'en' }: { terms: Term[]; asOf: string; lang?: Lang }) {
  const t = T[lang];
  const [amount, setAmount] = useState(100000);
  const [i, setI] = useState(2);
  const term = terms[i];
  const ok = amount >= MIN_LEND && amount <= MAX_LEND;
  const { interest, total, perHalf, payments } = lend(amount, term);
  const face = ok ? rs(total) : '–';

  return (
    <Certificate label={t.title}>
      <div className="lc">
        <div className="lc-form">
          <Field label={t.amount} prefix="₹" hint={t.hint} error={ok ? undefined : amount > MAX_LEND ? t.max : t.min}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Segmented label={t.howLong} options={terms.map((x, k) => ({ value: k, label: x.label, note: `${x.ytm.toFixed(2)}%` }))} value={i} onChange={setI} />
        </div>
        <div className="lc-result" aria-live="polite" aria-atomic="true" style={{ '--chars': Math.max(face.length, 9) } as CSSProperties}>
          <p className="label lc-label">{t.back}</p>
          <p className="lc-face">{face}</p>
          <p className="lc-pay">{ok ? (term.bill ? t.once(term.label) : t.every(rs(perHalf), term.label, rs(amount))) : '\u00a0'}</p>
          {/* the whole sum, to scale: your money, then the interest with a cut for each payment */}
          <div className="lc-sum" hidden={!ok}>
            <div className="lc-bar" aria-hidden="true">
              <span className="lc-own" />
              <span className="lc-int" style={{ '--share': `${(interest / total) * 100}%`, '--n': payments } as CSSProperties} />
            </div>
            <p className="lc-key">
              <span className="is-own"><b>{rs(amount)}</b> {t.money}</span>
              <span className="is-int"><b>{rs(interest)}</b> {t.interest(payments)}</span>
            </p>
          </div>
        </div>
        <p className="lc-foot">{t.foot(asOf)}</p>
      </div>
    </Certificate>
  );
}
