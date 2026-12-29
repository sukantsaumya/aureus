import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import lockdown from './scripts/lockdown.mjs';

export default defineConfig({
  // The one public address: canonical links, link previews, the sitemap and robots.txt are all built from it.
  site: 'https://aureus.amplify.app',
  integrations: [react(), lockdown()],
  trailingSlash: 'ignore',
});
