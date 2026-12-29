import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { app, count, minuteLimiter, sharedLimiter, siteAssets, visitor } from '../../aws/server';
import type { Env } from '../../worker/index';
import india from '../../public/data/india.json';
import news from '../../public/data/news.json';

const fake = (async (url: string | URL | Request) => {
  const u = String(url instanceof Request ? url.url : url);
  if (u.includes('generativelanguage')) {
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: 'A T-bill is a short loan.', links: ['/start'] }) }] } }] }));
  }
  return new Response(JSON.stringify(u.includes('news') ? news : india));
}) as unknown as typeof fetch;

let server: Server | undefined;
afterEach(() => server?.close());

async function start(env: Env) {
  server = createServer(app(env, fake));
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
}
// What Amplify sends: whatever the browser put there, then the visitor's address, then three proxies.
const PROXIES = '10.0.0.1, 10.0.0.2, 10.0.0.3';
const ask = (base: string, ip = '203.0.113.7', extra: Record<string, string> = {}) =>
  fetch(`${base}/api/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, ${PROXIES}`, 'x-forwarded-host': 'aureus.example', ...extra },
    body: JSON.stringify({ question: 'what is a T-bill?', lang: 'en' }),
  });

describe('Amplify Node.js server for /api/ask', () => {
  it('answers through the same ask() as the Worker', async () => {
    const base = await start({ ASSETS: siteAssets(fake), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm' });
    const r = await ask(base);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ text: 'A T-bill is a short loan.', links: [{ href: '/start', label: 'Start here guide' }] });
  });

  it('limits each visitor IP per minute', async () => {
    const base = await start({ ASSETS: siteAssets(fake), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', ASK_LIMIT: minuteLimiter(2) });
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await ask(base)).status);
    codes.push((await ask(base, '198.51.100.1')).status); // another visitor is unaffected
    expect(codes).toEqual([200, 200, 429, 200]);
  });

  it('resets the limit each minute', async () => {
    let t = 0;
    const l = minuteLimiter(1, () => t);
    expect((await l.limit({ key: 'a' })).success).toBe(true);
    expect((await l.limit({ key: 'a' })).success).toBe(false);
    t += 60_000;
    expect((await l.limit({ key: 'a' })).success).toBe(true);
  });

  it('is 503 without a key, 404 off /api/ask', async () => {
    const base = await start({ ASSETS: siteAssets(fake) });
    expect((await ask(base)).status).toBe(503);
    expect((await fetch(`${base}/api/other`)).status).toBe(404);
  });

  it('counts by the address Amplify adds, not by earlier entries', async () => {
    const base = await start({ ASSETS: siteAssets(fake), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', ASK_LIMIT: minuteLimiter(2) });
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await ask(base, `198.51.100.${i}, 203.0.113.7`, { 'cf-connecting-ip': `192.0.2.${i}` })).status);
    expect(codes).toEqual([200, 200, 429, 429]);
  });

  it('finds the visitor address', () => {
    const of = (xff?: string) => visitor({ headers: { 'x-forwarded-for': xff }, socket: { remoteAddress: '127.0.0.1' } } as never);
    expect(of(`203.0.113.7, ${PROXIES}`)).toBe('203.0.113.7');
    expect(of(`1.1.1.1, 2.2.2.2, 203.0.113.7, ${PROXIES}`)).toBe('203.0.113.7');
    expect(of('1.1.1.1')).toBe('127.0.0.1'); // not the shape Amplify sends
    expect(of()).toBe('127.0.0.1');
    expect(of(`2001:db8:0:7:1:2:3:4, ${PROXIES}`)).toBe('2001:db8:0:7');
    expect(of(`2001:db8:0:7::9, ${PROXIES}`)).toBe('2001:db8:0:7');
    expect(of(`2001:db8::9, ${PROXIES}`)).toBe('2001:db8:0:0');
    expect(of(`::1, ${PROXIES}`)).toBe('0:0:0:0');
  });

  it('limits all visitors together per minute and per day', async () => {
    let t = 0;
    const l = minuteLimiter(10, () => t, { perMinute: 3, perDay: 5 });
    const tryFive = async () => {
      let ok = 0;
      for (let i = 0; i < 5; i++) if ((await l.limit({ key: `${t}-${i}` })).success) ok++;
      return ok;
    };
    expect(await tryFive()).toBe(3);
    t += 60_000;
    expect(await tryFive()).toBe(2); // the day's total is used up
    t += 60_000;
    expect(await tryFive()).toBe(0);
    t = 86_400_000;
    expect(await tryFive()).toBe(3);
  });

  it('answers slow-down when the total is reached', async () => {
    const base = await start({ ASSETS: siteAssets(fake), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', ASK_LIMIT: minuteLimiter(10, Date.now, { perMinute: 100, perDay: 1 }) });
    expect((await ask(base, '198.51.100.1')).status).toBe(200);
    const r = await ask(base, '198.51.100.2');
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: 'slow-down' });
  });

  it('shares the total between servers, and allows only a little when the database is down', async () => {
    let left = 3;
    const take = async () => left-- > 0;
    const one = sharedLimiter(minuteLimiter(10), take, minuteLimiter(10));
    const two = sharedLimiter(minuteLimiter(10), take, minuteLimiter(10));
    const got = [];
    for (const l of [one, two, one, two]) got.push((await l.limit({ key: 'a' })).success);
    expect(got).toEqual([true, true, true, false]);
    let asked = 0;
    const down = sharedLimiter(minuteLimiter(3), async () => { asked++; throw new Error('down'); }, minuteLimiter(10, Date.now, { perMinute: 2, perDay: 2 }));
    const alone = [];
    for (let i = 0; i < 5; i++) alone.push((await down.limit({ key: 'a' })).success);
    expect(alone).toEqual([true, true, false, false, false]);
    expect(asked).toBe(3); // a visitor over their own limit never reaches the database
  });

  it('limits account deletion before the database is asked', async () => {
    let asked = 0;
    server = createServer(app({ ASSETS: siteAssets(fake) }, fake, { whoIs: async () => { asked++; return null; }, remove: async () => true }));
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(server!.address() as AddressInfo).port}/api/delete-account`;
    const codes = [];
    for (let i = 0; i < 7; i++) codes.push((await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer made-up' }, body: '{}' })).status);
    expect(codes).toEqual([401, 401, 401, 401, 401, 429, 429]);
    expect(asked).toBe(5);
  });

  it('keeps the default for a limit that is not a whole number', () => {
    expect([count(undefined, 10), count('', 10), count('ten', 10), count('-1', 10), count('0', 10), count('25', 10)]).toEqual([10, 10, 10, 10, 0, 25]);
  });

  it('caches site data and always fetches it from the same site', async () => {
    const seen: string[] = [];
    const options: (RequestInit | undefined)[] = [];
    const counting = (async (url: string, init?: RequestInit) => {
      seen.push(url);
      options.push(init);
      return fake(url);
    }) as unknown as typeof fetch;
    const base = await start({ ASSETS: siteAssets(counting), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm' });
    for (const host of ['aureus.example', 'other.example']) {
      expect((await ask(base, undefined, { 'x-forwarded-host': host })).status).toBe(200);
    }
    expect(seen.sort()).toEqual(['https://aureus.amplify.app/data/india.json', 'https://aureus.amplify.app/data/news.json']);
    expect(options.every((o) => o?.redirect === 'error')).toBe(true);
  });

  it('answers odd requests plainly, without asking the AI', async () => {
    let asked = 0;
    const counting = (async (url: string) => (String(url).includes('generativelanguage') && asked++, fake(url))) as unknown as typeof fetch;
    server = createServer(app({ ASSETS: siteAssets(fake), GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm' }, counting));
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(server!.address() as AddressInfo).port}/api/ask`;
    const q = JSON.stringify({ question: 'hi' });
    const send = async (body: string, headers: Record<string, string> = {}) => {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
      return [r.status, ((await r.json()) as { error?: string }).error];
    };
    expect(await send('null')).toEqual([400, 'bad-json']);
    expect(await send('7')).toEqual([400, 'bad-json']);
    expect(await send('[]')).toEqual([400, 'empty']);
    expect(await send('{')).toEqual([400, 'bad-json']);
    expect(await send('{"question":{"a":1}}')).toEqual([400, 'empty']);
    expect(await send(JSON.stringify({ question: 'x'.repeat(200_000) }))).toEqual([413, 'too-big']);
    expect(await send(q, { 'content-type': 'text/plain' })).toEqual([415, 'not-json']);
    expect(await send(q, { 'sec-fetch-site': 'cross-site' })).toEqual([403, 'other-site']);
    expect((await fetch(url, { method: 'OPTIONS' })).status).toBe(405);
    expect((await fetch(url)).status).toBe(405);
    expect(asked).toBe(0);
    expect(await send(q, { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json; charset=utf-8' })).toEqual([200, undefined]);
    expect(asked).toBe(1);
  });

  it('can read site data from a local copy', async () => {
    const seen: string[] = [];
    const counting = (async (url: string) => (seen.push(url), fake(url))) as unknown as typeof fetch;
    await siteAssets(counting, 1000, 'http://localhost:4321').fetch('https://aureus.example/data/india.json');
    expect(seen).toEqual(['http://localhost:4321/data/india.json']);
  });
});

describe('deleting an account', () => {
  it('deletes only the account that is signed in', async () => {
    const removed: string[] = [];
    const who = { whoIs: async (t: string) => (t === 'good' ? 'user-1' : null), remove: async (id: string) => (removed.push(id), true) };
    const s = createServer(app({} as never, fetch, who));
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/delete-account`;
    const post = (headers: Record<string, string>) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{"userId":"user-2"}' }).then((r) => r.status);
    try {
      expect(await post({})).toBe(401);
      expect(await post({ authorization: 'Bearer bad' })).toBe(401);
      expect(await post({ authorization: 'Bearer good', 'sec-fetch-site': 'cross-site' })).toBe(403);
      expect(removed).toEqual([]);
      expect(await post({ authorization: 'Bearer good' })).toBe(200);
      expect(removed).toEqual(['user-1']);
    } finally {
      s.close();
    }
  });
});
