import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.env.ASTRO_OUT_DIR || 'dist');
const promoEnabled = process.env.PROMO_ENABLED !== 'false';
const errors = [];

const TEXT_EXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.xml', '.txt', '.svg']);
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// Load promo URLs to ensure zero real affiliate URL leaks when promoEnabled=false
const promoList = JSON.parse(fs.readFileSync(path.resolve('src/data/approved/promo.json'), 'utf8'));
const promoUrls = promoList.map((p) => p.promoUrl).filter(Boolean);

// 1. Scan build output for leaks
const distFiles = walk(distDir);
for (const f of distFiles) {
  const ext = path.extname(f).toLowerCase();
  if (!TEXT_EXT.has(ext)) continue;
  const rel = path.relative(distDir, f);
  const content = fs.readFileSync(f, 'utf8');
  if (/\/Users\/[A-Za-z0-9._-]+\//.test(content)) errors.push(`Absolute macOS path leaked in dist: ${rel}`);
  if (content.includes('ISOLATED_BENCH_ONLY')) errors.push(`Benchmark fixture leaked in dist: ${rel}`);
  if (content.includes('私有单文件维护版')) errors.push(`Raw private attachment text leaked in dist: ${rel}`);
  if (!promoEnabled) {
    if (/<a\b[^>]*rel="[^"]*sponsored[^"]*"/i.test(content)) {
      errors.push(`Affiliate <a> tag leaked in PROMO_ENABLED=false build: ${rel}`);
    }
    for (const u of promoUrls) {
      if (content.includes(u)) {
        errors.push(`Affiliate URL leaked in PROMO_ENABLED=false build: ${rel}`);
        break;
      }
    }
  }
}

// 2. Scan repo source/scripts/docs for hardcoded machine-local absolute paths
for (const rootDir of ['src', 'scripts', 'tests', 'private/reports']) {
  for (const f of walk(path.resolve(rootDir))) {
    const ext = path.extname(f).toLowerCase();
    if (!new Set(['.ts', '.js', '.mjs', '.astro', '.md', '.json', '.py', '.csv', '.css']).has(ext)) continue;
    if (path.basename(f) === 'privacy-audit.mjs') continue;
    const content = fs.readFileSync(f, 'utf8');
    if (/\/Users\/mac\//.test(content)) {
      errors.push(`Machine-local absolute path found in repo file: ${path.relative(process.cwd(), f)}`);
    }
  }
}

// 3. Verify _headers never sets X-Robots-Tag: noindex
const headersPath = path.join(distDir, '_headers');
if (fs.existsSync(headersPath)) {
  const h = fs.readFileSync(headersPath, 'utf8');
  if (/X-Robots-Tag:\s*noindex/i.test(h)) errors.push('_headers must NEVER set X-Robots-Tag: noindex');
}

fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/PRIVACY-AUDIT.json', JSON.stringify({ status: errors.length === 0 ? 'PASS' : 'FAIL', promoEnabled, distFilesChecked: distFiles.length, errorCount: errors.length, errors }, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({ status: errors.length === 0 ? 'PASS' : 'FAIL', promoEnabled, distFilesChecked: distFiles.length, errors: errors.length }));
if (errors.length > 0) {
  console.error(errors.slice(0, 20).join('\n'));
  process.exit(1);
}
