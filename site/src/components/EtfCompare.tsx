import { useState } from 'react';
import type { Lang } from '../lib/i18n';
import { Certificate } from './ui';
import './EtfCompare.css';

const MAX = 3;

/** One type of ETF in one language. `facts` are HTML from our own copy, with source numbers already linked. */
export interface Column {
  id: string;
  name: string;
  facts: string[];
  instead: { text: string; href: string };
}
interface Props {
  lang?: Lang;
  /** The name of each fact, in the same order as `facts`. */
  names: string[];
  kinds: Column[];
}

const T = {
  en: {
    title: 'Compare ETFs side by side',
    pick: 'Pick two or three',
    full: 'That is three. Take one off to add another.',
    few: 'Keep at least one.',
    more: (n: number) => `${n} chosen. You can pick up to three.`,
    instead: 'Instead of an ETF',
  },
  hi: {
    title: 'ईटीएफ़, आमने-सामने',
    pick: 'दो या तीन चुनें',
    full: 'तीन हो गए। नया जोड़ने के लिए एक हटाएँ।',
    few: 'कम से कम एक रखें।',
    more: (n: number) => `${n} चुने हैं। तीन तक चुन सकते हैं।`,
    instead: 'ईटीएफ़ की जगह',
  },
};

export default function EtfCompare({ lang = 'en', names, kinds }: Props) {
  const t = T[lang];
  const [ids, setIds] = useState(['bond', 'gold', 'shares']);
  const [hint, setHint] = useState<'more' | 'full' | 'few'>('more');

  const toggle = (id: string) => {
    const has = ids.includes(id);
    if (has && ids.length === 1) return setHint('few');
    if (!has && ids.length === MAX) return setHint('full');
    setHint('more');
    setIds(has ? ids.filter((x) => x !== id) : [...ids, id]);
  };
  const chosen = kinds.filter((k) => ids.includes(k.id));

  return (
    <Certificate label={t.title}>
      <div className="ec">
        <div className="ec-pick" role="group" aria-labelledby="ec-pick">
          <p id="ec-pick" className="ec-pick-name">{t.pick}</p>
          <div className="chips-row">
            {kinds.map((k) => (
              <button key={k.id} type="button" aria-pressed={ids.includes(k.id)} onClick={() => toggle(k.id)}>{k.name}</button>
            ))}
          </div>
          <p className="small muted" role="status">{hint === 'more' ? t.more(ids.length) : t[hint]}</p>
        </div>

        <div className="ec-facts">
          {[...names, t.instead].map((name, i) => (
            <section className="ec-fact" key={name}>
              <h2>{name}</h2>
              <dl>
                {chosen.map((k) => (
                  <div key={k.id}>
                    <dt>{k.name}</dt>
                    {i < names.length ? <dd dangerouslySetInnerHTML={{ __html: k.facts[i] }} /> : <dd><a href={k.instead.href}>{k.instead.text}</a></dd>}
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </Certificate>
  );
}
