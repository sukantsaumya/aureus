/**
 * Runs after `astro build`, on the finished files in dist/:
 *
 * - Gives every page a content security policy: scripts run only from this site, from the visit counter
 *   (layouts/Base.astro), or if they are one of the page's own inline scripts, listed by hash. The hashes
 *   come from the built page itself, so they can't go out of date. Inline styles are allowed; the pages use many.
 * - Leaves out data/bonds.json, which only the build reads.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const HEAD = /<meta charset="utf-8"\s*\/?>/i;

/** `html` with its policy placed first in the head, where it covers everything after it. */
export function withPolicy(html, backend = process.env.AMPLIFY_BACKEND_URL) {
  const hashes = new Set();
  for (const [, attrs, code] of html.matchAll(SCRIPT)) {
    if (/\ssrc=/i.test(attrs) || /application\/ld\+json/i.test(attrs)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
  const policy = [
    "default-src 'self'",
    ["script-src 'self' https://static.cloudflareinsights.com", ...hashes].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    ["connect-src 'self' https://cloudflareinsights.com", ...(backend ? [new URL(backend).origin] : [])].join(' '), // accounts live on their own host
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  if (!HEAD.test(html)) throw new Error('no <meta charset> to put the policy after');
  return html.replace(HEAD, (m) => `${m}<meta http-equiv="Content-Security-Policy" content="${policy}">`);
}

export default function lockdown() {
  return {
    name: 'lockdown',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const pages = (await readdir(root, { recursive: true })).filter((f) => f.endsWith('.html'));
        for (const page of pages) {
          const file = join(root, page);
          await writeFile(file, withPolicy(await readFile(file, 'utf8')));
        }
        await rm(join(root, 'data/bonds.json'), { force: true });
        logger.info(`content security policy added to ${pages.length} pages`);
      },
    },
  };
}
