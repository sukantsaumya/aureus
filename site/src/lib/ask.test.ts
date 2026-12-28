import { describe, expect, it } from 'vitest';
import { ask, type Env } from '../../worker/index';
import india from '../../public/data/india.json';
import news from '../../public/data/news.json';
import { askAi, type AskBody } from './ask';

const body: AskBody = { question: 'what is a bond ladder', lang: 'en', page: '/', history: [] };
const reply = (status: number, data: unknown) => (async () => new Response(typeof data === 'string' ? data : JSON.stringify(data), { status })) as unknown as typeof fetch;
const hang = ((_: unknown, init: RequestInit) =>
  new Promise((_ok, fail) => init.signal!.addEventListener('abort', () => fail(new DOMException('aborted', 'AbortError'))))) as unknown as typeof fetch;

describe('askAi', () => {
  it('sends the agreed request', async () => {
    let sent: RequestInit | undefined;
    await askAi('/api/ask', body, undefined, (async (_: unknown, init: RequestInit) => ((sent = init), new Response('{"text":"x"}'))) as unknown as typeof fetch);
    expect(sent!.method).toBe('POST');
    expect(JSON.parse(sent!.body as string)).toEqual(body);
  });
  it('keeps the answer and only links to this site', async () => {
    const links = [{ href: '/start', label: 'Guide' }, { href: '//evil.example', label: 'a' }, { href: 'javascript:alert(1)', label: 'b' }, { href: '/\\evil', label: 'c' }, null];
    expect(await askAi('/x', body, undefined, reply(200, { text: 'Hello', links }))).toEqual({ ok: true, text: 'Hello', links: [{ href: '/start', label: 'Guide' }] });
  });
  it.each([
    [429, { error: 'slow-down' }, 'slow'],
    [503, { error: 'ai-off' }, 'off'],
    [503, { error: 'no-model' }, 'off'],
    [503, { error: 'upstream', status: 500 }, 'ai'],
    [503, { error: 'empty-answer' }, 'empty'],
    [500, { error: 'server' }, 'server'],
    [400, { error: 'bad-json' }, 'server'],
    [502, '<html>Bad gateway</html>', 'server'],
    [200, '<html>Not the API</html>', 'server'],
  ])('%i %o is "%s"', async (status, data, why) => {
    expect(await askAi('/x', body, undefined, reply(status, data))).toEqual({ ok: false, why });
  });
  it('tells no connection, a timeout and a cancel apart', async () => {
    expect(await askAi('/x', body, undefined, (async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch)).toEqual({ ok: false, why: 'network' });
    expect(await askAi('/x', body, undefined, hang, 5)).toEqual({ ok: false, why: 'timeout' });
    const stop = new AbortController();
    const p = askAi('/x', body, stop.signal, hang);
    stop.abort();
    expect(await p).toBeNull();
  });
});

describe('against the real server code, with a pretend AI', () => {
  const gemini = (text: string, status = 200) => (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status })) as unknown as typeof fetch;
  const env = (o: Partial<Env> = {}): Env => ({
    GEMINI_API_KEY: 'k',
    ASSETS: { fetch: async (r) => new Response(JSON.stringify((typeof r === 'string' ? r : r.url).includes('india') ? india : news)) },
    ...o,
  });
  const through = (e: Env, ai: typeof fetch) => askAi('/api/ask', body, undefined, ((url: string, init: RequestInit) => ask(new Request(`https://x.test${url}`, init), e, ai)) as unknown as typeof fetch);

  it('answers, and names each failure', async () => {
    expect(await through(env(), gemini('{"text":"A ladder is several bonds.","links":["/start"]}'))).toEqual({ ok: true, text: 'A ladder is several bonds.', links: [{ href: '/start', label: 'Start here guide' }] });
    expect(await through(env({ GEMINI_API_KEY: undefined }), gemini(''))).toEqual({ ok: false, why: 'off' });
    expect(await through(env({ ASK_LIMIT: { limit: async () => ({ success: false }) } }), gemini(''))).toEqual({ ok: false, why: 'slow' });
    expect(await through(env(), gemini('', 500))).toEqual({ ok: false, why: 'ai' });
    expect(await through(env(), gemini('{"text":""}'))).toEqual({ ok: false, why: 'empty' });
  });
});
