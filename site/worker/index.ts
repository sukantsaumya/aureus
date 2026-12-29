/**
 * The site's Worker. Everything is static (Astro build in ./dist) except POST /api/ask: questions the
 * question helper's own FAQ can't answer go to Google Gemini, grounded in the site's FAQ answers,
 * the bond types catalogue and today's data. Without a GEMINI_API_KEY secret it answers 503 and the
 * helper falls back to its own answers.
 */
import { FAQS, type Facts } from '../src/lib/faq';
import { TYPES, FD_RATE, FRSB_RATE, FRSB_PERIOD, CG_RATE } from '../src/lib/bondTypes';

interface Fetcher {
  fetch(input: Request | string): Promise<Response>;
}
interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}
export interface Env {
  ASSETS: Fetcher;
  ASK_LIMIT?: RateLimit;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

/** Site pages the AI may point to, with their labels. */
const PAGES: Record<string, { en: string; hi: string }> = {
  '/start': { en: 'Start here guide', hi: 'शुरुआती गाइड' },
  '/india': { en: "Today's rates", hi: 'आज की दरें' },
  '/india/bond-types': { en: 'Types of bonds, compared', hi: 'बॉन्ड के प्रकार, तुलना के साथ' },
  '/india/park-money': { en: 'Where to park money, after tax', hi: 'पैसा कहाँ रखें, टैक्स के बाद' },
  '/india/check-quote': { en: 'Check a bond price', hi: 'बॉन्ड की कीमत जाँचें' },
  '/india/gold-bond': { en: 'Gold bond calculator', hi: 'गोल्ड बॉन्ड कैलकुलेटर' },
  '/india/news': { en: 'Bond news, explained', hi: 'बॉन्ड की ख़बरें, आसान भाषा में' },
};

const RULES = `You are the question helper on "Aureus", a free Indian website that explains bonds, T-bills, fixed deposits and gold bonds in plain language for beginners.

Rules:
- Your topic is saving and fixed income in India: bonds and anything about how they work (for example bond ladders, duration, coupons, yields, ratings, maturity, reinvesting, accrued interest), T-bills, government securities, fixed deposits, debt funds, gold and gold bonds, interest rates, inflation, and the tax on these, plus this website. Treat a question as on topic whenever it is about any of these, even if the CONTEXT doesn't mention it; explain general concepts from your own knowledge.
- Only for clearly unrelated questions (shares, crypto, other subjects), say in one sentence that you can only help with bonds, deposits, gold and interest rates.
- Use the CONTEXT below for every current number and fact about rates, rules and products in India. Never invent a number, rate, date or rule; example numbers to explain an idea are fine if you say they are examples. If the CONTEXT doesn't cover it, say you're not sure and point to the most relevant page.
- Never tell the person what to buy, sell or hold, and never say which option is best for them. Explain how the options differ instead. Only when the person asks what they should do, suggest a SEBI-registered investment adviser; otherwise don't add disclaimers (the site already shows one).
- Never predict where rates, prices or gold will go.
- Write for a beginner: short sentences, no jargon (explain any term you must use). At most 110 words, in 1 to 3 short paragraphs separated by a blank line. Plain text only: no markdown, no asterisks, no bullet symbols, no headings.
- Reply in the language given as LANGUAGE: "hi" means Hindi in Devanagari script (keep product names like T-bill, SGB, FD readable); "en" means English.
- In "links", list up to 2 site pages from the allowed list that help with this question.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    text: { type: 'STRING' },
    links: { type: 'ARRAY', items: { type: 'STRING', enum: Object.keys(PAGES) } },
  },
  required: ['text'],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const pct = (x: number) => `${x.toFixed(2)}%`;
const inr = (x: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(x)}`;

type India = {
  curve: { date: string; sdl_spread_bp: number | null; points: { issuer: string; bucket: string; security: string; ytm: number }[] };
  gold: { latest: { date: string; per_gram: number } };
};
type News = { model: string | null; ask_model?: string | null; policy: { repo_rate: number; repo_rate_since: string } };

/** Today's numbers and the site's own explanations, as plain text for the model. */
export function context(india: India, news: News): string {
  const c = india.curve;
  const centre = c.points.filter((p) => p.issuer === 'Centre');
  const by = (b: string) => centre.find((p) => p.bucket.startsWith(b));
  const facts: Facts = {
    asOf: c.date,
    bill3m: pct(by('91D')?.ytm ?? NaN),
    bill1y: pct(by('364D')?.ytm ?? NaN),
    bond10y: pct(by('9Y')?.ytm ?? NaN),
    goldPerGram: inr(india.gold.latest.per_gram),
    goldDate: india.gold.latest.date,
    repo: pct(news.policy.repo_rate),
    repoSince: news.policy.repo_rate_since,
  };
  const lines = [
    `Today's data (CCIL closing yields for ${c.date}): ${centre.map((p) => `${p.security} ${pct(p.ytm)}`).join('; ')}.`,
    c.sdl_spread_bp !== null ? `State government bonds pay on average ${(c.sdl_spread_bp / 100).toFixed(2)}% more than central bonds of the same length.` : '',
    `Gold (IBJA 999): ${facts.goldPerGram} per gram on ${facts.goldDate}. RBI repo rate: ${facts.repo} since ${facts.repoSince}.`,
    `Big-bank FDs for 1–2 years: about 6.5–6.75% (we use ${FD_RATE}%). RBI Floating Rate Savings Bond: ${FRSB_RATE}% for ${FRSB_PERIOD.en}. 54EC bonds: ${CG_RATE}%.`,
    '',
    'BOND TYPES:',
    ...TYPES.map((t) => `- ${t.name.en}: ${t.what.en} Issuer: ${t.issuer.en}. Minimum: ${t.min.en}. Length: ${t.tenure.en}. Tax: ${t.tax.en} Selling early: ${t.sellNote.en} How to buy: ${t.buy.en} Watch out: ${t.watch.en}`),
    '',
    "THE SITE'S OWN ANSWERS:",
    ...FAQS.map((f) => `Q: ${f.q}\nA: ${f.answer(facts).replace(/\n+/g, ' ')}`),
    '',
    `ALLOWED PAGES: ${Object.entries(PAGES).map(([p, l]) => `${p} (${l.en})`).join('; ')}`,
  ];
  return lines.filter((l) => l !== null).join('\n');
}

type Turn = { role: 'user' | 'model'; text: string };

/** Light clean-up of the model's text: strip markdown and drop any sentence that slips into advice. */
export function tidy(text: string): string {
  const advice = /\b(i (would )?recommend|you should (buy|sell|invest|hold|go for|choose)|best (option|investment|choice) for you)\b/i;
  return text
    .replace(/\*\*?|__|^#+\s*/gm, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .split(/\n{2,}/)
    .map((p) => p.split(/(?<=[.!?।])\s+/).filter((sentence) => !advice.test(sentence)).join(' ').trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 1200)
    .trim();
}

export async function ask(request: Request, env: Env, fetcher: typeof fetch = fetch): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.GEMINI_API_KEY) return json({ error: 'ai-off' }, 503);

  let body: { question?: unknown; lang?: unknown; page?: unknown; history?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad-json' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'bad-json' }, 400);
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
  if (!question) return json({ error: 'empty' }, 400);
  const lang = body.lang === 'hi' ? 'hi' : 'en';
  const page = typeof body.page === 'string' && /^\/[\w/-]{0,60}$/.test(body.page) ? body.page : '/';
  const history: Turn[] = (Array.isArray(body.history) ? body.history : [])
    .slice(-4)
    .filter((h): h is Turn => !!h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
    .map((h) => ({ role: h.role, text: h.text.slice(0, 600) }));

  if (env.ASK_LIMIT) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const { success } = await env.ASK_LIMIT.limit({ key: ip });
    if (!success) return json({ error: 'slow-down' }, 429);
  }

  const [india, news] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/data/india.json', request.url))).then((r) => r.json() as Promise<India>),
    env.ASSETS.fetch(new Request(new URL('/data/news.json', request.url))).then((r) => r.json() as Promise<News>),
  ]);
  // The daily news job picks a fast Gemini model that answers with this key (ask_model); use it unless
  // one is set. Older news.json files only have the news model.
  const model = env.GEMINI_MODEL || news.ask_model || news.model;
  if (!model) return json({ error: 'no-model' }, 503);

  const payload = {
    systemInstruction: { parts: [{ text: `${RULES}\n\nCONTEXT:\n${context(india, news)}` }] },
    contents: [
      ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
      { role: 'user', parts: [{ text: `LANGUAGE: ${lang}\nPAGE THE PERSON IS ON: ${page}\nQUESTION: ${question}` }] },
    ],
    generationConfig: { temperature: 0.3, maxOutputTokens: 900, responseMimeType: 'application/json', responseSchema: SCHEMA },
  };

  let out: { text?: unknown; links?: unknown } | null;
  try {
    const r = await fetcher(`${GEMINI}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      // A model that hangs shouldn't keep the visitor waiting: give up and let the helper fall back.
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return json({ error: 'upstream', status: r.status }, 503);
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    out = JSON.parse(raw);
  } catch {
    return json({ error: 'upstream' }, 503);
  }

  const text = tidy(String(out?.text ?? ''));
  if (!text) return json({ error: 'empty-answer' }, 503);
  const links = [...new Set((Array.isArray(out?.links) ? out.links : []).filter((p): p is string => typeof p === 'string' && Object.hasOwn(PAGES, p)))].slice(0, 2).map((href) => ({ href, label: PAGES[href][lang] }));
  return json({ text, links });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/ask') return ask(request, env);
    return env.ASSETS.fetch(request);
  },
};
