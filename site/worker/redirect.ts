/**
 * The old Cloudflare address (bondsexplained.14saumya2004.workers.dev) now only redirects: the site
 * moved to AWS Amplify, at its own address. Every path and query string goes to the same place on the new site, so old
 * links and shares keep working.
 */
export const NEW_SITE = 'https://aureus.sukantsaumya.tech';

export function redirect(request: Request): Response {
  const url = new URL(request.url);
  return new Response(null, {
    status: 301,
    headers: { location: `${NEW_SITE}${url.pathname}${url.search}`, 'cache-control': 'public, max-age=86400' },
  });
}

export default { fetch: async (request: Request) => redirect(request) };
