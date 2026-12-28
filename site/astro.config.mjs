import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  // The one public address: canonical links, link previews, the sitemap and robots.txt are all built from it.
  site: 'https://aureus.amplify.app',
  integrations: [react()],
  trailingSlash: 'ignore',
});
