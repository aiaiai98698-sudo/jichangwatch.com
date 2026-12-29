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

function stripNonBody(html) {
  let s = html;
  s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<header[\s\S]*?<\/header>/gi, ' ');
  s = s.replace(/<footer[\s\S]*?<\/footer>/gi, ' ');
  s = s.replace(/<nav[\s\S]*?<\/nav>/gi, ' ');
  s = s.replace(/<table[\s\S]*?<\/table>/gi, ' ');
  s = s.replace(/<figure[\s\S]*?<\/figure>/gi, ' ');
  s = s.replace(/<pre[\s\S]*?<\/pre>/gi, ' ');
  s = s.replace(/<code[\s\S]*?<\/code>/gi, ' ');
  s = s.replace(/<section class="faq-section"[\s\S]*?<\/section>/gi, ' ');
  return s;
}

function countDedupHan(html) {
  const m = html.match(/<article[^>]*data-pillar-body="true"[^>]*>([\s\S]*?)<\/article>/i);
  const region = m ? m[1] : stripNonBody(html);
  // Extract paragraph texts excluding headings
  const clean = region.replace(/<h[1-6][\s\S]*?<\/h[1-6]>/gi, ' ').replace(/<[^>]+>/g, '\n');
  const paras = clean.split(/\n+/).map((x) => x.trim()).filter((x) => x.length > 0);
  const seen = new Set();
  const uniq = [];
  for (const p of paras) {
    if (seen.has(p)) continue;
    seen.add(p);
    uniq.push(p);
  }
  const han = uniq.join('\n').match(/[\u4e00-\u9fff]/g) || [];
  return han.length;
}

const files = walk(distDir);
const rows = [];
for (const f of files) {
  const rel = '/' + path.relative(distDir, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');
  rows.push({ url: rel, hanCount: countDedupHan(html) });
}
rows.sort((a, b) => b.hanCount - a.hanCount);

fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/PAGE-DEPTH-MANIFEST.csv', ['url,dedupVisibleHan', ...rows.map((r) => `"${r.url}",${r.hanCount}`)].join('\n') + '\n', 'utf8');

const pillar = rows.find((r) => r.url === '/changes/plans/');
console.log(JSON.stringify({
  status: pillar && pillar.hanCount >= 10000 ? 'PASS' : 'FAIL',
  totalHtmlPages: rows.length,
  pillarUrl: '/changes/plans/',
  pillarDedupVisibleHan: pillar?.hanCount ?? 0,
  top5: rows.slice(0, 5),
}, null, 2));
if (!pillar || pillar.hanCount < 10000) process.exit(1);
