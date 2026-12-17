import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FAQS, byId, localize, match, startersFor, type Facts, type Link } from '../lib/faq';
import { href, type Lang } from '../lib/i18n';

interface Msg {
  from: 'you' | 'bot';
  text: string;
  links?: Link[];
  related?: string[]; // FAQ ids offered as follow-up chips
  ai?: boolean; // written by the AI fallback, not from the site's own answers
}

const T = {
  en: {
    noMatch: "I don't have an answer for that yet. Try one of these, or start with the beginner's guide.",
    startGuide: 'Start here guide',
    open: 'Ask a question',
    close: 'Close',
    title: 'Questions? Ask here',
    note: "Answers come from this site's guides, with today's rates; anything they don't cover is answered by AI. Not investment or tax advice.",
    intro: 'Ask anything about bonds, T-bills, FDs or gold bonds, or pick a common question:',
    label: 'Your question',
    placeholder: 'e.g. Are T-bills safe?',
    ask: 'Ask',
    thinking: 'Thinking',
    aiLabel: 'AI answer, may contain mistakes. Check the guides linked below.',
    busyAi: 'Looking into it…',
  },
  hi: {
    noMatch: 'इसका जवाब अभी मेरे पास नहीं है। इनमें से कोई सवाल चुनें, या शुरुआती गाइड से शुरू करें।',
    startGuide: 'शुरुआती गाइड',
    open: 'सवाल पूछें',
    close: 'बंद करें',
    title: 'कोई सवाल? यहाँ पूछें',
    note: 'जवाब इस साइट की गाइड से आते हैं, आज की दरों के साथ; जो गाइड में नहीं है उसका जवाब AI देता है। यह निवेश या टैक्स सलाह नहीं है।',
    intro: 'बॉन्ड, टी-बिल, एफडी या गोल्ड बॉन्ड के बारे में कुछ भी पूछें, या कोई आम सवाल चुनें:',
    label: 'आपका सवाल',
    placeholder: 'जैसे: क्या टी-बिल सुरक्षित हैं?',
    ask: 'पूछें',
    thinking: 'सोच रहा है',
    aiLabel: 'AI का जवाब, इसमें ग़लती हो सकती है। नीचे दी गई गाइड से मिलान करें।',
    busyAi: 'देख रहा है…',
  },
};

/**
 * Site-wide question helper. Answers come from the FAQ bank in lib/faq.ts first.
 * Questions it can't answer well (no match, or only a one-word hint) are POSTed to `aiEndpoint`
 * as { question, lang, page, history } and the { text, links? } reply is shown, labelled as AI.
 * If the AI is unavailable, a weak FAQ match is shown, else the no-match message.
 */
export default function Assistant({ facts, lang = 'en', path = '/', aiEndpoint }: { facts: Facts; lang?: Lang; path?: string; aiEndpoint?: string }) {
  const starters = startersFor(path).map((id) => byId(id)!);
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
    const found = id ? { best: byId(id) ?? null, related: [], score: 99, unknown: [] } : match(q);
    const faqReply = (f: NonNullable<typeof found.best>): Msg => {
      const related = (found.related.length ? found.related : FAQS.filter((x) => x.links?.[0]?.href === f.links?.[0]?.href && x.id !== f.id))
        .slice(0, 2)
        .map((x) => x.id);
      const v = localize(f, lang, facts);
      return { from: 'bot', text: v.answer, links: v.links.map(local), related };
    };
    // The site's own answer when it clearly fits; otherwise ask the AI (if there is one) before settling for it.
    if (found.best && found.score >= 1 && (!found.unknown.length || !aiEndpoint)) {
      setMsgs((m) => [...m, you, faqReply(found.best!)]);
      return;
    }
    // the last two exchanges, so follow-ups like "and for 5 years?" make sense to the AI
    const history = msgs.slice(-4).map((m) => ({ role: m.from === 'you' ? 'user' : 'model', text: m.text.slice(0, 600) }));
    setMsgs((m) => [...m, you]);
    if (aiEndpoint) {
      setBusy(true);
      try {
        const r = await fetch(aiEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ question: q.slice(0, 500), lang, page: path, history }),
        });
        const reply = r.ok ? ((await r.json()) as { text?: string; links?: Link[] }) : null;
        if (reply?.text) {
          const links = (reply.links ?? []).filter((l) => l.href.startsWith('/')).map(local);
          setMsgs((m) => [...m, { from: 'bot', text: reply.text!, links, ai: true }]);
          return;
        }
      } catch {
        // fall through to the site's own answers
      } finally {
        setBusy(false);
      }
    }
    if (found.best) {
      setMsgs((m) => [...m, faqReply(found.best!)]);
      return;
    }
    setMsgs((m) => [...m, { from: 'bot', text: t.noMatch, links: [{ href: href(lang, '/start'), label: t.startGuide }], related: startersFor(path).slice(0, 3) }]);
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
              <div key={k} className={`ask-msg ${m.from}${m.ai ? ' ai' : ''}`}>
                {m.ai && <span className="ask-ai-label">{t.aiLabel}</span>}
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
            {busy && <div className="ask-msg bot ask-typing" role="status">{t.busyAi}</div>}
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
