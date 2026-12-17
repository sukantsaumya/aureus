/** Two languages: English at /, Hindi under /hi. Every page exists in both. */
export type Lang = 'en' | 'hi';

export const langOf = (path: string): Lang => (/^\/hi(\/|$)/.test(path) ? 'hi' : 'en');

/** The English path for any page: /hi/start → /start, /hi → /. */
export const enPath = (path: string) => path.replace(/^\/hi(?=\/|$)/, '') || '/';

/** A site path in the given language: href('hi', '/start') → /hi/start. Anchors and external links pass through. */
export function href(lang: Lang, path: string): string {
  if (lang === 'en' || !path.startsWith('/')) return path;
  const [p, hash = ''] = path.split('#');
  const base = enPath(p);
  return `${base === '/' ? '/hi' : `/hi${base}`}${hash ? `#${hash}` : ''}`;
}

/** The same page in the other language. */
export const otherLang = (lang: Lang): Lang => (lang === 'en' ? 'hi' : 'en');
