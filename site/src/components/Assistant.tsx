import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FAQS, STARTERS, byId, localize, match, type Facts, type Link } from '../lib/faq';
import { href, type Lang } from '../lib/i18n';

interface Msg {
  from: 'you' | 'bot';
  text: string;
  links?: Link[];
  related?: string[]; // FAQ ids offered as follow-up chips
}

const starters = STARTERS.map((id) => byId(id)!).filter(Boolean);
const T = {
  en: {
    noMatch: "I don't have an answer for that yet. I can only answer from this site's guides. Try one of these, or start with the beginner's guide.",
    startGuide: 'Start here guide',
    open: 'Ask a question',
    close: 'Close',
    title: 'Questions? Ask here',
    note: "Answers come from this site's guides, with today's rates. Not investment or tax advice.",
    intro: 'Ask anything about bonds, T-bills, FDs or gold bonds, or pick a common question:',
    label: 'Your question',
    placeholder: 'e.g. Are T-bills safe?',
    ask: 'Ask',
    thinking: 'Thinking',
  },
  hi: {
    noMatch: 'इसका जवाब अभी मेरे पास नहीं है। मैं सिर्फ़ इस साइट की गाइड से जवाब दे सकता हूँ। इनमें से कोई सवाल चुनें, या शुरुआती गाइड से शुरू करें।',
    startGuide: 'शुरुआती गाइड',
    open: 'सवाल पूछें',
    close: 'बंद करें',
    title: 'कोई सवाल? यहाँ पूछें',
    note: 'जवाब इस साइट की गाइड से आते हैं, आज की दरों के साथ। यह निवेश या टैक्स सलाह नहीं है।',
    intro: 'बॉन्ड, टी-बिल, एफडी या गोल्ड बॉन्ड के बारे में कुछ भी पूछें, या कोई आम सवाल चुनें:',
    label: 'आपका सवाल',
    placeholder: 'जैसे: क्या टी-बिल सुरक्षित हैं?',
    ask: 'पूछें',
    thinking: 'सोच रहा है',
  },
};

/**
 * Site-wide question helper. Answers come from the FAQ bank in lib/faq.ts.
 * `aiEndpoint` (unset for now) is where an AI fallback plugs in: unanswered questions are POSTed
 * there as { question } and a { text, links? } reply is shown in place of the no-match message.
 */
export default function Assistant({ facts, lang = 'en', aiEndpoint }: { facts: Facts; lang?: Lang; aiEndpoint?: string }) {
  const t = T[lang];
  const L = (id: string) => localize(byId(id)!, lang, facts);
  const local = (l: Link): Link => ({ ...l, href: href(lang, l.href) });
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  const close = () => {
    setOpen(false);
    launcher.current?.focus();
  };

  async function ask(question: string, id?: string) {
    const q = question.trim();
    if (!q || busy) return;
    setDraft('');
    const you: Msg = { from: 'you', text: q };
    const found = id ? { best: byId(id) ?? null, related: [] } : match(q);
    if (found.best) {
      const f = found.best;
      const related = (found.related.length ? found.related : FAQS.filter((x) => x.links?.[0]?.href === f.links?.[0]?.href && x.id !== f.id))
        .slice(0, 2)
        .map((x) => x.id);
      const v = localize(f, lang, facts);
      setMsgs((m) => [...m, you, { from: 'bot', text: v.answer, links: v.links.map(local), related }]);
      return;
    }
    setMsgs((m) => [...m, you]);
    if (aiEndpoint) {
      setBusy(true);
      try {
        const r = await fetch(aiEndpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q, lang }) });
        const reply = r.ok ? ((await r.json()) as { text?: string; links?: Link[] }) : null;
        if (reply?.text) {
          setMsgs((m) => [...m, { from: 'bot', text: reply.text!, links: reply.links }]);
          return;
        }
      } catch {
        // fall through to the no-match message
      } finally {
        setBusy(false);
      }
    }
    setMsgs((m) => [...m, { from: 'bot', text: t.noMatch, links: [{ href: href(lang, '/start'), label: t.startGuide }], related: STARTERS.slice(0, 3) }]);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(draft);
  };

  return (
    <>
      <button
        ref={launcher}
        type="button"
        className="ask-launcher"
        aria-expanded={open}
        aria-controls="ask-panel"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" />
          ) : (
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z M9 8.5h6M9 11.5h4" />
          )}
        </svg>
        <span>{open ? t.close : t.open}</span>
      </button>

      {open && (
        <section
          id="ask-panel"
          className="ask-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="ask-h"
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <header className="ask-head">
            <h2 id="ask-h">{t.title}</h2>
            <p>{t.note}</p>
          </header>

          <div className="ask-log" ref={log} role="log" aria-live="polite">
            <div className="ask-msg bot">
              <p>{t.intro}</p>
              <div className="ask-chips">
                {starters.map((f) => (
                  <button key={f.id} type="button" onClick={() => ask(L(f.id).q, f.id)}>{L(f.id).q}</button>
                ))}
              </div>
            </div>
            {msgs.map((m, k) => (
              <div key={k} className={`ask-msg ${m.from}`}>
                {m.text.split('\n\n').map((p, j) => <p key={j}>{p}</p>)}
                {m.links && m.links.length > 0 && (
                  <div className="ask-links">
                    {m.links.map((l) => (
                      <a key={l.href} href={l.href} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>{l.label}</a>
                    ))}
                  </div>
                )}
                {m.related && m.related.length > 0 && (
                  <div className="ask-chips">
                    {m.related.map((id) => {
                      const q = L(id).q;
                      return <button key={id} type="button" onClick={() => ask(q, id)}>{q}</button>;
                    })}
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="ask-msg bot ask-typing" aria-label={t.thinking}>…</div>}
          </div>

          <form className="ask-form" onSubmit={submit}>
            <label htmlFor="ask-input" className="visually-hidden">{t.label}</label>
            <input
              ref={input}
              id="ask-input"
              type="text"
              autoComplete="off"
              placeholder={t.placeholder}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" disabled={!draft.trim() || busy}>{t.ask}</button>
          </form>
        </section>
      )}
    </>
  );
}
