import { describe, expect, it } from 'vitest';
import { ETFS, GROUPS, HOUSES, KINDS, countOf, find, premium } from './etfList';

const names = (...a: Parameters<typeof find>) => find(...a).flatMap((g) => g.etfs.map((e) => e.name));

describe('the ETF directory', () => {
  it('has one secure link per fund and no repeats', () => {
    for (const e of ETFS) expect(e.url, e.name).toMatch(/^https:\/\//);
    expect(new Set(ETFS.map((e) => e.url)).size).toBe(ETFS.length);
    expect(new Set(ETFS.map((e) => e.name)).size).toBe(ETFS.length);
  });

  it('is in group order, then A to Z, so no fund is placed above another by choice', () => {
    const at = (id: string) => GROUPS.findIndex((g) => g.id === id);
    const sorted = [...ETFS].sort((a, b) => at(a.group) - at(b.group) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
    expect(ETFS.map((e) => e.name)).toEqual(sorted.map((e) => e.name));
  });

  it('names the index of every fund except gold and silver', () => {
    for (const e of ETFS) expect(Boolean(e.follows), e.name).toBe(!['gold', 'silver'].includes(e.group));
  });

  it('uses every group and fund house, and counts add up', () => {
    for (const g of GROUPS) expect(ETFS.some((e) => e.group === g.id), g.id).toBe(true);
    for (const h of Object.keys(HOUSES)) expect(ETFS.some((e) => e.house === h), h).toBe(true);
    expect(KINDS.reduce((n, k) => n + countOf(k.id), 0)).toBe(ETFS.length);
  });

  it('finds funds by name, house, plain word and Hindi, ignoring hyphens and spaces', () => {
    expect(names('', 'all', 'all')).toHaveLength(ETFS.length);
    expect(names('sbi gold', 'all', 'all')).toEqual(['SBI Gold ETF']);
    expect(names('gsec', 'all', 'uti')).toEqual(names('G-Sec', 'bonds', 'uti'));
    expect(names('सोना', 'all', 'all')).toEqual(names('', 'gold', 'all'));
    expect(names('liquid', 'all', 'all')).toEqual(names('', 'cash', 'all'));
    for (const q of ['nifty 50', 'nifty50']) for (const n of names(q, 'all', 'all')) expect(n).toMatch(/\b50\b/);
    expect(names('nifty50', 'all', 'all')).toEqual(names('', 'all', 'all').filter((n) => n.includes('Nifty 50 ')));
    expect(names('no such fund', 'all', 'all')).toEqual([]);
  });
});

describe('premium', () => {
  it('compares the price with the value', () => {
    expect(premium(102, 100)).toBeCloseTo(2);
    expect(premium(98, 100)).toBeCloseTo(-2);
    expect(premium(100, 100)).toBe(0);
  });
  it('needs two real amounts', () => {
    for (const [p, v] of [[0, 100], [100, 0], [NaN, 100], [100, NaN], [-1, 100]]) expect(premium(p, v)).toBeNull();
  });
});
