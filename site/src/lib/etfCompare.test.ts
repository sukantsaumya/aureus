import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTS, FORECASTS, KINDS, METAL_YEARS, RATE_RISE_FALL, bondValue, dragOver, metalFall, metalWait, missBy } from './etfCompare';
import { SOURCES, cite, sourceNumber } from './etfSources';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('sums on the ETF comparison page', () => {
  it('values a bond at the rate the market asks for', () => {
    expect(bondValue(7, 7, 10)).toBeCloseTo(100, 8);
    expect(bondValue(7, 8, 10)).toBeCloseTo(93.2048, 3); // 3.5 × 13.59033 + 100 / 1.04^20
    expect(bondValue(7, 0, 10)).toBeCloseTo(170, 8);
    expect(RATE_RISE_FALL.toFixed(0)).toBe('-7');
  });
  it('works out how long metal took to pass its old high', () => {
    expect([metalWait('gold'), metalWait('silver')]).toEqual([6, 8]);
    expect(metalFall('gold')).toBeCloseTo(-12.03, 1);
    expect(metalFall('silver')).toBeCloseTo(-36.95, 1);
    for (const m of Object.values(METAL_YEARS)) expect(m.back[1]).toBeGreaterThan(m.high[1]);
  });
  it('takes the same share for costs, whatever the return', () => {
    expect(dragOver(1, 20)).toBeCloseTo(18.21, 2);
    for (const r of [0.9, 1.05, 1.12]) expect((1 - (r * 0.99) ** 20 / r ** 20) * 100).toBeCloseTo(dragOver(1, 20), 8);
    expect(dragOver(0, 20)).toBe(0);
  });
  it('measures how far a forecast was out', () => {
    expect(FORECASTS.map((f) => Math.round(missBy(f)))).toEqual([48, 29, 33, 71]);
  });
});

describe('sources', () => {
  const copy = read('./etfCompare.ts') + read('../views/EtfCompare.astro');
  const cited = new Set([...copy.matchAll(/\[\[([\w,]+)\]\]/g)].flatMap((m) => m[1].split(',')).filter((id) => id !== 'id'));

  it('knows every cited source, and lists none that is not cited', () => {
    expect([...cited].sort()).toEqual(SOURCES.map((s) => s.id).sort());
  });
  it('cites the same sources in both languages', () => {
    const ids = (s: string) => [...s.matchAll(/\[\[([\w,]+)\]\]/g)].map((m) => m[1]);
    for (const k of KINDS) for (const f of FACTS) expect(ids(k.facts[f].hi), `${k.id} ${f}`).toEqual(ids(k.facts[f].en));
  });
  it('turns a marker into numbered links', () => {
    expect(cite('A fact. [[tax]]', 'en')).toBe(`A fact.<sup class="ec-cite"><a href="#source-tax" aria-label="Source ${sourceNumber('tax')}">${sourceNumber('tax')}</a></sup>`);
    expect(() => cite('x [[nope]]', 'en')).toThrow();
  });
});
