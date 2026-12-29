export interface SerpResultItem {
  url: string;
  host: string;
  rank: number;
  isAmbiguous?: boolean;
}

export interface SerpSnapshot {
  snapshotId: string;
  query: string;
  engine: 'google' | 'bing';
  market: string;
  language: string;
  device: 'desktop' | 'mobile';
  observedAt: string;
  targetDepth: number;
  actualDepth: number;
  completeness: 'complete' | 'partial' | 'failed';
  failureReason?: string | null;
  results: SerpResultItem[];
}

export function countHostCoverage(results: SerpResultItem[]): {
  totalUrlRows: number;
  uniqueHosts: number;
  excludedAmbiguous: number;
} {
  const clean = results.filter((r) => !r.isAmbiguous);
  const hosts = new Set(clean.map((r) => r.host.toLowerCase()));
  return {
    totalUrlRows: clean.length,
    uniqueHosts: hosts.size,
    excludedAmbiguous: results.length - clean.length,
  };
}

export function computeTop10Turnover(prev: SerpSnapshot, curr: SerpSnapshot): {
  turnoverPct: number | null;
  comparable: boolean;
  reason: string;
} {
  if (
    prev.engine !== curr.engine ||
    prev.market !== curr.market ||
    prev.language !== curr.language ||
    prev.device !== curr.device ||
    prev.query !== curr.query
  ) {
    return { turnoverPct: null, comparable: false, reason: '引擎、市场、语言、设备或查询词不一致，不可直接比较。' };
  }
  if (prev.completeness !== 'complete' || curr.completeness !== 'complete' || prev.actualDepth < 10 || curr.actualDepth < 10) {
    return { turnoverPct: null, comparable: false, reason: '未取得完整 Top10 结果（如仅 8 条或采样失败），禁止计算完整 Top10 退出率。' };
  }
  const prevTop10 = new Set(prev.results.filter((r) => !r.isAmbiguous && r.rank <= 10).map((r) => r.url));
  const currTop10 = new Set(curr.results.filter((r) => !r.isAmbiguous && r.rank <= 10).map((r) => r.url));
  let overlap = 0;
  for (const u of prevTop10) {
    if (currTop10.has(u)) overlap++;
  }
  const turnover = Math.round(((10 - overlap) / 10) * 10000) / 100;
  return { turnoverPct: turnover, comparable: true, reason: `Top10 共有 ${overlap} 个唯一 URL，更替率 ${turnover}%。` };
}

export function computeRankDelta(
  prevRank: number | null,
  currRank: number | null,
  sameCohort: boolean,
  sampleFailed: boolean,
): number | null {
  if (!sameCohort || sampleFailed || prevRank === null || currRank === null) return null;
  // Moving from rank 12 -> rank 5 is +7 improvement!
  return prevRank - currRank;
}
