import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import blogAdmin from './src/admin/integration.mjs';
import { site } from './src/site.config';

export default defineConfig({
  site: site.url,
  output: 'static',
  integrations: [sitemap(), blogAdmin()],
  server: {
    port: 4321,
  },
});

