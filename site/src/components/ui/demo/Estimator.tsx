import { useState } from 'react';
import type { Lang } from '../../../lib/i18n';
import { BigNumber, Certificate, Field, MoneyInput, Segmented } from '..';

export interface DemoTerm { label: string; years: number; ytm: number; bill: boolean }

const rs = (x: number) => `₹${Math.round(x).toLocaleString('en-IN')}`;

/** The certificate as a working calculator. The sums are the ones LendCalc.tsx does. */
export default function Estimator({ lang, terms, asOf }: { lang: Lang; terms: DemoTerm[]; asOf: string }) {
  const hi = lang === 'hi';
  const [amount, setAmount] = useState(100000);
  const [i, setI] = useState(2);
  const t = terms[i];
  const ok = amount >= 1000 && amount <= 1e9;
  const interest = amount * (t.ytm / 100) * t.years;
  const half = (amount * t.ytm) / 200;
  return (
    <Certificate title={hi ? 'सरकार को उधार दें' : 'Lend to the government'} foot={hi ? 'नीचे आज की दरें' : "Today's rates below"}>
      <div className="grid">
        <Field
          label={hi ? 'आप कितना लगाएँगे' : 'Amount you put in'}
          aside={hi ? 'रुपये' : 'INR'}
          prefix="₹"
          hint={hi ? '₹10,000 से शुरू करें। भारत सरकार की गारंटी।' : 'Start with ₹10,000. Backed by the Government of India.'}
          error={ok ? undefined : hi ? '₹1,000 या उससे ज़्यादा रक़म डालें।' : 'Enter an amount of ₹1,000 or more.'}
        >
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Segmented label={hi ? 'कितने समय के लिए' : 'Time period'} options={terms.map((x, k) => ({ value: k, label: x.label }))} value={i} onChange={setI} />
      </div>
      <p className="ledger-line"><span>{hi ? 'आज की दर' : "Today's rate"}</span><span>{t.ytm.toFixed(2)}% {hi ? 'सालाना' : 'a year'}</span></p>
      <div aria-live="polite">
        <BigNumber
          center
          label={hi ? 'कुल वापस मिलेगा' : 'What you get back'}
          value={ok ? rs(amount + interest) : '–'}
          note={!ok ? undefined : t.bill
            ? hi ? `इसमें ${rs(interest)} ब्याज है, जो कर्ज़ ख़त्म होने पर मिलेगा।` : `Includes ${rs(interest)} of interest, paid when the loan ends.`
            : hi ? `इसमें ${rs(interest)} ब्याज है: हर छह महीने ${rs(half)}।` : `Includes ${rs(interest)} of interest: ${rs(half)} every six months.`}
        />
      </div>
      <p className="small muted" style={{ textAlign: 'center', margin: '12px auto 0' }}>{asOf}</p>
    </Certificate>
  );
}
