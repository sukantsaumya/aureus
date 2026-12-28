import { useEffect, useRef, useState } from 'react';
import { askAi, type AskFailure } from '../lib/ask';
import { FAQS, byId, localize, match, startersFor, type Facts, type Faq, type Link } from '../lib/faq';
import { href, type Lang } from '../lib/i18n';
import { Button } from './ui';
import './assistant.css';

interface Reply {
  text: string;
  links: Link[];
  related: string[]; // FAQ ids offered as follow-ups
  ai?: boolean; // written by the AI, not from the site's own answers
}
interface Turn {
  id: number;
  question: string;
  reply?: Reply;
  fail?: AskFailure;
  /** Nothing to show: no answer here and no AI to ask, or the reader pressed Stop. */
  none?: 'no-match' | 'stopped';
  /** With a failure: the nearest answer from the site's own guides, if there is one. */
  nearest?: Reply;
}

const MAX = 500; // the server cuts questions here

const T = {
  en: {
    open: 'Ask a question',
    close: 'Close',
    title: 'Ask a question',
    sub: 'About bonds, T-bills, FDs and gold bonds. Not investment or tax advice.',
    common: 'Common questions',
    label: 'Your question',
    placeholder: 'e.g. Are T-bills safe?',
    ask: 'Ask',
    guide: "From our guides, with today's rates",
    aiLabel: 'Written by AI, so it may contain mistakes. Check it against our pages.',
    links: 'Go to',
    related: 'Related questions',
    waiting: "Our guides don't cover this one, so we're asking the AI…",
    slow: 'Still waiting. This can take up to 20 seconds.',
    stop: 'Stop',
    retry: 'Try again',
    nearest: 'The closest answer in our guides',
    noMatch: "Our guides don't have an answer for that yet. Try one of these, or start with the beginner's guide.",
    stopped: 'Stopped. Nothing was answered.',
    startGuide: 'Start here guide',
    left: (n: number) => `${n} letters left`,
    aiNote: "If our guides can't answer, your question goes to Google's Gemini AI with this page's address and up to 4 recent messages from this chat. Leave out personal details.",
    fail: {
      slow: 'That was more than 10 questions in a minute, which is the limit. Wait a minute, then try again.',
      off: "AI answers are switched off right now. Our guides still work, or you can try again later.",
      ai: "The AI service didn't answer. Your question is fine; try again in a moment.",
      empty: "The AI didn't give an answer we could show. Try again, or ask in different words.",
      timeout: 'The answer took too long, so we stopped waiting. Try again in a moment.',
      network: "We couldn't send your question. Check your connection, then try again.",
      server: 'Something went wrong on our side. Try again in a moment.',
    } as Record<AskFailure, string>,
  },
  hi: {
    open: 'सवाल पूछें',
    close: 'बंद करें',
    title: 'सवाल पूछें',
    sub: 'बॉन्ड, टी-बिल, एफडी और गोल्ड बॉन्ड के बारे में। यह निवेश या टैक्स सलाह नहीं है।',
    common: 'आम सवाल',
    label: 'आपका सवाल',
    placeholder: 'जैसे: क्या टी-बिल सुरक्षित हैं?',
    ask: 'पूछें',
    guide: 'हमारी गाइड से, आज की दरों के साथ',
    aiLabel: 'यह जवाब AI ने लिखा है, इसमें ग़लती हो सकती है। हमारे पेजों से मिलान कर लें।',
    links: 'यहाँ जाएँ',
    related: 'मिलते-जुलते सवाल',
    waiting: 'इसका जवाब हमारी गाइड में नहीं है, इसलिए AI से पूछ रहे हैं…',
    slow: 'अभी इंतज़ार है। इसमें 20 सेकंड तक लग सकते हैं।',
    stop: 'रोकें',
    retry: 'फिर कोशिश करें',
    nearest: 'हमारी गाइड में सबसे नज़दीकी जवाब',
    noMatch: 'इसका जवाब अभी हमारी गाइड में नहीं है। इनमें से कोई सवाल चुनें, या शुरुआती गाइड से शुरू करें।',
    stopped: 'रोक दिया गया। कोई जवाब नहीं आया।',
    startGuide: 'शुरुआती गाइड',
    left: (n: number) => `${n} अक्षर बाकी`,
    aiNote: 'अगर जवाब हमारी गाइड में न हो, तो आपका सवाल Google के Gemini AI को जाता है; साथ में इस पेज का पता और इस बातचीत के पिछले 4 तक संदेश। निजी जानकारी न लिखें।',
    fail: {
      slow: 'एक मिनट में 10 से ज़्यादा सवाल हो गए, जो कि सीमा है। एक मिनट रुककर फिर कोशिश करें।',
      off: 'AI के जवाब अभी बंद हैं। हमारी गाइड के जवाब मिलते रहेंगे, या बाद में फिर कोशिश करें।',
      ai: 'AI सेवा से जवाब नहीं आया। आपके सवाल में कोई दिक्कत नहीं है; थोड़ी देर में फिर कोशिश करें।',
      empty: 'AI से ऐसा जवाब नहीं मिला जो हम दिखा सकें। फिर कोशिश करें, या सवाल दूसरे शब्दों में पूछें।',
      timeout: 'जवाब आने में बहुत देर लगी, इसलिए हमने इंतज़ार रोक दिया। थोड़ी देर में फिर कोशिश करें।',
      network: 'आपका सवाल भेजा नहीं जा सका। इंटरनेट कनेक्शन देखें, फिर कोशिश करें।',
      server: 'हमारी तरफ़ से कुछ गड़बड़ हुई। थोड़ी देर में फिर कोशिश करें।',
    } as Record<AskFailure, string>,
  },
};

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
);

/**
 * Site-wide question helper. Answers come from the FAQ bank in lib/faq.ts first. Questions it can't answer well
 * (no match, or only a one-word hint) are POSTed to `aiEndpoint` (see lib/ask.ts) and the reply is shown as text,
 * labelled as AI. When that fails, the reader sees what happened, a retry, and the nearest FAQ answer if there is one.
 */
export default function Assistant({ facts, lang = 'en', path = '/', aiEndpoint }: { facts: Facts; lang?: Lang; path?: string; aiEndpoint?: string }) {
  const t = T[lang];
  const starters = startersFor(path);
  const L = (id: string) => localize(byId(id)!, lang, facts);
  const local = (l: Link): Link => ({ ...l, href: href(lang, l.href) });
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState<number | null>(null); // the turn being answered by the AI
  const [long, setLong] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const stop = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  /** Where typing continues. On touch screens the log instead, so the keyboard doesn't jump up over the answer. */
  const focusBack = () => (matchMedia('(pointer: coarse)').matches ? log : input).current?.focus({ preventScroll: true });
  const close = () => {
    setOpen(false);
    launcher.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    focusBack();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  // Show the newest question at the top, with its answer below it, however long the answer is.
  useEffect(() => {
    const box = log.current;
    const last = box?.querySelector<HTMLElement>('[data-turn]:last-of-type');
    if (box && last) box.scrollTop += last.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
  }, [turns, open]);

  useEffect(() => {
    setLong(false);
    if (waiting === null) return;
    const timer = setTimeout(() => setLong(true), 6000);
    return () => clearTimeout(timer);
  }, [waiting]);

  useEffect(() => () => stop.current?.abort(), []);

  const guide = (f: Faq, related: Faq[] = []): Reply => {
    const v = localize(f, lang, facts);
    const near = related.length ? related : FAQS.filter((x) => x.links?.[0]?.href === f.links?.[0]?.href && x.id !== f.id);
    return { text: v.answer, links: v.links.map(local), related: near.slice(0, 2).map((x) => x.id) };
  };
  const finish = (id: number, result: Partial<Turn>) => setTurns((all) => all.map((x) => (x.id === id ? { id, question: x.question, ...result } : x)));

  async function askTheAi(id: number, question: string, before: Turn[], nearest?: Reply) {
    // The last two answered exchanges, so follow-ups like "and for 5 years?" make sense to the AI.
    const history = before
      .filter((x) => x.reply)
      .flatMap((x) => [{ role: 'user' as const, text: x.question.slice(0, 600) }, { role: 'model' as const, text: x.reply!.text.slice(0, 600) }])
      .slice(-4);
    const ctl = new AbortController();
    stop.current = ctl;
    setWaiting(id);
    const r = await askAi(aiEndpoint!, { question, lang, page: path, history }, ctl.signal);
    setWaiting(null);
    if (!r) finish(id, { none: 'stopped', nearest });
    else if (r.ok) finish(id, { reply: { text: r.text, links: r.links.map(local), related: [], ai: true } });
    else finish(id, { fail: r.why, nearest });
  }

  function ask(raw: string, faqId?: string) {
    const question = raw.trim().slice(0, MAX);
    if (!question || waiting !== null) return;
    setDraft('');
    focusBack();
    const id = nextId.current++;
    const picked = faqId ? byId(faqId) : undefined;
    if (picked) return setTurns((all) => [...all, { id, question, reply: guide(picked) }]);
    const found = match(question);
    // The site's own answer when it clearly fits; otherwise ask the AI (if there is one) before settling for it.
    const nearest = found.best ? guide(found.best, found.related) : undefined;
    if (nearest && ((found.score >= 1 && !found.unknown.length) || !aiEndpoint)) return setTurns((all) => [...all, { id, question, reply: nearest }]);
    if (!aiEndpoint) return setTurns((all) => [...all, { id, question, none: 'no-match' }]);
    setTurns((all) => [...all, { id, question }]);
    void askTheAi(id, question, turns, nearest);
  }

  /** The same question again, in place, without repeating it in the log. */
  function retry(turn: Turn) {
    if (waiting !== null) return;
    focusBack();
    finish(turn.id, {});
    void askTheAi(turn.id, turn.question, turns.filter((x) => x.id < turn.id), turn.nearest);
  }

  const questions = (ids: string[]) => (
    <ul className="helper-list">
      {ids.map((id) => <li key={id}><button type="button" onClick={() => ask(L(id).q, id)}>{L(id).q}</button></li>)}
    </ul>
  );
  const linkList = (links: Link[]) => links.length > 0 && (
    <ul className="helper-list" aria-label={t.links}>
      {links.map((l) => (
        <li key={l.href}><a href={l.href} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>{l.label.replace(/ ↗$/, '')}<Arrow /></a></li>
      ))}
    </ul>
  );
  // Answers are plain text: React escapes them, so nothing in a reply can become markup.
  const answer = (r: Reply, tag: string) => (
    <div className={`helper-answer${r.ai ? ' ai' : ''}`}>
      <span className="helper-tag">{tag}</span>
      {r.text.split('\n\n').map((p, j) => <p key={j}>{p}</p>)}
      {linkList(r.links)}
      {r.related.length > 0 && <><p className="helper-label">{t.related}</p>{questions(r.related)}</>}
    </div>
  );
  const startPage = [{ href: href(lang, '/start'), label: t.startGuide }];

  return (
    <>
      <button ref={launcher} type="button" className="ask-launcher" aria-expanded={open} aria-controls={open ? 'ask-panel' : undefined} onClick={() => (open ? close() : setOpen(true))}>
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
        <section id="ask-panel" className="ask-panel" role="dialog" aria-modal="false" aria-labelledby="ask-h">
          <header className="helper-head">
            <div>
              <h2 id="ask-h">{t.title}</h2>
              <p>{t.sub}</p>
            </div>
            <button type="button" className="helper-close" onClick={close} aria-label={t.close}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>

          <div className="helper-log" ref={log} role="log" aria-labelledby="ask-h" tabIndex={0}>
            <div>
              <p className="helper-label" style={{ marginTop: 0 }}>{t.common}</p>
              {questions(starters)}
            </div>
            {turns.map((x) => (
              <div key={x.id} data-turn style={{ display: 'grid', gap: 'var(--s2)' }}>
                <p className="helper-you" style={{ justifySelf: 'end' }}>{x.question}</p>
                {x.reply && answer(x.reply, x.reply.ai ? t.aiLabel : t.guide)}
                {waiting === x.id && (
                  <div className="helper-wait">
                    <p>{long ? t.slow : t.waiting}</p>
                    <div className="helper-lines" aria-hidden="true"><i /><i /><i /></div>
                    <button type="button" className="helper-btn" onClick={() => { stop.current?.abort(); focusBack(); }}>{t.stop}</button>
                  </div>
                )}
                {(x.fail || x.none === 'stopped') && (
                  <div className={x.fail ? 'helper-fail' : 'helper-wait'}>
                    <p>{x.fail ? t.fail[x.fail] : t.stopped}</p>
                    <button type="button" className="helper-btn" onClick={() => retry(x)} disabled={waiting !== null}>{t.retry}</button>
                  </div>
                )}
                {x.nearest && (x.fail || x.none) && answer(x.nearest, t.nearest)}
                {(x.none === 'no-match' || (x.fail && !x.nearest)) && (
                  <div className="helper-answer">
                    {x.none && <p>{t.noMatch}</p>}
                    {linkList(startPage)}
                    <p className="helper-label">{t.common}</p>
                    {questions(starters.slice(0, 3))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form className="helper-form" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
            <label htmlFor="ask-input">{t.label}{draft.length > MAX - 100 && <span>{t.left(MAX - draft.length)}</span>}</label>
            <div className="helper-row">
              <input ref={input} id="ask-input" type="text" autoComplete="off" maxLength={MAX} placeholder={t.placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} aria-describedby={aiEndpoint ? 'ask-note' : undefined} />
              <Button type="submit" disabled={!draft.trim() || waiting !== null}>{t.ask}</Button>
            </div>
            {aiEndpoint && <p className="helper-note" id="ask-note">{t.aiNote}</p>}
          </form>
        </section>
      )}
    </>
  );
}
