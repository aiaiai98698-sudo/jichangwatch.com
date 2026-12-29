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

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();

const files = walk(distDir);
const errors = [];
let unparsedBold = 0;
let dupH2Count = 0;
let faqMismatchCount = 0;
let faqPages = 0;

for (const f of files) {
  const rel = '/' + path.relative(distDir, f).replace(/\\/g, '/').replace(/index\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');

  // Check visible text for unparsed **
  const textOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code[\s\S]*?<\/code>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  if (textOnly.includes('**')) {
    unparsedBold++;
    errors.push(`Unparsed ** on ${rel}`);
  }

  // Check duplicate H2 on same page
  const mainM = html.match(/<main[\s\S]*?<\/main>/i);
  const mainHtml = mainM ? mainM[0] : html;
  const h2s = [...mainHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')));
  const h2Seen = new Set();
  for (const h of h2s) {
    if (h2Seen.has(h)) {
      dupH2Count++;
      errors.push(`Duplicate H2 "${h}" on ${rel}`);
    }
    h2Seen.add(h);
  }

  // Check FAQPage JSON-LD verbatim sync with <h3 data-faq-question="true">
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  const faqLdNames = [];
  for (const lm of ldMatches) {
    try {
      const obj = JSON.parse(lm[1]);
      const graph = obj['@graph'] || [obj];
      for (const node of graph) {
        if (node['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
          for (const q of node.mainEntity) faqLdNames.push(q.name.trim());
        }
      }
    } catch {}
  }
  if (faqLdNames.length > 0) {
    faqPages++;
    const domQs = [...mainHtml.matchAll(/<h3[^>]*data-faq-question="true"[^>]*>([\s\S]*?)<\/h3>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')));
    if (faqLdNames.length !== domQs.length || faqLdNames.some((q, i) => q !== domQs[i])) {
      faqMismatchCount++;
      errors.push(`FAQPage mismatch on ${rel}: LD=${faqLdNames.length} vs DOM=${domQs.length}`);
    }
  }
}

const report = [
  '# CONTENT-QUALITY-REPORT.md',
  `- Scanned pages: ${files.length}`,
  `- Unparsed ** pages: ${unparsedBold}`,
  `- Duplicate H2 count: ${dupH2Count}`,
  `- FAQPage checked: ${faqPages}, mismatches: ${faqMismatchCount}`,
  errors.length ? '\n## Errors\n' + errors.map((e) => `- ${e}`).join('\n') : '\nAll content quality checks PASSED.',
].join('\n');
fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/CONTENT-QUALITY-REPORT.md', report + '\n', 'utf8');

console.log(JSON.stringify({ status: errors.length === 0 ? 'PASS' : 'FAIL', pages: files.length, unparsedBold, dupH2Count, faqPages, faqMismatchCount }));
if (errors.length > 0) {
  console.error(errors.slice(0, 15).join('\n'));
  process.exit(1);
}
