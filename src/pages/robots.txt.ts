import type { APIRoute } from 'astro';
import { SITE } from '@lib/data';

export const GET: APIRoute = () => {
  const indexable = process.env.INDEXABLE !== 'false';
  const body = indexable
    ? `User-agent: *\nAllow: /\nSitemap: ${SITE.siteUrl}/sitemap.xml\n`
    : `User-agent: *\nAllow: /\n# Preview mode uses <meta name="robots" content="noindex, nofollow"> instead of blocking crawl via robots.txt.\nSitemap: ${SITE.siteUrl}/sitemap.xml\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
