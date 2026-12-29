import { useLayoutEffect, useRef, useState } from 'react';
import { premium } from '../lib/etfList';
import type { Lang } from '../lib/i18n';
import { Field } from './ui';

const T = {
  en: {
    price: "Price in your broker's app", value: "Fund's value (iNAV)", hint: "On the fund house's site",
    wait: 'Type both amounts for one unit, taken at the same time.', bad: 'Use numbers only, such as 102.50.',
    same: 'The price and the value are about the same.',
    above: (p: string) => `You would pay ${p}% more than the fund is worth.`,
    below: (p: string) => `The price is ${p}% below what the fund is worth. Buyers gain from that gap; sellers lose it.`,
  },
  hi: {
    price: 'ब्रोकर के ऐप में भाव', value: 'फ़ंड की असली क़ीमत (iNAV)', hint: 'फ़ंड कंपनी की साइट पर',
    wait: 'एक यूनिट की दोनों रक़में भरें, एक ही समय की।', bad: 'सिर्फ़ अंक लिखें, जैसे 102.50।',
    same: 'भाव और असली क़ीमत लगभग बराबर हैं।',
    above: (p: string) => `आप फ़ंड की असली क़ीमत से ${p}% ज़्यादा देंगे।`,
    below: (p: string) => `भाव असली क़ीमत से ${p}% कम है। यह फ़र्क़ ख़रीदने वाले का फ़ायदा और बेचने वाले का नुक़सान है।`,
  },
};
const read = (s: string) => (s.trim() ? Number(s.replace(/[,\s₹]/g, '')) : NaN);

/** The gap between an ETF's price and its value, from two amounts the visitor looks up. Nothing is fetched or saved. */
export default function EtfPremium({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [price, setPrice] = useState('');
  const [value, setValue] = useState('');
  const box = useRef<HTMLDivElement>(null);
  // Someone can type in the page's boxes before this code has loaded. Take over what is already there.
  useLayoutEffect(() => {
    const [a, b] = box.current!.querySelectorAll('input');
    if (a.value) setPrice(a.value);
    if (b.value) setValue(b.value);
  }, []);
  const gap = premium(read(price), read(value));
  const bad = [price, value].some((s) => s.trim() && !(read(s) > 0));
  const p = gap === null ? '' : Math.abs(gap).toFixed(1);
  return (
    <div className="etl-gap" ref={box}>
      <Field label={t.price} prefix="₹"><input type="text" inputMode="decimal" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      <Field label={t.value} prefix="₹" hint={t.hint}><input type="text" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
      <p role="status" className={gap === null ? 'wait' : undefined}>{gap === null ? (bad ? t.bad : t.wait) : p === '0.0' ? t.same : gap > 0 ? t.above(p) : t.below(p)}</p>
    </div>
  );
}
