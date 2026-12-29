export type ComparisonResult =
  | 'UNCHANGED'
  | 'CHANGED'
  | 'FIRST_OBSERVATION'
  | 'UNKNOWN'
  | 'CONFLICT'
  | 'INCOMPARABLE'
  | 'CORRECTION';

export type AudienceType = 'NEW_PURCHASE' | 'RENEWAL' | 'ACTIVE_SUBSCRIBER' | 'UNKNOWN';

export interface PlanSnapshotRecord {
  snapshotId: string;
  brandId: string;
  brandName?: string;
  planId: string;
  offerId?: string;
  billingPeriod: string;
  currency: string;
  amount: number | null;
  priceBasis?: 'listed_total' | 'avg_monthly' | 'unknown';
  quotaValue?: number | null;
  quotaUnit?: string;
  audience: AudienceType;
  region?: string;
  couponEligible?: boolean | null;
  announcedAt?: string | null;
  observedAt: string;
  effectiveAt?: string | null;
  sourceId: string;
  contentHash?: string;
  isCorrection?: boolean;
  isConflict?: boolean;
  present?: boolean;
}

export interface DiffFieldResult {
  field: string;
  oldValue: string;
  newValue: string;
  comparison: ComparisonResult;
  percentChange: number | null;
  note: string;
  announcedAt: string | null;
  observedAt: string;
  effectiveAt: string | null;
  applicableAudience: AudienceType[];
  countsAsMarketChange: boolean;
}

export interface DedupeResult<T> {
  accepted: T[];
  skippedDuplicates: number;
}

export function buildSnapshotHash(rec: PlanSnapshotRecord): string {
  return [
    rec.brandId,
    rec.planId,
    rec.offerId ?? '',
    rec.billingPeriod,
    rec.currency,
    rec.amount ?? 'null',
    rec.priceBasis ?? 'listed_total',
    rec.quotaValue ?? 'null',
    rec.quotaUnit ?? '',
    rec.audience,
    rec.region ?? 'ALL',
    rec.sourceId,
    rec.observedAt,
  ].join('|');
}

export function deduplicateSnapshots(records: PlanSnapshotRecord[]): DedupeResult<PlanSnapshotRecord> {
  const seen = new Set<string>();
  const accepted: PlanSnapshotRecord[] = [];
  let skippedDuplicates = 0;

  for (const r of records) {
    const key = r.contentHash || buildSnapshotHash(r);
    if (seen.has(key)) {
      skippedDuplicates++;
      continue;
    }
    seen.add(key);
    accepted.push({ ...r, contentHash: key });
  }
  return { accepted, skippedDuplicates };
}

export function compareBrandIdentity(prev: PlanSnapshotRecord, curr: PlanSnapshotRecord): 'SAME_BRAND' | 'DIFFERENT_BRAND' {
  // Stable brandId prevents duplicate brand creation when name changes
  return prev.brandId === curr.brandId ? 'SAME_BRAND' : 'DIFFERENT_BRAND';
}

export function assessAudienceImpact(
  audience: AudienceType,
  changeAudience: AudienceType[],
  hasOfficialAnnouncement: boolean,
): { impacted: 'YES' | 'NO' | 'UNKNOWN'; reason: string } {
  if (audience === 'UNKNOWN') {
    return { impacted: 'UNKNOWN', reason: '用户身份未确认，请先区分新购、续费或有效期内用户。' };
  }
  if (changeAudience.includes(audience)) {
    return {
      impacted: 'YES',
      reason: hasOfficialAnnouncement
        ? '已核验公告明确覆盖该用户身份。'
        : '资料记录指向该身份，但仍建议以结算页与官方公告复核。',
    };
  }
  if (!hasOfficialAnnouncement && (audience === 'RENEWAL' || audience === 'ACTIVE_SUBSCRIBER')) {
    return {
      impacted: 'UNKNOWN',
      reason: '未取得品牌官方公告前，不得将新购价格变动自动推断为老用户同步涨价。',
    };
  }
  return {
    impacted: 'NO',
    reason: '当前记录未显示覆盖该用户身份，仍需以续费结算页确认。',
  };
}

export function comparePlanSnapshots(
  prev: PlanSnapshotRecord | null,
  curr: PlanSnapshotRecord | null,
): DiffFieldResult {
  // No history at all
  if (!prev && curr) {
    return {
      field: 'plan_snapshot',
      oldValue: '无前序快照',
      newValue: `${curr.amount ?? '未知'} ${curr.currency}/${curr.billingPeriod}`,
      comparison: 'FIRST_OBSERVATION',
      percentChange: null,
      note: '首次观察基线，暂未取得足够历史记录；不得判定为涨价、降价或新增套餐。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null, // Never fill announcedAt into effectiveAt
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  // Known old value, missing new record -> UNKNOWN (never auto-discontinued!)
  if (prev && (!curr || curr.present === false)) {
    return {
      field: 'availability',
      oldValue: `${prev.amount ?? '未知'} ${prev.currency}/${prev.billingPeriod}`,
      newValue: '新快照缺失',
      comparison: 'UNKNOWN',
      percentChange: null,
      note: '缺少新期资料，状态记为待核验；不得自动判定套餐停售。',
      announcedAt: null,
      observedAt: curr?.observedAt ?? prev.observedAt,
      effectiveAt: null,
      applicableAudience: [prev.audience],
      countsAsMarketChange: false,
    };
  }

  if (!prev || !curr) {
    return {
      field: 'plan_snapshot',
      oldValue: '未知',
      newValue: '未知',
      comparison: 'UNKNOWN',
      percentChange: null,
      note: '双方快照均缺失，无法比较。',
      announcedAt: null,
      observedAt: '',
      effectiveAt: null,
      applicableAudience: ['UNKNOWN'],
      countsAsMarketChange: false,
    };
  }

  // Data entry correction must NOT count as real market change
  if (curr.isCorrection) {
    return {
      field: 'price_period',
      oldValue: `${prev.amount ?? '未知'} ${prev.currency}/${prev.billingPeriod}`,
      newValue: `${curr.amount ?? '未知'} ${curr.currency}/${curr.billingPeriod}`,
      comparison: 'CORRECTION',
      percentChange: null,
      note: '本次记录属于录入错误更正，不计入真实市场价格变化。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null,
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  // Conflicting sources
  if (curr.isConflict || prev.isConflict) {
    return {
      field: 'quota_or_price',
      oldValue: `${prev.quotaValue ?? prev.amount ?? '未知'} ${prev.quotaUnit ?? prev.currency}`,
      newValue: `${curr.quotaValue ?? curr.amount ?? '未知'} ${curr.quotaUnit ?? curr.currency}`,
      comparison: 'CONFLICT',
      percentChange: null,
      note: '同一套餐存在多份冲突来源记录，保留双方原始证据，暂停确定结论与排序。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null,
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  // Comparability checks
  if (
    prev.brandId !== curr.brandId ||
    prev.planId !== curr.planId ||
    prev.currency !== curr.currency ||
    prev.billingPeriod !== curr.billingPeriod ||
    (prev.priceBasis ?? 'listed_total') !== (curr.priceBasis ?? 'listed_total') ||
    (prev.region ?? 'ALL') !== (curr.region ?? 'ALL') ||
    prev.audience !== curr.audience
  ) {
    return {
      field: 'price_period',
      oldValue: `${prev.amount ?? '未知'} ${prev.currency}/${prev.billingPeriod} (${prev.priceBasis ?? 'listed_total'})`,
      newValue: `${curr.amount ?? '未知'} ${curr.currency}/${curr.billingPeriod} (${curr.priceBasis ?? 'listed_total'})`,
      comparison: 'INCOMPARABLE',
      percentChange: null,
      note: '比较口径不一致（周期、币种、折算方式、地区或适用用户不同），不得直接计算涨跌。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null,
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  // Same comparable basis: check amount
  if (prev.amount === null || curr.amount === null) {
    return {
      field: 'price',
      oldValue: prev.amount === null ? '未知' : String(prev.amount),
      newValue: curr.amount === null ? '未知' : String(curr.amount),
      comparison: 'UNKNOWN',
      percentChange: null,
      note: '价格字段缺失，无法确认是否变化。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null,
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  if (prev.amount === curr.amount) {
    return {
      field: 'price',
      oldValue: `${prev.amount} ${prev.currency}/${prev.billingPeriod}`,
      newValue: `${curr.amount} ${curr.currency}/${curr.billingPeriod}`,
      comparison: 'UNCHANGED',
      percentChange: 0,
      note: '在当前两期可比快照间金额一致（仅限所对比时间点，不代表长期从未调整）。',
      announcedAt: curr.announcedAt ?? null,
      observedAt: curr.observedAt,
      effectiveAt: curr.effectiveAt ?? null,
      applicableAudience: [curr.audience],
      countsAsMarketChange: false,
    };
  }

  const pct = prev.amount > 0 ? Math.round(((curr.amount - prev.amount) / prev.amount) * 10000) / 100 : null;
  return {
    field: 'price',
    oldValue: `${prev.amount} ${prev.currency}/${prev.billingPeriod}`,
    newValue: `${curr.amount} ${curr.currency}/${curr.billingPeriod}`,
    comparison: 'CHANGED',
    percentChange: pct,
    note:
      curr.effectiveAt
        ? '可比条件下确认价格发生调整。'
        : '可比条件下价格存在差异；未取得生效日期前不得将公告日期当作实际生效时间。',
    announcedAt: curr.announcedAt ?? null,
    observedAt: curr.observedAt,
    effectiveAt: curr.effectiveAt ?? null,
    applicableAudience: [curr.audience],
    countsAsMarketChange: true,
  };
}

export function evaluateSiteStatus(singleCheckUnreachable: boolean): {
  status: 'UNKNOWN' | 'DOWN';
  explanation: string;
} {
  if (singleCheckUnreachable) {
    return {
      status: 'UNKNOWN',
      explanation: '单次官网无法访问不能证明停止运营或跑路，可能涉及DNS、线路波动或更换域名。',
    };
  }
  return {
    status: 'UNKNOWN',
    explanation: '需要多时间点、多来源核验才能判断服务状态。',
  };
}
