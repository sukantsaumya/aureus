import { useState } from 'react';
import type { Lang } from '../../../lib/i18n';
import { BigNumber, Button, Field, Segmented } from '..';

interface Props { lang: Lang; terms: { value: string; label: string; rate: string }[] }

/** Field, Segmented and BigNumber working together, on today's real rates. */
export default function DemoForm({ lang, terms }: Props) {
  const hi = lang === 'hi';
  const [amount, setAmount] = useState('10000');
  const [term, setTerm] = useState(terms[0].value);
  const picked = terms.find((t) => t.value === term)!;
  const low = Number(amount) < 1000;
  return (
    <div className="grid grid-2">
      <form className="card grid" onSubmit={(e) => e.preventDefault()}>
        <Field
          label={hi ? 'रक़म' : 'Amount'}
          prefix="₹"
          hint={hi ? '₹1,000 से कम लिखें तो ग़लती का संदेश दिखेगा।' : 'Type less than ₹1,000 to see the error.'}
          error={low ? (hi ? '₹1,000 या उससे ज़्यादा लिखें।' : 'Enter ₹1,000 or more.') : undefined}
        >
          <input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Segmented label={hi ? 'कितने समय के लिए' : 'How long'} options={terms} value={term} onChange={setTerm} />
        <Field label={hi ? 'किससे ख़रीदेंगे' : 'Where you would buy'}>
          <select>
            <option>RBI Retail Direct</option>
            <option>{hi ? 'ब्रोकर ऐप' : 'A broker app'}</option>
          </select>
        </Field>
        <div className="btn-row">
          <Button type="submit">{hi ? 'दर देखें' : 'Show the rate'}</Button>
          <Button variant="ghost" onClick={() => setAmount('10000')}>{hi ? 'फिर से शुरू करें' : 'Start again'}</Button>
          <Button disabled>{hi ? 'अभी बंद' : 'Not available'}</Button>
        </div>
      </form>
      <div className="card" aria-live="polite">
        <BigNumber size="section" label={picked.label} value={picked.rate} unit={hi ? 'सालाना' : 'a year'} note={hi ? 'आज की सरकारी दर, टैक्स से पहले।' : "Today's government rate, before tax."} />
      </div>
    </div>
  );
}
