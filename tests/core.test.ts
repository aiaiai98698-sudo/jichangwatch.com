import { describe, it, expect } from 'vitest';
import {
  comparePlanSnapshots,
  deduplicateSnapshots,
  compareBrandIdentity,
  assessAudienceImpact,
  evaluateSiteStatus,
  type PlanSnapshotRecord,
} from '../src/lib/changes/diff-engine';
import {
  calculateBilling,
  calculateTraffic,
  interpretDeviceLimit,
  isCouponActive,
  calculatePerformanceSuccessRate,
} from '../src/lib/pricing/calculator';
import {
  countHostCoverage,
  computeTop10Turnover,
  computeRankDelta,
  type SerpSnapshot,
} from '../src/lib/serp/analyzer';
import {
  BRANDS,
  PLANS,
  OFFERS,
  CONFLICTS,
  CLIENTS,
  BILLING_RESEARCH,
  getPromoForBrand,
} from '../src/lib/data';

const baseSnap: PlanSnapshotRecord = {
  snapshotId: 'S1',
  brandId: 'JC-001',
  brandName: '光速云',
  planId: 'JC-001-P03',
  offerId: 'JC-001-P03-O01',
  billingPeriod: '月',
  currency: 'CNY',
  amount: 25,
  priceBasis: 'listed_total',
  quotaValue: 168,
  quotaUnit: 'GB/月',
  audience: 'NEW_PURCHASE',
  observedAt: '2026-12-27',
  sourceId: 'EV-1',
};

describe('Data import & baseline invariants', () => {
  it('loads exact 79 brands (34 promo, 45 neutral)', () => {
    expect(BRANDS.length).toBe(79);
    expect(BRANDS.filter((b) => b.group === 'promo').length).toBe(34);
    expect(BRANDS.filter((b) => b.nonPromotional).length).toBe(45);
  });

  it('loads 560 plans, 716 billing offers, 544 branched plans, 16 zero-branch plans', () => {
    expect(PLANS.length).toBe(560);
    expect(OFFERS.length).toBe(716);
    expect(BILLING_RESEARCH.sampleSummary.plansWithBranches).toBe(544);
    expect(BILLING_RESEARCH.sampleSummary.plansWithoutBranches).toBe(16);
    expect(BILLING_RESEARCH.sampleSummary.multiPeriodPlanCount).toBe(71);
    expect(BILLING_RESEARCH.sampleSummary.multiPeriodBrandCount).toBe(20);
  });

  it('preserves JC-030-P11 650GB vs 1000GB conflict', () => {
    const c = CONFLICTS.find((x) => x.planId === 'JC-030-P11');
    expect(c).toBeDefined();
    expect(c?.status).toBe('CONFLICT');
    expect(c?.rawQuota).toContain('650GB');
    expect(c?.rawQuota).toContain('1000GB');
  });

  it('never leaks promo links into non-promotional JC-035..JC-079', () => {
    for (const b of BRANDS.filter((x) => x.nonPromotional)) {
      expect(getPromoForBrand(b.brandId)).toBeNull();
    }
  });

  it('loads all 28 real proxy clients', () => {
    expect(CLIENTS.length).toBe(28);
  });
});

describe('History version diff engine (mandatory counter-examples)', () => {
  it('treats first import as FIRST_OBSERVATION, never price hike or new plan', () => {
    const r = comparePlanSnapshots(null, baseSnap);
    expect(r.comparison).toBe('FIRST_OBSERVATION');
    expect(r.countsAsMarketChange).toBe(false);
    expect(r.percentChange).toBeNull();
  });

  it('deduplicates identical snapshots idempotently', () => {
    const res = deduplicateSnapshots([baseSnap, { ...baseSnap }]);
    expect(res.accepted.length).toBe(1);
    expect(res.skippedDuplicates).toBe(1);
  });

  it('treats 99/year vs 8.25/avg_monthly as INCOMPARABLE basis mismatch', () => {
    const prev: PlanSnapshotRecord = { ...baseSnap, planId: 'JC-001-P02', billingPeriod: '年', amount: 99, priceBasis: 'listed_total' };
    const curr: PlanSnapshotRecord = { ...prev, snapshotId: 'S2', billingPeriod: '月', amount: 8.25, priceBasis: 'avg_monthly' };
    const r = comparePlanSnapshots(prev, curr);
    expect(r.comparison).toBe('INCOMPARABLE');
    expect(r.percentChange).toBeNull();
    expect(r.countsAsMarketChange).toBe(false);
  });

  it('does not infer old-user hike when only NEW_PURCHASE changed without announcement', () => {
    const impact = assessAudienceImpact('RENEWAL', ['NEW_PURCHASE'], false);
    expect(impact.impacted).toBe('UNKNOWN');
  });

  it('never copies announcedAt into effectiveAt', () => {
    const curr: PlanSnapshotRecord = { ...baseSnap, snapshotId: 'S2', amount: 30, announcedAt: '2026-12-28', effectiveAt: null };
    const r = comparePlanSnapshots(baseSnap, curr);
    expect(r.comparison).toBe('CHANGED');
    expect(r.announcedAt).toBe('2026-12-28');
    expect(r.effectiveAt).toBeNull();
  });

  it('never marks missing new plan as discontinued', () => {
    const r = comparePlanSnapshots(baseSnap, { ...baseSnap, snapshotId: 'S2', present: false });
    expect(r.comparison).toBe('UNKNOWN');
    expect(r.countsAsMarketChange).toBe(false);
  });

  it('marks conflicting dual sources as CONFLICT', () => {
    const r = comparePlanSnapshots(baseSnap, { ...baseSnap, snapshotId: 'S2', isConflict: true, quotaValue: 1000 });
    expect(r.comparison).toBe('CONFLICT');
    expect(r.countsAsMarketChange).toBe(false);
  });

  it('recognizes renamed brand with same stable brandId as SAME_BRAND', () => {
    const renamed = { ...baseSnap, brandName: '光速云新版名称' };
    expect(compareBrandIdentity(baseSnap, renamed)).toBe('SAME_BRAND');
  });

  it('excludes data-entry corrections from real market changes', () => {
    const r = comparePlanSnapshots(baseSnap, { ...baseSnap, snapshotId: 'S2', amount: 28, isCorrection: true });
    expect(r.comparison).toBe('CORRECTION');
    expect(r.countsAsMarketChange).toBe(false);
  });

  it('never treats single unreachable website check as shutdown', () => {
    const r = evaluateSiteStatus(true);
    expect(r.status).toBe('UNKNOWN');
  });
});

describe('Pricing, traffic, device & performance calculators', () => {
  it('annual 96 CNY without monthly branch shows avg 8 and ineligible for monthly ranking', () => {
    const r = calculateBilling({ amount: 96, periodMonths: 12, hasTrueMonthlyOption: false });
    expect(r.initialPayment).toBe(96);
    expect(r.avgMonthly).toBe(8);
    expect(r.trueMonthlyPrice).toBeNull();
    expect(r.eligibleForMonthlyRanking).toBe(false);
  });

  it('actual 10GB x 2 = 20GB billed', () => {
    const r = calculateTraffic({ valueGB: 10, multiplier: 2, inputIsAlreadyBilled: false });
    expect(r.billedGB).toBe(20);
  });

  it('already-billed 20GB is NOT multiplied again', () => {
    const r = calculateTraffic({ valueGB: 20, multiplier: 2, inputIsAlreadyBilled: true });
    expect(r.billedGB).toBe(20);
    expect(r.actualTransferGB).toBe(10);
  });

  it('unknown device limit is NEVER labeled unlimited', () => {
    const r = interpretDeviceLimit(null);
    expect(r.status).toBe('UNKNOWN');
    expect(r.label).not.toBe('无限设备');
  });

  it('flags expired coupon inactive', () => {
    expect(isCouponActive('2026-12-01', '2026-12-29')).toBe(false);
    expect(isCouponActive('2027-01-01', '2026-12-29')).toBe(true);
  });

  it('calculates performance success rate as 8/(8+2)=80% excluding notRun=3', () => {
    const r = calculatePerformanceSuccessRate(8, 2, 3);
    expect(r.validAttempts).toBe(10);
    expect(r.successRatePct).toBe(80);
    expect(calculatePerformanceSuccessRate(0, 0, 5).successRatePct).toBeNull();
  });
});

describe('SERP sampling & turnover rules', () => {
  it('deduplicates two URLs from same host as 1 host hit and 2 URL rows', () => {
    const res = countHostCoverage([
      { url: 'https://example.com/a', host: 'example.com', rank: 1 },
      { url: 'https://example.com/b', host: 'example.com', rank: 2 },
      { url: 'https://other.com/c', host: 'other.com', rank: 3 },
      { url: 'https://airline.com/f', host: 'airline.com', rank: 4, isAmbiguous: true },
    ]);
    expect(res.totalUrlRows).toBe(3);
    expect(res.uniqueHosts).toBe(2);
    expect(res.excludedAmbiguous).toBe(1);
  });

  it('refuses Top10 turnover when only 8 results exist', () => {
    const partial: SerpSnapshot = {
      snapshotId: 'P1', query: '机场推荐', engine: 'google', market: 'HK',
      language: 'zh-CN', device: 'desktop', observedAt: '2026-12-29',
      targetDepth: 10, actualDepth: 8, completeness: 'partial', results: [],
    };
    expect(computeTop10Turnover(partial, partial).turnoverPct).toBeNull();
  });

  it('computes 20% turnover for 8 overlapping unique URLs in complete Top10', () => {
    const make = (id: string, extra: string[]): SerpSnapshot => ({
      snapshotId: id, query: '机场推荐', engine: 'google', market: 'SG',
      language: 'zh-CN', device: 'desktop', observedAt: '2026-12-29',
      targetDepth: 10, actualDepth: 10, completeness: 'complete',
      results: [...Array.from({ length: 8 }, (_, i) => ({ url: `https://s${i}.com/`, host: `s${i}.com`, rank: i + 1 })), ...extra.map((u, i) => ({ url: u, host: `x${i}.com`, rank: 9 + i }))],
    });
    const r = computeTop10Turnover(make('1', ['https://a.com/', 'https://b.com/']), make('2', ['https://c.com/', 'https://d.com/']));
    expect(r.turnoverPct).toBe(20);
  });

  it('computes rank delta 12 -> 5 as +7 and returns null on failed/incomparable sample', () => {
    expect(computeRankDelta(12, 5, true, false)).toBe(7);
    expect(computeRankDelta(12, 5, true, true)).toBeNull();
    expect(computeRankDelta(12, 5, false, false)).toBeNull();
  });
});
