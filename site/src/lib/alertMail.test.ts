import { describe, expect, it } from 'vitest';
import { deliver, type Post } from './alertMail';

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
