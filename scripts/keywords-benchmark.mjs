import fs from 'node:fs';

// Isolated 50,000-row keyword engine benchmark (NEVER enters src/ or dist/!)
const TARGET = 50000;
const t0 = performance.now();
const mem0 = process.memoryUsage().rss;

// Generate isolated synthetic benchmark rows tagged ISOLATED_BENCH_ONLY
const raw = Array.from({ length: TARGET }, (_, i) => ({
  id: `BENCH-${i + 1}`,
  rawKeyword: i % 10 === 0 ? `  隔离测试词_${i % 45000}  ` : `隔离测试词_${i}`,
  clusterId: `BENCH-CL-${i % 120}`,
  intent: i % 3 === 0 ? 'informational' : i % 3 === 1 ? 'commercial' : 'troubleshooting',
  primaryURL: `/bench/${i % 200}/`,
  searchVolume: null,
}));
const tGen = performance.now();

// Normalize & deduplicate
const map = new Map();
let dupes = 0;
for (const r of raw) {
  const norm = r.rawKeyword.normalize('NFKC').trim().toLowerCase();
  if (map.has(norm)) { dupes++; continue; }
  map.set(norm, { ...r, normalizedKeyword: norm });
}
const tDedup = performance.now();

// Cluster aggregation
const clusters = new Map();
for (const r of map.values()) {
  clusters.set(r.clusterId, (clusters.get(r.clusterId) || 0) + 1);
}
const tCluster = performance.now();

// Filter + lookup
const filtered = [...map.values()].filter((r) => r.intent === 'commercial');
const tFilter = performance.now();

// Idempotent re-import simulation
let reimportAdded = 0;
for (const r of raw.slice(0, 5000)) {
  const norm = r.rawKeyword.normalize('NFKC').trim().toLowerCase();
  if (!map.has(norm)) reimportAdded++;
}
const tReimport = performance.now();

// CSV serialization (in memory, NOT saved to public!)
const csvSample = [...map.values()].slice(0, 50000).map((r) => `${r.id},${r.normalizedKeyword},${r.clusterId}`).join('\n');
const tExport = performance.now();
const mem1 = process.memoryUsage().rss;

const report = {
  benchmark: '50000-row-keyword-engine-isolated',
  nodeVersion: process.version,
  platform: process.platform,
  inputRows: TARGET,
  uniqueRows: map.size,
  duplicatesRemoved: dupes,
  clusterCount: clusters.size,
  commercialFiltered: filtered.length,
  reimportAdded,
  csvBytes: Buffer.byteLength(csvSample, 'utf8'),
  timingsMs: {
    generate: Math.round((tGen - t0) * 100) / 100,
    normalizeAndDedup: Math.round((tDedup - tGen) * 100) / 100,
    cluster: Math.round((tCluster - tDedup) * 100) / 100,
    filter: Math.round((tFilter - tCluster) * 100) / 100,
    reimportCheck: Math.round((tReimport - tFilter) * 100) / 100,
    exportCsv: Math.round((tExport - tReimport) * 100) / 100,
    total: Math.round((tExport - t0) * 100) / 100,
  },
  rssDeltaMB: Math.round(((mem1 - mem0) / 1048576) * 100) / 100,
  isolatedNotice: '本基准全部采用 ISOLATED_BENCH_ONLY 隔离数据，未写入 src/、dist/ 或正式 KEYWORD-MASTER.csv。',
};

fs.mkdirSync('private/reports', { recursive: true });
fs.writeFileSync('private/reports/KEYWORD-BENCHMARK-50K.json', JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
