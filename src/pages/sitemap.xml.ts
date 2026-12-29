import type { APIRoute } from 'astro';
import { BRANDS, CLIENTS, EVENTS, NAV, SITE, formatDate } from '@lib/data';

export const GET: APIRoute = () => {
  const indexable = process.env.INDEXABLE !== 'false';
  const staticPages: Array<{ path: string; lastmod: string }> = [
    { path: '/', lastmod: SITE.lastBuildDate },
    { path: '/watch/', lastmod: SITE.baselineDate },
    { path: '/changes/', lastmod: SITE.baselineDate },
    { path: '/research/', lastmod: SITE.lastBuildDate },
    { path: '/research/billing-branches/', lastmod: SITE.baselineDate },
    { path: '/research/disclosure/', lastmod: SITE.baselineDate },
    { path: '/research/change-impact/', lastmod: SITE.baselineDate },
    { path: '/tools/', lastmod: SITE.lastBuildDate },
    { path: '/tools/change-check/', lastmod: SITE.lastBuildDate },
    { path: '/tools/plan-diff/', lastmod: SITE.lastBuildDate },
    { path: '/tools/renewal/', lastmod: SITE.lastBuildDate },
    { path: '/tools/cost/', lastmod: SITE.lastBuildDate },
    { path: '/tools/traffic/', lastmod: SITE.lastBuildDate },
    { path: '/tools/device-limit/', lastmod: SITE.lastBuildDate },
    { path: '/tools/client-check/', lastmod: SITE.lastBuildDate },
    { path: '/tools/diagnosis/', lastmod: SITE.lastBuildDate },
    { path: '/help/', lastmod: SITE.lastBuildDate },
    { path: '/help/website/', lastmod: SITE.lastBuildDate },
    { path: '/help/traffic/', lastmod: SITE.lastBuildDate },
    { path: '/help/recovery/', lastmod: SITE.lastBuildDate },
    { path: '/knowledge/', lastmod: SITE.lastBuildDate },
    { path: '/knowledge/vpn-vs-airport/', lastmod: SITE.lastBuildDate },
    { path: '/guides/how-to-verify-plan/', lastmod: SITE.lastBuildDate },
    { path: '/guides/how-to-choose/', lastmod: SITE.lastBuildDate },
    { path: '/guides/airport-price-change-checklist/', lastmod: SITE.lastBuildDate },
    { path: '/guides/first-time-airport-buying/', lastmod: SITE.lastBuildDate },
    { path: '/guides/airport-migration-guide/', lastmod: SITE.lastBuildDate },
    { path: '/knowledge/proxy-protocols/', lastmod: SITE.lastBuildDate },
    { path: '/research/monthly-pricing-audit/', lastmod: SITE.lastBuildDate },
    { path: '/recommend/stable/', lastmod: SITE.baselineDate },
    { path: '/recommend/value/', lastmod: SITE.baselineDate },
    { path: '/recommend/dedicated/', lastmod: SITE.baselineDate },
    { path: '/recommend/established/', lastmod: SITE.baselineDate },
    { path: '/recommend/multi-device/', lastmod: SITE.baselineDate },
    { path: '/prices/budget/', lastmod: SITE.baselineDate },
    { path: '/prices/annual/', lastmod: SITE.baselineDate },
    { path: '/prices/traffic-packs/', lastmod: SITE.baselineDate },
    { path: '/prices/high-data/', lastmod: SITE.baselineDate },
    { path: '/prices/ultra-low/', lastmod: SITE.lastBuildDate },
    { path: '/rankings/', lastmod: SITE.lastBuildDate },
    { path: '/changes/announcements/', lastmod: SITE.lastBuildDate },
    { path: '/changes/price-changes/', lastmod: SITE.lastBuildDate },
    { path: '/articles/', lastmod: SITE.lastBuildDate },
    { path: '/articles/monthly-vs-annual/', lastmod: SITE.lastBuildDate },
    { path: '/articles/airport-coupon-renewal/', lastmod: SITE.lastBuildDate },
    { path: '/articles/how-to-judge-airport-status/', lastmod: SITE.lastBuildDate },
    { path: '/articles/multi-device-ip-limit/', lastmod: SITE.lastBuildDate },
    { path: '/about/', lastmod: SITE.lastBuildDate },
    { path: '/contact/', lastmod: SITE.lastBuildDate },
    { path: '/disclosure/', lastmod: SITE.lastBuildDate },
    { path: '/privacy/', lastmod: SITE.lastBuildDate },
    { path: '/editorial-policy/', lastmod: SITE.lastBuildDate },
    { path: '/corrections/', lastmod: SITE.lastBuildDate },
    { path: '/sitemap/', lastmod: SITE.lastBuildDate },
  ];

  const navUrls = NAV.groups.flatMap((g) => g.items.map((it) => ({ path: it.href, lastmod: SITE.baselineDate })));
  const brandUrls = BRANDS.map((b) => ({ path: b.canonicalPath, lastmod: formatDate(b.confirmedOn) }));
  const clientUrls = CLIENTS.map((c) => ({ path: c.canonicalPath, lastmod: formatDate(c.checkedOn) }));
  const eventUrls = EVENTS.map((e) => ({ path: `/events/${e.slug}/`, lastmod: formatDate(e.verifiedAt || e.observedAt) }));

  const seen = new Set<string>();
  const all = [...staticPages, ...navUrls, ...brandUrls, ...clientUrls, ...eventUrls].filter((entry) => {
    if (seen.has(entry.path)) return false;
    seen.add(entry.path);
    return true;
  });

  // In preview mode emit empty valid urlset with comment or standard structure; production emits full approved list
  const entries = indexable ? all : [];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map(
      (u) =>
        `  <url>\n    <loc>${SITE.siteUrl}${u.path}</loc>\n    <lastmod>${formatDate(u.lastmod)}</lastmod>\n  </url>`,
    )
    .join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
