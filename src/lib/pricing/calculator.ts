export interface BillingCalcInput {
  amount: number;
  periodMonths: number;
  hasTrueMonthlyOption: boolean;
  monthlyPrice?: number | null;
  renewalAmount?: number | null;
  currency?: string;
}

export interface BillingCalcResult {
  initialPayment: number;
  avgMonthly: number;
  trueMonthlyPrice: number | null;
  eligibleForMonthlyRanking: boolean;
  renewalAmount: number | null;
  currency: string;
  note: string;
}

export function calculateBilling(input: BillingCalcInput): BillingCalcResult {
  const currency = input.currency ?? 'CNY';
  const months = input.periodMonths > 0 ? input.periodMonths : 1;
  const avgMonthly = Math.round((input.amount / months) * 100) / 100;
  const eligible = input.hasTrueMonthlyOption && input.monthlyPrice !== undefined && input.monthlyPrice !== null;

  return {
    initialPayment: input.amount,
    avgMonthly,
    trueMonthlyPrice: eligible ? (input.monthlyPrice ?? null) : null,
    eligibleForMonthlyRanking: eligible,
    renewalAmount: input.renewalAmount ?? null,
    currency,
    note: eligible
      ? '存在经核验的真实单月购买分支，可纳入真实月付筛选。'
      : '仅支持多月/年付/按次结算，无单月购买分支；仅展示折算月均，不纳入真实月付榜。',
  };
}

export interface TrafficCalcInput {
  valueGB: number;
  multiplier: number;
  inputIsAlreadyBilled: boolean;
  quotaGB?: number | null;
}

export interface TrafficCalcResult {
  actualTransferGB: number | null;
  billedGB: number;
  remainingGB: number | null;
  usagePct: number | null;
  warning: string | null;
}

export function calculateTraffic(input: TrafficCalcInput): TrafficCalcResult {
  const mult = input.multiplier > 0 ? input.multiplier : 1;
  const val = Math.max(0, input.valueGB);

  // Already billed input MUST NOT be multiplied again!
  const billedGB = input.inputIsAlreadyBilled ? val : Math.round(val * mult * 1000) / 1000;
  const actualTransferGB = input.inputIsAlreadyBilled ? Math.round((val / mult) * 1000) / 1000 : val;

  let remainingGB: number | null = null;
  let usagePct: number | null = null;
  if (input.quotaGB && input.quotaGB > 0) {
    remainingGB = Math.round((input.quotaGB - billedGB) * 1000) / 1000;
    usagePct = Math.round((billedGB / input.quotaGB) * 10000) / 100;
  }

  return {
    actualTransferGB,
    billedGB,
    remainingGB,
    usagePct,
    warning: input.inputIsAlreadyBilled
      ? '输入值已为计费流量，计算器未重复乘以倍率。'
      : mult !== 1
        ? `按实际传输量 ${val} GB × ${mult} 倍率折算计费量 ${billedGB} GB。`
        : null,
  };
}

export function interpretDeviceLimit(rawText: string | null | undefined): {
  status: 'UNLIMITED_STATED' | 'LIMITED' | 'UNKNOWN';
  label: string;
} {
  if (!rawText || !rawText.trim()) {
    return { status: 'UNKNOWN', label: '未知（不得自动推断为无限设备）' };
  }
  const t = rawText.trim();
  if (/分歧|冲突|待核/.test(t)) {
    return { status: 'UNKNOWN', label: '资料分歧/待核验' };
  }
  if (/不限设备|不限制|无限制|多设备不限量/.test(t)) {
    return { status: 'UNLIMITED_STATED', label: '商家声明不限（需区分在线IP与并发）' };
  }
  return { status: 'LIMITED', label: t };
}

export function isCouponActive(expiresAt: string | null | undefined, today: string): boolean {
  if (!expiresAt) return true; // no expiry stated; treat as pending live check, not expired
  return expiresAt >= today;
}

export function calculatePerformanceSuccessRate(success: number, failed: number, notRun: number): {
  validAttempts: number;
  notRun: number;
  successRatePct: number | null;
  display: string;
} {
  const validAttempts = Math.max(0, success) + Math.max(0, failed);
  if (validAttempts === 0) {
    return {
      validAttempts: 0,
      notRun: Math.max(0, notRun),
      successRatePct: null,
      display: '未知',
    };
  }
  const pct = Math.round((Math.max(0, success) / validAttempts) * 10000) / 100;
  return {
    validAttempts,
    notRun: Math.max(0, notRun),
    successRatePct: pct,
    display: `${pct}%`,
  };
}
