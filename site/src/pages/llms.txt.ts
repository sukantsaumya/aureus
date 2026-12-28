import type { APIRoute } from 'astro';
import { bondsData } from '../lib/bonds';
import { india } from '../lib/data';
import { CONTACT_URL, NAV, SOURCE_URL } from '../lib/i18n';

/** A short plain-text description of the site for AI tools (llmstxt.org). */
export const GET: APIRoute = ({ site }) => {
  const link = (name: string, path: string, note: string) => `- [${name}](${new URL(path, site)}): ${note}`;
  const sources = [...Object.values(india.sources), bondsData.source];
  return new Response(`# Aureus

> A free website that explains Indian government bonds, Treasury bills and gold to beginners, in English and Hindi.

Rates and prices come from public sources and are normally updated once a day. Each page shows the date of its figures; quote that date with any number. Calculator results are estimates. The question helper's AI answers and the news explanations are written by an AI model. Aureus is a learning tool, not investment or tax advice.

Every page also exists in Hindi: put /hi in front of its path, for example ${new URL('/hi/start', site)}.

## Pages

${NAV.flatMap((s) => s.pages).map((p) => link(p.label.en, p.path, p.note.en)).join('\n')}

Each bond in the directory has its own page at ${new URL('/india/bonds/', site)} followed by its ISIN.

## Data sources

${sources.map((s) => `- [${s.name}](${s.url})`).join('\n')}

## About

${link('Privacy', '/privacy', 'what the site does with visitor data')}
${link('Terms', '/terms', 'what the figures and AI answers can and cannot be used for')}
- [Source code and methods](${SOURCE_URL})
- [Contact](${CONTACT_URL})
`);
};
