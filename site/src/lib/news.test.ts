import { describe, expect, it } from 'vitest';
import raw from '../../public/data/news.json';
import { effect, fold, pickLeads, sameHeadline, topic, weekMove, type NewsItem } from './news';

let n = 0;
const item = (title: string, o: Partial<NewsItem> = {}, ai: Partial<NonNullable<NewsItem['ai']>> | null = {}): NewsItem => ({
  id: String(n++), kind: 'news', feed: 'gnews', title, url: 'https://example.com', publisher: 'P', published: '2026-12-24T10:00+05:30', summary: '', claim: null, check: null, flag: null,
  ai: ai && { category: 'market_moves', what_happened: 'x', why_it_matters: '', bond_effect: 'unclear', affected: [], misreading: '', ...ai },
  ...o,
});

describe('near-identical headlines', () => {
  it('folds the same news, not merely similar news', () => {
    const a = item('RBI rejects 182 and 364-day Treasury bill bids amid liquidity deficit');
    expect(sameHeadline(a, item('RBI rejects 182 & 364-day T-bill bids amid a liquidity crunch'))).toBe(true);
    expect(sameHeadline(a, item('India cuts back bulk of treasury bill sale'))).toBe(false);
    expect(sameHeadline(item('India bonds climb as oil slide sparks bargain buying'), item('India bonds slip as oil spike sparks selling'))).toBe(false);
  });
  it('never folds RBI releases or stories days apart', () => {
    const t = 'Auction of State Government Securities results';
    expect(sameHeadline(item(t, { kind: 'official' }), item(t, { kind: 'official' }))).toBe(false);
    expect(sameHeadline(item(t), item(t, { published: '2026-12-20T10:00+05:30' }))).toBe(false);
  });
});

describe('lead stories', () => {
  it('puts a clear price effect first, one topic each, and leaves out flagged and routine ones', () => {
    const down = item('Bonds fall on oil', {}, { bond_effect: 'prices_down' });
    const down2 = item('Weekly loss for debt', { published: '2026-12-23T10:00+05:30' }, { bond_effect: 'prices_down' });
    const quiet = item('Inflation report due', {}, { category: 'inflation' });
    const flagged = item('Repo rate 6.5 percent', { flag: 'old' }, { category: 'rates_policy', bond_effect: 'prices_up' });
    const routine = item('VRR auction result', { kind: 'official' });
    const old = item('Long gone rally', { published: '2026-12-18T10:00+05:30' }, { category: 'auction', bond_effect: 'prices_up' });
    expect(pickLeads(fold([quiet, routine, down2, flagged, old, down])).map((s) => s.item.id)).toEqual([down.id, quiet.id, down2.id]);
  });
  it('copes with an empty feed', () => expect(pickLeads(fold([]))).toEqual([]));
  it("keeps every story in today's feed exactly once", () => {
    const items = raw.items as unknown as NewsItem[];
    const stories = fold(items);
    expect(stories.flatMap((s) => [s.item, ...s.similar]).map((i) => i.id).sort()).toEqual(items.map((i) => i.id).sort());
    for (const s of pickLeads(stories)) expect(stories).toContain(s);
  });
});

it('reads the effect on prices from the headline claim first, and ignores forecasts', () => {
  expect(effect(item('x', { claim: { subject: 'yields', yields: 'up' } }))).toBe('down');
  expect(effect(item('x', { claim: { subject: 'yields', yields: 'up', forecast: true } }))).toBeNull();
  expect(topic(item('SGB premature exit', {}, { category: 'other' }))).toBe('gold');
});

it('measures the week from the last close at least seven days back', () => {
  expect(weekMove([['2026-12-16', 7.2], ['2026-12-18', 7.24], ['2026-12-24', 7.25]])!.from[0]).toBe('2026-12-16');
  expect(weekMove([['2026-12-22', 7.2], ['2026-12-24', 7.25]])!.bp).toBeCloseTo(5);
  expect(weekMove([['2026-12-24', 7.25]])).toBeNull();
});
