/**
 * The question helper's call to POST /api/ask, and what went wrong when it fails.
 * The server is worker/index.ts (run by aws/server.ts on Amplify). It answers 200 { text, links? }, or { error } with:
 *   429 slow-down (10 questions a minute per visitor) · 503 ai-off, no-model, upstream, empty-answer ·
 *   400 empty, bad-json · 405 method · 500 server
 */
import type { Link } from './faq';
import type { Lang } from './i18n';

export interface AskBody {
  question: string;
  lang: Lang;
  page: string;
  history: { role: 'user' | 'model'; text: string }[];
}

/** slow: too many questions. off: AI not running. ai: the AI service failed. empty: no usable answer.
    timeout: no reply in time. network: the site couldn't be reached. server: anything else. */
export type AskFailure = 'slow' | 'off' | 'ai' | 'empty' | 'timeout' | 'network' | 'server';
export type AskReply = { ok: true; text: string; links: Link[] } | { ok: false; why: AskFailure };

/** The server gives up on the AI after 20 seconds, so waiting much longer than that is pointless. */
export const ASK_TIMEOUT_MS = 28_000;

const REASONS: Record<string, AskFailure> = { 'slow-down': 'slow', 'ai-off': 'off', 'no-model': 'off', upstream: 'ai', 'empty-answer': 'empty' };

/** Only links to this site's own pages: "/india", never "//elsewhere" or "javascript:". */
const ownPage = (l: unknown): l is Link => {
  const x = l as Partial<Link> | null;
  return typeof x?.href === 'string' && typeof x.label === 'string' && /^\/(?![/\\])/.test(x.href);
};

/** Resolves for every outcome except a cancel through `stop`, which resolves to null. */
export async function askAi(endpoint: string, body: AskBody, stop?: AbortSignal, fetcher: typeof fetch = fetch, timeoutMs = ASK_TIMEOUT_MS): Promise<AskReply | null> {
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeoutMs);
  const cancel = () => ctl.abort();
  stop?.addEventListener('abort', cancel);
  try {
    const r = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    let data: { text?: unknown; links?: unknown; error?: unknown } | null = null;
    try {
      data = await r.json();
    } catch (e) {
      if (ctl.signal.aborted) throw e;
    }
    if (r.ok && typeof data?.text === 'string' && data.text.trim()) {
      return { ok: true, text: data.text, links: Array.isArray(data.links) ? data.links.filter(ownPage) : [] };
    }
    if (r.status === 429) return { ok: false, why: 'slow' };
    return { ok: false, why: REASONS[String(data?.error)] ?? 'server' };
  } catch {
    if (stop?.aborted) return null;
    return { ok: false, why: timedOut ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
    stop?.removeEventListener('abort', cancel);
  }
}
