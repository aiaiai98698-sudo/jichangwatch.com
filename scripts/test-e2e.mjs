import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const distDir = path.resolve(process.env.ASTRO_OUT_DIR || 'dist-preview');
const shotDir = path.resolve('private/reports/screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_meta': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let fp = path.join(distDir, urlPath);
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fs.existsSync(fp)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('404');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
console.log(`E2E ephemeral server at ${baseUrl}`);

const viewports = [
  { name: '360', width: 360, height: 800, save: 'home-360.png' },
  { name: '390', width: 390, height: 844, save: 'home-390.png' },
  { name: '768', width: 768, height: 1024, save: 'home-768.png' },
  { name: '1280', width: 1280, height: 900, save: 'home-1280.png' },
  { name: '1440', width: 1440, height: 960, save: 'home-1440.png' },
  { name: '1920', width: 1920, height: 1080, save: null },
];

const consoleErrors = [];
const pageErrors = [];
const overflowIssues = [];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  // 1. Multi-viewport responsive checks + screenshots on homepage
  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(`[${vp.name}] ${msg.text()}`); });
    page.on('pageerror', (err) => pageErrors.push(`[${vp.name}] ${err.message}`));

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    // Ensure all images are fully decoded & loaded (zero blank frames)
    const brokenImgs = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(imgs.map((img) => img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
      return imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'));
    });
    if (brokenImgs.length > 0) overflowIssues.push(`Viewport ${vp.name} broken/unloaded images: ${brokenImgs.join(', ')}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (overflow) {
      const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      overflowIssues.push(`Viewport ${vp.name}: scrollWidth=${dims.sw} > innerWidth=${dims.iw}`);
    }
    if (vp.save) {
      await page.screenshot({ path: path.join(shotDir, vp.save), fullPage: true });
    }
    await ctx.close();
  }

  // 2. Interactive workflow checks at 1280px
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(`[flow] ${msg.text()}`); });
  page.on('pageerror', (err) => pageErrors.push(`[flow] ${err.message}`));

  // Homepage quick query updates metrics
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const navLinksCount = await page.locator('.topic-nav a').count();
  if (navLinksCount !== 24) throw new Error(`Expected 24 visible desktop nav links, got ${navLinksCount}`);
  await page.fill('#home-brand-input', '光速云');
  await page.dispatchEvent('#home-brand-input', 'change');
  await page.selectOption('#home-plan-select', 'JC-001-P03');
  const metricInit = await page.locator('#metric-initial').textContent();
  if (!metricInit || !metricInit.includes('25')) throw new Error(`Expected metric-initial to show 25, got ${metricInit}`);

  // Change-check tool (光速云 + 环球梯 conflict)
  await page.goto(`${baseUrl}/tools/change-check/`, { waitUntil: 'networkidle' });
  await page.click('#cc-sample-hqt');
  const hqtText = await page.locator('#cc-output').textContent();
  if (!hqtText?.includes('650GB') || !hqtText?.includes('1000GB')) {
    throw new Error('JC-030-P11 conflict not rendered in change-check tool!');
  }
  await page.screenshot({ path: path.join(shotDir, 'tool-change-check-1280.png'), fullPage: true });

  // Brand page screenshot
  await page.goto(`${baseUrl}/brands/guangsuyun/`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(shotDir, 'brand-guangsuyun-1280.png'), fullPage: true });

  // Pillar page screenshot (mid-scroll + top)
  await page.goto(`${baseUrl}/changes/plans/`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(shotDir, 'pillar-plans-1280.png'), fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shotDir, 'pillar-plans-mid-1280.png'), fullPage: false });

  // Renewal topic page screenshot
  await page.goto(`${baseUrl}/changes/renewal/`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(shotDir, 'topic-renewal-1280.png'), fullPage: true });

  // Pagefind search tests
  await page.goto(`${baseUrl}/search/`, { waitUntil: 'networkidle' });
  for (const q of ['光速云', '套餐变更', '续费', 'Clash', '节点超时']) {
    await page.fill('#pf-input', q);
    await page.click('#pf-form button[type="submit"]');
    await page.waitForTimeout(450);
    const status = await page.locator('#pf-status').textContent();
    if (!status?.includes('共找到')) throw new Error(`Pagefind search failed for "${q}": ${status}`);
  }
  await page.fill('#pf-input', 'zzznonexistentquery999');
  await page.click('#pf-form button[type="submit"]');
  await page.waitForTimeout(350);
  const emptyStatus = await page.locator('#pf-status').textContent();
  if (!emptyStatus?.includes('未找到')) throw new Error(`Pagefind empty handling failed: ${emptyStatus}`);
  await page.screenshot({ path: path.join(shotDir, 'search-pagefind-1280.png'), fullPage: false });

  // Cost & traffic tools sanity
  await page.goto(`${baseUrl}/tools/cost/`, { waitUntil: 'networkidle' });
  const costText = await page.locator('#cost-out').textContent();
  if (!costText?.includes('8.00') || !costText?.includes('不可选')) throw new Error('Cost tool 96/year invariant failed');

  // Compare URL parameter pre-fill check
  await page.goto(`${baseUrl}/compare/?a=JC-001&b=JC-030`, { waitUntil: 'networkidle' });
  const cmpText = await page.locator('#cmp-out').textContent();
  if (!cmpText?.includes('光速云') || !cmpText?.includes('环球梯')) throw new Error('Compare URL param prefill failed');

  // Prices progressive pagination check
  await page.goto(`${baseUrl}/prices/`, { waitUntil: 'networkidle' });
  const prBefore = await page.locator('#pr-count').textContent();
  if (!prBefore?.includes('50 / 716')) throw new Error(`Expected initial 50 / 716 pager state, got ${prBefore}`);
  await page.click('#pr-more');
  const prAfter = await page.locator('#pr-count').textContent();
  if (!prAfter?.includes('100 / 716')) throw new Error(`Expected 100 / 716 after load more, got ${prAfter}`);

  await page.goto(`${baseUrl}/tools/traffic/`, { waitUntil: 'networkidle' });
  await page.click('#tr-preset-billed');
  const trText = await page.locator('#tr-out').textContent();
  if (!trText?.includes('20.00 GB') || !trText?.includes('未重复乘倍率')) throw new Error('Traffic tool double-mult guard failed');

  // Verify ALL 24 nav pages return HTTP 200
  const nav = JSON.parse(fs.readFileSync('src/data/approved/navigation.json', 'utf8'));
  const allNav = nav.groups.flatMap((g) => g.items);
  for (const it of allNav) {
    const resp = await page.goto(`${baseUrl}${it.href}`, { waitUntil: 'domcontentloaded' });
    if (!resp || resp.status() !== 200) throw new Error(`Nav page ${it.href} returned ${resp?.status()}`);
  }

  await ctx.close();
} finally {
  await browser.close();
  server.close();
}

const report = {
  status: consoleErrors.length === 0 && pageErrors.length === 0 && overflowIssues.length === 0 ? 'PASS' : 'FAIL',
  viewportsTested: viewports.map((v) => v.name),
  consoleErrors,
  pageErrors,
  overflowIssues,
  screenshotsDir: 'private/reports/screenshots/',
};
fs.writeFileSync('private/reports/E2E-REPORT.json', JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
if (report.status !== 'PASS') process.exit(1);
