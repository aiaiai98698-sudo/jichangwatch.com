import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.env.ASTRO_OUT_DIR || 'dist');
function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const files = walk(distDir);
const known = new Set();
for (const f of files) {
  const rel = '/' + path.relative(distDir, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  known.add(rel);
  if (rel === '/404.html') known.add('/404.html');
}

const edges = [];
const incoming = new Map([...known].map((u) => [u, 0]));
const broken = [];

for (const f of files) {
  const from = '/' + path.relative(distDir, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/<a[^>]+href="([^"]+)"/gi)) {
    const rawHref = m[1];
    if (!rawHref.startsWith('/') || rawHref.startsWith('//')) continue;
    const cleanPath = rawHref.split('#')[0].split('?')[0];
    if (cleanPath.startsWith('/pagefind/') || cleanPath.startsWith('/brand/') || cleanPath.startsWith('/images/') || cleanPath === '/favicon.svg' || cleanPath === '/sitemap.xml' || cleanPath === '/robots.txt') continue;
    edges.push({ from, to: cleanPath });
    if (!known.has(cleanPath)) {
      broken.push({ from, to: cleanPath });
    } else {
      incoming.set(cleanPath, (incoming.get(cleanPath) || 0) + 1);
    }
  }
}

const orphans = [...incoming.entries()].filter(([u, cnt]) => cnt === 0 && u !== '/' && u !== '/404.html').map(([u]) => u);
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/INTERNAL-LINK-GRAPH.json', JSON.stringify({ totalPages: known.size, totalEdges: edges.length, brokenCount: broken.length, orphanCount: orphans.length, broken: broken.slice(0, 50), orphans }, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({ status: broken.length === 0 && orphans.length === 0 ? 'PASS' : 'FAIL', pages: known.size, edges: edges.length, broken: broken.length, orphans: orphans.length }));
if (broken.length > 0) console.error('BROKEN LINKS:', broken.slice(0, 15));
if (orphans.length > 0) console.error('ORPHAN PAGES:', orphans.slice(0, 15));
if (broken.length > 0 || orphans.length > 0) process.exit(1);
