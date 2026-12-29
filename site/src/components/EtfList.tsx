import { useId, useRef, useState } from 'react';
import { ETFS, HOUSES, KINDS, countOf, find, followsText, type House, type Kind } from '../lib/etfList';
import type { Lang } from '../lib/i18n';
import { Field } from './ui';
import './EtfList.css';

const T = {
  en: {
    search: 'Search by name', hint: 'For example: gold, Nifty 50, SBI', house: 'Fund house', allHouses: 'All fund houses', kind: 'What it holds', all: 'All',
    follows: 'Follows', count: (n: number) => `${n} ${n === 1 ? 'fund' : 'funds'}, A to Z in each group`, none: 'No fund here matches that.', noneWhy: 'Check the spelling, or clear the search. Some fund houses are not in this list at all.', clear: 'Clear search', site: "opens the fund house's site",
  },
  hi: {
    search: 'नाम से खोजें', hint: 'जैसे: सोना, Nifty 50, SBI', house: 'फ़ंड कंपनी', allHouses: 'सभी फ़ंड कंपनियाँ', kind: 'फ़ंड में क्या है', all: 'सभी',
    follows: 'किसके साथ चलता है', count: (n: number) => `${n} फ़ंड, हर समूह में A से Z तक`, none: 'इससे मिलता कोई फ़ंड यहाँ नहीं है।', noneWhy: 'वर्तनी देखें या खोज हटाएँ। कुछ फ़ंड कंपनियाँ इस सूची में हैं ही नहीं।', clear: 'खोज हटाएँ', site: 'फ़ंड कंपनी की साइट पर खुलेगा',
  },
};
type Pick = Kind | 'all';

/** The directory: search, a filter by what the fund holds, a filter by fund house, and one link per fund. */
export default function EtfList({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Pick>('gold');
  const [house, setHouse] = useState<House | 'all'>('all');
  const box = useRef<HTMLInputElement>(null);
  const kindId = useId();
  const groups = find(query, kind, house);
  const shown = groups.reduce((n, g) => n + g.etfs.length, 0);
  const clear = () => { setQuery(''); setKind('all'); setHouse('all'); box.current?.focus(); };
  const kinds: { id: Pick; label: string; n: number }[] = [...KINDS.map((k) => ({ id: k.id, label: k.label[lang], n: countOf(k.id) })), { id: 'all', label: t.all, n: ETFS.length }];

  return (
    <div className="etl">
      <div className="etl-ask">
        <Field label={t.search} hint={t.hint}>
          {/* a new search looks through every kind of fund, not only the one picked before */}
          <input ref={box} type="search" autoComplete="off" value={query} onChange={(e) => { if (!query && e.target.value) setKind('all'); setQuery(e.target.value); }} />
        </Field>
        <Field label={t.house}>
          <select value={house} onChange={(e) => setHouse(e.target.value as House | 'all')}>
            <option value="all">{t.allHouses}</option>
            {(Object.keys(HOUSES) as House[]).sort((a, b) => HOUSES[a].localeCompare(HOUSES[b], 'en')).map((h) => <option key={h} value={h} lang="en">{HOUSES[h]}</option>)}
          </select>
        </Field>
        <div className="etl-kinds field">
          <p className="field-label" id={kindId}>{t.kind}</p>
          <div className="chips-row" role="group" aria-labelledby={kindId}>
            {kinds.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label} <small>{k.n}</small></button>)}
          </div>
        </div>
      </div>

      <p className="etl-count" role="status">{t.count(shown)}</p>
      {groups.map((g) => (
        <section className="etl-group" key={g.id} aria-labelledby={`etl-${g.id}`}>
          <div className="etl-about">
            <h2 id={`etl-${g.id}`}>{g.title[lang]}</h2>
            <p>{g.about[lang]}</p>
          </div>
          <ul role="list">
            {g.etfs.map((e) => (
              <li key={e.url}>
                <a href={e.url} rel="noopener">
                  <span><b lang="en">{e.name}</b><small>{t.follows}: {followsText(e, lang)}</small><small lang="en">{HOUSES[e.house]}</small></span>
                  <span className="visually-hidden">, {t.site}</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!shown && (
        <div className="etl-none">
          <p><b>{t.none}</b> {t.noneWhy}</p>
          <button type="button" className="btn btn-ghost" onClick={clear}>{t.clear}</button>
        </div>
      )}
    </div>
  );
}
