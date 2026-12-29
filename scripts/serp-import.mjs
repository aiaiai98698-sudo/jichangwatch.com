import fs from 'node:fs';
fs.mkdirSync('private/reports', { recursive: true });
const serp = {
  studyDate: '2026-12-29',
  planningPublicSearches: 20,
  openedRepresentativePages: 10,
  directMarketAttempts: 4,
  validMarketRankSnapshots: 0,
  note: '普通公开检索不等于分市场真实双引擎排名；未采样与零排名严禁混用；未核验搜索量/KD/CPC 统一为 null。',
  snapshots: [],
};
fs.writeFileSync('private/reports/SERP-SNAPSHOTS.json', JSON.stringify(serp, null, 2) + '\n', 'utf8');
fs.writeFileSync('private/reports/SERP-RESULTS.json', JSON.stringify([], null, 2) + '\n', 'utf8');
const competitors = [
  'https://itheo.top/about',
  'https://gate-rank.com/',
  'https://jichangzhaji.blog/observation/plan-changes/',
  'https://clash-verge.world/diagnostics/airport-risk/',
  'https://chuhaiguide.com/guides/ladder-airport-recommendation',
  'https://aijichang.homes/blog/core-client-subscription/',
  'https://jichangwang.blog/guides/iepl-iplc/',
  'https://tuijichang.org/blog/airport-connection-timeout-fix/',
  'https://jichangjiejie.mom/faq/before-buying',
  'https://fishnetwork.blog/compare/how-to-compare-airports/',
].map((url, i) => ({
  id: `COMP-${String(i + 1).padStart(2, '0')}`,
  url,
  host: new URL(url).host,
  relation: url.includes('itheo.top') ? '同名网站（关系未确认，严禁复制与暗示合作）' : '竞争参考',
  reviewStatus: 'LISTED_FOR_REVIEW',
}));
fs.writeFileSync('private/reports/COMPETITORS.json', JSON.stringify(competitors, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'OK', competitors: competitors.length, validMarketSnapshots: 0 }));
