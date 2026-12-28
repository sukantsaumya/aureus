import type { APIRoute } from 'astro';
import news from '../../public/data/news.json';
import { bondsData } from '../lib/bonds';
import { india } from '../lib/data';
import { href, type Lang } from '../lib/i18n';
import { MAIN_PAGES } from '../lib/seo';

// The day a page's own figures last changed. Pages that are mostly text have no date rather than a made-up one.
const day = (iso: string) => iso.slice(0, 10);
const changed: Record<string, string> = {
  '/': day(india.generated_at),
  '/india': day(india.generated_at),
  '/india/news': day(news.generated_at),
  '/india/bonds': day(bondsData.generated_at),
};

/** Every page in both languages. The 404 page and the dev-only component sheet are left out. */
export const GET: APIRoute = ({ site }) => {
  const pages = [...MAIN_PAGES.map((path) => ({ path, on: changed[path] })), ...bondsData.bonds.map((b) => ({ path: `/india/bonds/${b.isin}`, on: day(bondsData.generated_at) }))];
  const urls = (['en', 'hi'] as Lang[]).flatMap((lang) =>
    pages.map(({ path, on }) => `<url><loc>${new URL(href(lang, path), site)}</loc>${on ? `<lastmod>${on}</lastmod>` : ''}</url>`),
  );
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml' },
  });
};
