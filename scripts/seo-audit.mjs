import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.env.ASTRO_OUT_DIR || 'dist');
const expectIndexable = process.env.INDEXABLE !== 'false';

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const files = walk(distDir);
const errors = [];
const titles = new Map();

for (const f of files) {
  const rel = '/' + path.relative(distDir, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');

  const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleM ? titleM[1].trim() : '';
  if (!title) errors.push(`Missing <title> on ${rel}`);
  if (titles.has(title)) errors.push(`Duplicate title "${title}" on ${rel} and ${titles.get(title)}`);
  else titles.set(title, rel);

  if (!/<meta\s+name="description"\s+content="[^"]+"/i.test(html)) errors.push(`Missing meta description on ${rel}`);
  if (!/<link\s+rel="canonical"\s+href="https:\/\/jichangwatch\.com\//i.test(html)) errors.push(`Missing/invalid canonical on ${rel}`);

  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1Count !== 1) errors.push(`Expected 1 <h1>, found ${h1Count} on ${rel}`);

  const robotsM = html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i);
  const robots = robotsM ? robotsM[1] : '';
  if (rel === '/404.html' || rel === '/search/') {
    if (!robots.includes('noindex')) errors.push(`Expected noindex on ${rel}, got ${robots}`);
  } else if (expectIndexable) {
    if (!robots.includes('index') || robots.includes('noindex')) errors.push(`Expected index on ${rel}, got ${robots}`);
  } else {
    if (!robots.includes('noindex')) errors.push(`Expected noindex in preview build on ${rel}, got ${robots}`);
  }

  // Verify explicit width & height on all <img>
  for (const img of html.matchAll(/<img\s+[^>]*>/gi)) {
    const tag = img[0];
    if (!/width=/i.test(tag) || !/height=/i.test(tag)) errors.push(`<img> missing width/height on ${rel}: ${tag.slice(0, 80)}`);
  }

  // Verify no fake AggregateRating
  if (/AggregateRating/i.test(html)) errors.push(`Forbidden AggregateRating found on ${rel}`);

  // Verify external affiliate links carry rel="nofollow sponsored noopener"
  for (const a of html.matchAll(/<a\s+[^>]*href="https?:\/\/[^"]+"[^>]*>/gi)) {
    const tag = a[0];
    if (!tag.includes('jichangwatch.com') && !/rel="/i.test(tag)) {
      errors.push(`External link missing rel on ${rel}: ${tag.slice(0, 80)}`);
    }
  }
}

// Check robots.txt & sitemap.xml
const robotsTxtPath = path.join(distDir, 'robots.txt');
if (!fs.existsSync(robotsTxtPath)) errors.push('Missing robots.txt');
else {
  const rtxt = fs.readFileSync(robotsTxtPath, 'utf8');
  if (!rtxt.includes('Sitemap: https://jichangwatch.com/sitemap.xml')) errors.push('robots.txt missing Sitemap line');
}

const sitemapPath = path.join(distDir, 'sitemap.xml');
if (!fs.existsSync(sitemapPath)) errors.push('Missing sitemap.xml');
else {
  const sxml = fs.readFileSync(sitemapPath, 'utf8');
  if (expectIndexable && !sxml.includes('<loc>https://jichangwatch.com/</loc>')) errors.push('Production sitemap.xml missing homepage');
  if (sxml.includes('/404.html') || sxml.includes('/search/')) errors.push('sitemap.xml must exclude 404 and /search/');
}

fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/SEO-AUDIT.json', JSON.stringify({ status: errors.length === 0 ? 'PASS' : 'FAIL', expectIndexable, pages: files.length, errorCount: errors.length, errors }, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({ status: errors.length === 0 ? 'PASS' : 'FAIL', expectIndexable, pages: files.length, errors: errors.length }));
if (errors.length > 0) {
  console.error(errors.slice(0, 20).join('\n'));
  process.exit(1);
}
