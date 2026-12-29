import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deliver, letter, MAIL_HEAD, type Post } from './alertMail';
import type { PortfolioData } from './portfolio';

const due = [1, 2, 3, 4].map((id) => ({ id }));
function box(over: Partial<Post<{ id: number }>> = {}) {
  const log: string[] = [];
  const post: Post<{ id: number }> = {
    address: async (a) => `${a.id}@x`,
    claim: async (a) => (log.push(`claim ${a.id}`), true),
    release: async (a) => void log.push(`release ${a.id}`),
    send: async (_, a) => void log.push(`send ${a.id}`),
    ...over,
  };
  return { log, post };
}
const quiet = () => {};

describe('sending alerts', () => {
  it('marks each one before it goes', async () => {
    const { log, post } = box();
    expect(await deliver(due.slice(0, 1), 10, post, quiet)).toEqual({ sent: 1, failed: 0, waiting: 0 });
    expect(log).toEqual(['claim 1', 'send 1']);
  });

  it('stops at the daily limit and leaves the rest unmarked', async () => {
    const { log, post } = box();
    expect(await deliver(due, 2, post, quiet)).toEqual({ sent: 2, failed: 0, waiting: 2 });
    expect(log).toEqual(['claim 1', 'send 1', 'claim 2', 'send 2']);
    expect(await deliver(due, 0, post, quiet)).toEqual({ sent: 0, failed: 0, waiting: 4 });
  });

  it('unmarks one the mail server refuses, and carries on', async () => {
    const { log, post } = box({ send: async (_, a) => { if (a.id === 1) throw new Error('no'); } });
    expect(await deliver(due.slice(0, 2), 10, post, quiet)).toEqual({ sent: 1, failed: 1, waiting: 0 });
    expect(log).toEqual(['claim 1', 'release 1', 'claim 2']);
  });

  it('never emails an unconfirmed address, or an alert that is already sent or gone', async () => {
    const { log, post } = box({ address: async (a) => (a.id === 1 ? null : 'a@x'), claim: async (a) => a.id !== 2 });
    expect(await deliver(due.slice(0, 2), 10, post, quiet)).toEqual({ sent: 0, failed: 0, waiting: 0 });
    expect(log).toEqual([]);
  });
});

describe('the email itself', () => {
  const name = `GS <b>7%</b> & "Co's" 2035`;
  const data = { asof: '2026-12-29', bonds: [{ isin: 'IN1', en: name, hi: name, price: 101.5 }], yield10y: 6.61, gold: 13000 } as unknown as PortfolioData;
  const gold = { what: 'gold', isin: null, direction: 'above', level: 12900 } as const;
  const unescape = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

  it.each(['en', 'hi'] as const)('says the same in HTML as in plain text (%s)', (lang) => {
    const { text, html } = letter({ ...gold, lang }, data);
    const words = [...html.matchAll(/<p [^>]*>(.*?)<\/p>/g)].map((m) => unescape(m[1].replace(/<[^>]+>/g, '')));
    expect(words.join('\n\n') + '\n').toBe(text);
    expect(text).toContain('13,000');
    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(MAIL_HEAD);
    expect(html).toMatch(/<a href="(https:\/\/aureus\.sukantsaumya\.tech\/[^"]*)"[^>]*>\1<\/a>/);
  });

  it('escapes what it inserts', () => {
    const { text, html } = letter({ what: 'bond', isin: 'IN1', direction: 'below', level: 102, lang: 'en' }, data);
    expect(text).toContain(name);
    expect(html).not.toContain('<b>');
    expect(html).toContain('GS &#60;b&#62;7%&#60;/b&#62; &#38; &#34;Co&#39;s&#34; 2035');
  });

  it.each(['verification.html', 'verification.hi.html'])('has the same top as %s', (file) => {
    expect(readFileSync(`email-templates/${file}`, 'utf8')).toContain(MAIL_HEAD);
  });
});
