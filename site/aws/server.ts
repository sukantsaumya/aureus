/**
 * The site's API on AWS Amplify Gen 3. Amplify serves the static Astro build (./dist) itself and
 * sends requests under /api to this small Node.js server, which runs the same `ask()` as the
 * Cloudflare Worker (worker/index.ts). Two things differ from Cloudflare:
 *
 * - Static data (india.json, news.json) is fetched from the live site (SITE_ORIGIN), cached for a few minutes.
 * - Limits are kept in memory, per server instance: 10 questions a minute per visitor, and 20 a minute
 *   and 300 a day for everyone together.
 *
 * Environment: GEMINI_API_KEY (an Amplify secret), optional GEMINI_MODEL, ASK_PER_MINUTE,
 * ASK_TOTAL_PER_MINUTE, ASK_TOTAL_PER_DAY, and SITE_DATA_ORIGIN (another copy of the data, for local use).
 * Amplify's Node.js adapter starts it and provides HOST and PORT.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { isIPv6 } from 'node:net';
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server';
import { ask, type Env } from '../worker/index';

export const SITE_ORIGIN = 'https://aureus.amplify.app';

/** Static files from `origin`, cached so each question isn't two downloads. Only the path asked for is used. */
export function siteAssets(fetcher: typeof fetch = fetch, ttlMs = 5 * 60_000, origin = SITE_ORIGIN) {
  const cache = new Map<string, { at: number; body: string }>();
  return {
    async fetch(input: Request | string): Promise<Response> {
      const { pathname } = new URL(typeof input === 'string' ? input : input.url);
      const hit = cache.get(pathname);
      if (hit && Date.now() - hit.at < ttlMs) return new Response(hit.body);
      const r = await fetcher(new URL(origin).origin + pathname, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(`site asset ${pathname}: ${r.status}`);
      const body = await r.text();
      cache.set(pathname, { at: Date.now(), body });
      return new Response(body);
    },
  };
}

/**
 * Same contract as Cloudflare's rate-limit binding: `limit` requests per key per minute, within a total
 * for all keys per minute and per (UTC) day. Refused requests aren't counted or stored, so there are
 * never more keys in memory than `perMinute`.
 */
export function minuteLimiter(limit = 10, now: () => number = Date.now, { perMinute = 20, perDay = 300 } = {}) {
  let minute = -1;
  let day = -1;
  let today = 0;
  let total = 0;
  const counts = new Map<string, number>();
  return {
    async limit({ key }: { key: string }) {
      const m = Math.floor(now() / 60_000);
      const d = Math.floor(m / 1440);
      if (m !== minute) {
        minute = m;
        total = 0;
        counts.clear();
      }
      if (d !== day) {
        day = d;
        today = 0;
      }
      const n = counts.get(key) ?? 0;
      if (n >= limit || total >= perMinute || today >= perDay) return { success: false };
      counts.set(key, n + 1);
      total++;
      today++;
      return { success: true };
    },
  };
}

/**
 * The visitor's address. Behind Amplify it is the fourth entry from the end of X-Forwarded-For (three
 * platform proxies follow it; see "Runtime behavior" in the README of @aws-amplifygen3/adapter-nodejs).
 * With a shorter list, the connection's own address. IPv6 is cut to its /64, the block one home gets.
 */
export function visitor(req: Pick<IncomingMessage, 'headers' | 'socket'>): string {
  const ip = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-4)?.trim() || req.socket.remoteAddress || 'unknown';
  if (!isIPv6(ip) || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(':') : [];
    groups.push(...Array<string>(8 - groups.length - end.length).fill('0'), ...end);
  }
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

const MAX_BODY = 64_000;
class TooBig extends Error {}

const refuse = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * Questions come from this site's own pages, as JSON. Browsers say where a request starts
 * (Sec-Fetch-Site), and won't send JSON from another site without asking first, which nothing here allows.
 */
function notFromHere(req: IncomingMessage): Response | null {
  const from = req.headers['sec-fetch-site'];
  if (from !== undefined && from !== 'same-origin') return refuse(403, 'other-site');
  if (req.method === 'POST' && !/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return refuse(415, 'not-json');
  return null;
}

/** Turn a Node request into a standard Request, so `ask()` runs unchanged. */
export async function toRequest(req: IncomingMessage): Promise<Request> {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  // ask() reads the visitor's IP from Cloudflare's header, so put the one worked out here in it.
  headers.set('cf-connecting-ip', visitor(req));
  const method = req.method ?? 'GET';
  let body: string | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req.iterator({ destroyOnReturn: false })) {
      size += (c as Buffer).length;
      if (size > MAX_BODY) throw new TooBig(); // questions are short; don't buffer anything big
      chunks.push(c as Buffer);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  return new Request(`${SITE_ORIGIN}${req.url ?? '/'}`, { method, headers, body });
}

/** Where accounts live. Amplify sets both on every deployment that has a backend. */
export interface Accounts {
  /** Whose sign-in this is; null when the token is missing, expired or made up. */
  whoIs(token: string): Promise<string | null>;
  remove(userId: string): Promise<boolean>;
}
export function accounts(url: string, key: string, fetcher: typeof fetch = fetch): Accounts {
  return {
    // The database checks the token's signature and answers with its owner.
    async whoIs(token) {
      const r = await fetcher(`${url}/rest/rpc/whoami`, {
        method: 'POST', body: '{}', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${token}` },
      });
      const id = r.ok ? await r.json() : null;
      return typeof id === 'string' && id ? id : null;
    },
    async remove(userId) {
      const { error } = await createServerAdmin({ baseUrl: `${url}/auth` }).deleteUser({ userId });
      if (error) console.error('delete-account', error.code ?? error.status); // the reason only, never who
      return !error;
    },
  };
}

/** Deletes the account whose sign-in came with the request, and never any other. Its rows go with it (site/migrations/). */
async function deleteAccount(req: IncomingMessage, who?: Accounts): Promise<Response> {
  if (req.method !== 'POST') return refuse(405, 'method');
  if (!who) return refuse(503, 'no-accounts');
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
  const id = token ? await who.whoIs(token) : null;
  if (!id) return refuse(401, 'signed-out');
  return (await who.remove(id)) ? new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) : refuse(502, 'not-deleted');
}

export function app(env: Env, fetcher: typeof fetch = fetch, who?: Accounts) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const path = (req.url ?? '/').split('?')[0];
      const response =
        path === '/api/ask' ? (notFromHere(req) ?? (await ask(await toRequest(req), env, fetcher)))
        : path === '/api/delete-account' ? (notFromHere(req) ?? (await deleteAccount(req, who)))
        : refuse(404, 'not-found');
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch (e) {
      const big = e instanceof TooBig;
      // The rest of a body that is too big is never read, so the connection can't be used again.
      res.writeHead(big ? 413 : 500, { 'content-type': 'application/json', ...(big ? { connection: 'close' } : {}) });
      res.end(JSON.stringify({ error: big ? 'too-big' : 'server' }));
    }
  };
}

/** A whole number from the environment, or `fallback` when it is missing or not one. */
export const count = (v: string | undefined, fallback: number) => (/^\d+$/.test(v ?? '') ? Number(v) : fallback);

if (process.env.PORT) {
  const env: Env = {
    ASSETS: siteAssets(fetch, undefined, process.env.SITE_DATA_ORIGIN || SITE_ORIGIN),
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    ASK_LIMIT: minuteLimiter(count(process.env.ASK_PER_MINUTE, 10), Date.now, {
      perMinute: count(process.env.ASK_TOTAL_PER_MINUTE, 20),
      perDay: count(process.env.ASK_TOTAL_PER_DAY, 300),
    }),
  };
  const { AMPLIFY_BACKEND_URL: url, AMPLIFY_BACKEND_PUBLISHABLE_KEY: key } = process.env;
  createServer(app(env, fetch, url && key ? accounts(url, key) : undefined)).listen(Number(process.env.PORT), process.env.HOST ?? '0.0.0.0');
}
