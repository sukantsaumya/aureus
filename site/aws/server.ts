/**
 * The site's API on AWS Amplify Gen 3. Amplify serves the static Astro build (./dist) itself and
 * sends requests under /api to this small Node.js server, which runs the same `ask()` as the
 * Cloudflare Worker (worker/index.ts). Two things differ from Cloudflare:
 *
 * - Static data (india.json, news.json) is fetched from the site's own URL, cached for a few minutes.
 * - The 10-questions-a-minute limit per visitor is kept in memory, per server instance.
 *
 * Environment: GEMINI_API_KEY (an Amplify secret), optional GEMINI_MODEL and ASK_PER_MINUTE.
 * Amplify's Node.js adapter starts it and provides HOST and PORT.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { ask, type Env } from '../worker/index';

/** Static files from the deployed site, cached so each question isn't two downloads. */
export function siteAssets(fetcher: typeof fetch = fetch, ttlMs = 5 * 60_000) {
  const cache = new Map<string, { at: number; body: string }>();
  return {
    async fetch(input: Request | string): Promise<Response> {
      const url = new URL(typeof input === 'string' ? input : input.url);
      const hit = cache.get(url.pathname);
      if (hit && Date.now() - hit.at < ttlMs) return new Response(hit.body);
      const r = await fetcher(url.toString());
      if (!r.ok) throw new Error(`site asset ${url.pathname}: ${r.status}`);
      const body = await r.text();
      cache.set(url.pathname, { at: Date.now(), body });
      return new Response(body);
    },
  };
}

/** Same contract as Cloudflare's rate-limit binding: `limit` requests per key per minute. */
export function minuteLimiter(limit = 10, now: () => number = Date.now) {
  let minute = -1;
  const counts = new Map<string, number>();
  return {
    async limit({ key }: { key: string }) {
      const m = Math.floor(now() / 60_000);
      if (m !== minute) {
        minute = m;
        counts.clear();
      }
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return { success: n <= limit };
    },
  };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim();

/** Turn a Node request into a standard Request, so `ask()` runs unchanged. */
export async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = first(req.headers['x-forwarded-host']) ?? req.headers.host ?? 'localhost';
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  // ask() reads the visitor's IP from Cloudflare's header; here it comes from the proxy's.
  headers.set('cf-connecting-ip', first(req.headers['x-forwarded-for']) ?? req.socket.remoteAddress ?? 'unknown');
  const method = req.method ?? 'GET';
  let body: string | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) {
      size += (c as Buffer).length;
      if (size > 64_000) break; // questions are short; don't buffer anything big
      chunks.push(c as Buffer);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  return new Request(`https://${host}${req.url ?? '/'}`, { method, headers, body });
}

export function app(env: Env, fetcher: typeof fetch = fetch) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const request = await toRequest(req);
      const path = new URL(request.url).pathname;
      const response =
        path === '/api/ask'
          ? await ask(request, env, fetcher)
          : new Response(JSON.stringify({ error: 'not-found' }), { status: 404, headers: { 'content-type': 'application/json' } });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'server' }));
    }
  };
}

if (process.env.PORT) {
  const env: Env = {
    ASSETS: siteAssets(),
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    ASK_LIMIT: minuteLimiter(Number(process.env.ASK_PER_MINUTE ?? 10)),
  };
  createServer(app(env)).listen(Number(process.env.PORT), process.env.HOST ?? '0.0.0.0');
}
