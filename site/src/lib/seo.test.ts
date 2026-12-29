import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Lang } from './i18n';
import { CARDS, MAIN_PAGES, cardFor, parents } from './seo';

const root = new URL('../../', import.meta.url);
/** Site paths of the plain pages in a folder of src/pages: no 404, no [parameter] pages, no other language. */
const pagesIn = (dir: string) =>
  readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.astro') && !/\[|^404/.test(f) && !(dir === 'src/pages/' && f.startsWith('hi/')))
    .map((f) => `/${f.replace(/\.astro$/, '').replace(/(^|\/)index$/, '')}`)
    .sort();

describe('search and sharing', () => {
  it('lists every page, in both languages', () => {
    expect(pagesIn('src/pages/')).toEqual([...MAIN_PAGES].sort());
    expect(pagesIn('src/pages/hi/')).toEqual([...MAIN_PAGES].sort());
  });

  it('has a sharing image for every page', () => {
    for (const path of [...MAIN_PAGES, '/india/bonds/IN0020020106'])
      for (const lang of ['en', 'hi'] as Lang[]) expect(existsSync(new URL(`public${cardFor(path, lang).image}`, root)), `${path} ${lang}`).toBe(true);
    for (const path of Object.keys(CARDS)) expect(MAIN_PAGES).toContain(path);
  });

  it('places pages under the right parent', () => {
    const names = (p: string) => parents(p, 'en').map((x) => x.path);
    expect(names('/')).toEqual([]);
    expect(names('/india')).toEqual(['/']);
    expect(names('/india/news')).toEqual(['/', '/india']);
    expect(names('/india/bonds/IN0020020106')).toEqual(['/', '/india/bonds']);
    expect(names('/india/park-money')).toEqual(['/']);
    expect(names('/india/etfs')).toEqual(['/']);
    expect(names('/india/etfs/list')).toEqual(['/', '/india/etfs']);
  });
});
