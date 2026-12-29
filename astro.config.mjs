import { defineConfig } from 'astro/config';

const outDir = process.env.ASTRO_OUT_DIR || 'dist';
const indexable = process.env.INDEXABLE !== 'false';
const promoEnabled = process.env.PROMO_ENABLED !== 'false';

export default defineConfig({
  site: 'https://jichangwatch.com',
  outDir,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  vite: {
    define: {
      __INDEXABLE__: JSON.stringify(indexable),
      __PROMO_ENABLED__: JSON.stringify(promoEnabled),
      __SITE_URL__: JSON.stringify('https://jichangwatch.com'),
    },
  },
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
