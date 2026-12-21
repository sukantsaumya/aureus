import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { app, minuteLimiter, siteAssets } from '../../aws/server';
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
const ask = (base: string, ip = '203.0.113.7') =>
  fetch(`${base}/api/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1`, 'x-forwarded-host': 'aureus.example' },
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

  it('caches site data and fetches it from the site the visitor is on', async () => {
    const seen: string[] = [];
    const counting = (async (url: string) => {
      seen.push(url);
      return fake(url);
    }) as unknown as typeof fetch;
    const assets = siteAssets(counting);
    await assets.fetch('https://aureus.example/data/india.json');
    await assets.fetch(new Request('https://aureus.example/data/india.json'));
    expect(seen).toEqual(['https://aureus.example/data/india.json']);
  });
});
