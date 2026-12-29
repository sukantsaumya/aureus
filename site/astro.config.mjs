import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import lockdown from './scripts/lockdown.mjs';

export default defineConfig({
  // The one public address: canonical links, link previews, the sitemap and robots.txt are all built from it.
  site: 'https://aureus.sukantsaumya.tech',
  integrations: [react(), lockdown()],
  trailingSlash: 'ignore',
  // Where accounts live. Both values are public: each table's own rules decide who can read what. Without them
  // (a build with no backend) the portfolio page still works, but nothing can be saved.
  vite: {
    define: {
      'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
      'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
    },
  },
});
