import { useState } from 'react';
import type { Lang } from '../../../lib/i18n';
import { Button, Field, MoneyInput } from '..';

/** Form states: normal, error, a list, and the three buttons. */
export default function DemoForm({ lang }: { lang: Lang }) {
  const hi = lang === 'hi';
  const [amount, setAmount] = useState(500);
  return (
    <form className="card grid" onSubmit={(e) => e.preventDefault()}>
      <div className="grid grid-2">
        <Field label={hi ? 'रक़म' : 'Amount'} prefix="₹" hint={hi ? 'पूरे रुपये' : 'Whole rupees'} error={amount < 1000 ? (hi ? '₹1,000 या उससे ज़्यादा लिखें।' : 'Enter ₹1,000 or more.') : undefined}>
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label={hi ? 'कहाँ से ख़रीदेंगे' : 'Where you would buy'}>
          <select>
            <option>RBI Retail Direct</option>
            <option>{hi ? 'ब्रोकर ऐप' : 'A broker app'}</option>
          </select>
        </Field>
      </div>
      <div className="btn-row">
        <Button type="submit">{hi ? 'जाँचें' : 'Check it'}</Button>
        <Button variant="ghost" onClick={() => setAmount(10000)}>{hi ? '₹10,000 भरें' : 'Use ₹10,000'}</Button>
        <Button disabled>{hi ? 'अभी बंद' : 'Not available'}</Button>
      </div>
    </form>
  );
}
