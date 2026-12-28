/**
 * How the news page orders its stories. The feed changes through the day, so nothing here is hand-picked:
 * every choice comes from fields the pipeline already writes into news.json.
 */
import type { Point } from './data';

export interface NewsItem {
  id: string;
  kind: 'official' | 'news';
  feed: string;
  title: string;
  url: string;
  publisher: string;
  published: string;
  summary: string;
  claim: { subject: string; yields: 'up' | 'down' | 'flat'; forecast?: boolean } | null;
  check: { date: string; prev_date: string; change_bp: number; verdict: 'matches' | 'small' | 'differs'; text: string } | null;
  flag: string | null;
  ai: {
    category: string;
    what_happened: string;
    why_it_matters: string;
    bond_effect: 'prices_up' | 'prices_down' | 'mixed' | 'unclear' | 'none';
    affected: string[];
    misreading: string;
  } | null;
}

/** One story, with near-identical headlines from other publishers folded under it. */
export interface Story {
  item: NewsItem;
  similar: NewsItem[];
}

export type Topic = 'moves' | 'rates' | 'sales' | 'gold' | 'rbi';
export const TOPICS: Topic[] = ['moves', 'rates', 'sales', 'gold', 'rbi'];

export function topic(i: NewsItem): Topic {
  if (i.kind === 'official') return 'rbi';
  if (/\bsgb\b|gold bond/i.test(i.title) || i.ai?.category === 'gold_bonds') return 'gold';
  if (i.claim || i.ai?.category === 'market_moves') return 'moves';
  if (i.ai?.category === 'auction') return 'sales';
  return 'rates';
}

export type Effect = 'up' | 'down' | 'mixed' | null;

/** What the story says happened to prices of bonds people already hold; null when it doesn't say. A forecast hasn't happened. */
export function effect(i: NewsItem): Effect {
  if (i.claim && !i.claim.forecast && i.claim.yields !== 'flat') return i.claim.yields === 'up' ? 'down' : 'up';
  const e = i.ai?.bond_effect;
  return e === 'prices_up' ? 'up' : e === 'prices_down' ? 'down' : e === 'mixed' ? 'mixed' : null;
}

/* ---------- near-identical headlines ---------- */

const SMALL = new Set('a an the of to in on as and or for by at from with amid is are be has have its it s india indian bond bonds'.split(' '));

export function titleWords(title: string): Set<string> {
  const s = title.toLowerCase().replace(/treasury bills?|t-bills?/g, 'tbill').replace(/[’']s\b/g, '').replace(/[^a-z0-9.%]+/g, ' ');
  return new Set(s.split(' ').filter((w) => w && !SMALL.has(w)).map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)));
}

const DAY = 86_400_000;
const at = (i: NewsItem) => Date.parse(i.published);

/** At least half of all the words in the two headlines are shared, and they are no more than two days apart. */
export function sameHeadline(a: NewsItem, b: NewsItem): boolean {
  if (a.kind === 'official' || b.kind === 'official' || Math.abs(at(a) - at(b)) > 2 * DAY) return false;
  const x = titleWords(a.title);
  const y = titleWords(b.title);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared >= 3 && shared / (x.size + y.size - shared) >= 0.5;
}

const direction = (i: NewsItem) => (effect(i) === 'up' || effect(i) === 'down' ? 1 : 0);

/** Which of several stories to prefer: a clear effect on prices, then a check against closing yields, then the newest. */
const better = (a: NewsItem, b: NewsItem) => direction(b) - direction(a) || +!!b.check - +!!a.check || at(b) - at(a);

export function fold(items: NewsItem[]): Story[] {
  const groups: NewsItem[][] = [];
  for (const i of items) {
    const hits = groups.filter((g) => g.some((o) => sameHeadline(i, o)));
    if (!hits.length) groups.push([i]);
    else {
      hits[0].push(i);
      for (const g of hits.slice(1)) hits[0].push(...groups.splice(groups.indexOf(g), 1)[0]);
    }
  }
  return groups
    .map((g) => {
      // A headline with a date warning never speaks for the group if another one can.
      const [item, ...similar] = [...g].sort((a, b) => +!!a.flag - +!!b.flag || better(a, b));
      return { item, similar: similar.sort((a, b) => at(b) - at(a)) };
    })
    .sort((a, b) => at(b.item) - at(a.item));
}

/* ---------- the lead stories ---------- */

/**
 * Up to three stories, ranked by:
 *  1. it says which way prices of existing bonds are pushed;
 *  2. more publishers ran a near-identical headline;
 *  3. its headline was checked against closing yields;
 *  4. it is newer.
 * The best story of each topic comes first, so three reports of one market day don't take every place; a second story
 * from a topic is used only to fill an empty place. Left out: stories more than four days older than the newest one,
 * stories with a date warning, stories with nothing to explain (no AI explanation and no claim about yields), and
 * routine RBI releases that give no direction.
 */
export function pickLeads(stories: Story[], max = 3): Story[] {
  const newest = Math.max(...stories.map((s) => at(s.item)));
  const ranked = stories
    .filter(({ item: i }) => !i.flag && (i.ai || i.claim) && newest - at(i) <= 4 * DAY && (i.kind === 'news' || direction(i)))
    .sort((a, b) => direction(b.item) - direction(a.item) || b.similar.length - a.similar.length || +!!b.item.check - +!!a.item.check || at(b.item) - at(a.item));
  const seen = new Set<Topic>();
  const best = ranked.filter((s) => !seen.has(topic(s.item)) && seen.add(topic(s.item)));
  return [...best, ...ranked.filter((s) => !best.includes(s))].slice(0, max);
}

/* ---------- the week's move ---------- */

/** The 10-year yield's change from the close a week before the latest one (or the first close we have) to the latest. */
export function weekMove(history: Point[]): { from: Point; to: Point; bp: number } | null {
  if (history.length < 2) return null;
  const to = history[history.length - 1];
  const weekAgo = new Date(Date.parse(to[0]) - 7 * DAY).toISOString().slice(0, 10);
  const from = [...history].reverse().find((p) => p[0] <= weekAgo) ?? history[0];
  return { from, to, bp: (to[1] - from[1]) * 100 };
}
