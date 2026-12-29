import { z } from 'zod';
import brandsRaw from '@data/brands.json';
import promoRaw from '@data/promo.json';
import plansRaw from '@data/plans.json';
import offersRaw from '@data/offers.json';
import conflictsRaw from '@data/conflicts.json';
import eventsRaw from '@data/events.json';
import clientsRaw from '@data/clients.json';
import evidenceRaw from '@data/evidence.json';
import billingResearchRaw from '@data/billing-research.json';
import disclosureResearchRaw from '@data/disclosure-research.json';
import navRaw from '@data/navigation.json';
import siteRaw from '@data/site.json';

export const BrandSchema = z.object({
  brandId: z.string(),
  order: z.number(),
  name: z.string(),
  slug: z.string(),
  canonicalPath: z.string(),
  group: z.enum(['promo', 'neutral']),
  promoEnabled: z.boolean(),
  nonPromotional: z.boolean(),
  isPrimaryFeatured: z.boolean(),
  verificationStatus: z.string(),
  verificationSource: z.string(),
  confirmedOn: z.string(),
  historicalOnly: z.boolean(),
  foundingYear: z.string().nullable(),
  summary: z.string(),
  researchDirection: z.string(),
  rawPlanCount: z.number(),
  paymentMethods: z.string().nullable(),
  clientSummary: z.string().nullable(),
  nodeSummary: z.string().nullable(),
  publicEvidenceNote: z.string().nullable().optional(),
  paymentNotes: z.string().nullable(),
  keywords: z.array(z.string()),
  faqs: z.array(z.object({ q: z.string(), a: z.string() })),
  evidenceId: z.string(),
  performanceStatus: z.string(),
  liveSaleStatus: z.string(),
  contentHash: z.string(),
});

export const PromoSchema = z.object({
  brandId: z.string(),
  brandName: z.string(),
  promoEnabled: z.boolean(),
  promoUrl: z.string(),
  promoCode: z.string().nullable(),
  backupUrl: z.string().nullable(),
  disclosure: z.string(),
  isPrimaryFeatured: z.boolean(),
  specialNote: z.string(),
});

export const PlanSchema = z.object({
  planId: z.string(),
  brandId: z.string(),
  rawName: z.string(),
  pricePeriodText: z.string(),
  quotaText: z.string(),
  verificationTag: z.string(),
  parsedOfferCount: z.number(),
  distinctPeriodCount: z.number(),
  distinctPeriods: z.array(z.string()),
  isOneTime: z.boolean(),
  isConflict: z.boolean(),
  isEligibility: z.boolean(),
  isTopup: z.boolean(),
  isCustom: z.boolean(),
  hasTrueMonthly: z.boolean(),
  hasAnnual: z.boolean(),
  trueMonthlyPrice: z.number().nullable(),
  annualPrice: z.number().nullable(),
  lowestInitialAmount: z.number().nullable(),
  lowestInitialCurrency: z.string().nullable(),
  lowestInitialPeriod: z.string().nullable(),
  lowestAvgMonthly: z.number().nullable(),
  deviceText: z.string().nullable(),
  routeText: z.string().nullable(),
  refreshText: z.string().nullable(),
  discountText: z.string().nullable(),
  refundText: z.string().nullable(),
  positioning: z.string().nullable(),
  observationStatus: z.string(),
  confirmedOn: z.string(),
  evidenceId: z.string(),
});

export const OfferSchema = z.object({
  offerId: z.string(),
  planId: z.string(),
  brandId: z.string(),
  rawCurrency: z.string(),
  currency: z.string(),
  amount: z.number().nullable(),
  rawAmount: z.string(),
  billingPeriod: z.string(),
  avgMonthlyRaw: z.string(),
  avgMonthly: z.number().nullable(),
  verificationTag: z.string(),
});

export type Brand = z.infer<typeof BrandSchema>;
export type PromoEntry = z.infer<typeof PromoSchema>;
export type Plan = z.infer<typeof PlanSchema>;
export type Offer = z.infer<typeof OfferSchema>;

export const SITE = siteRaw;
export const NAV = navRaw;
export const BRANDS: Brand[] = z.array(BrandSchema).parse(brandsRaw);
export const PLANS: Plan[] = z.array(PlanSchema).parse(plansRaw);
export const OFFERS: Offer[] = z.array(OfferSchema).parse(offersRaw);
export const CONFLICTS = conflictsRaw;
export const EVENTS = eventsRaw;
export const CLIENTS = clientsRaw;
export const EVIDENCE = evidenceRaw;
export const BILLING_RESEARCH = billingResearchRaw;
export const DISCLOSURE_RESEARCH = disclosureResearchRaw;

const ALL_PROMO: PromoEntry[] = z.array(PromoSchema).parse(promoRaw);

export function isPromoEnabled(): boolean {
  return process.env.PROMO_ENABLED !== 'false';
}

export function isIndexable(): boolean {
  return process.env.INDEXABLE !== 'false';
}

export function getPromoForBrand(brandId: string): PromoEntry | null {
  if (!isPromoEnabled()) return null;
  const brand = BRANDS.find((b) => b.brandId === brandId);
  if (!brand || brand.nonPromotional || !brand.promoEnabled) return null;
  return ALL_PROMO.find((p) => p.brandId === brandId && p.promoEnabled) ?? null;
}

export function getAllActivePromos(): PromoEntry[] {
  if (!isPromoEnabled()) return [];
  return ALL_PROMO.filter((p) => p.promoEnabled);
}

export function getPlansByBrand(brandId: string): Plan[] {
  return PLANS.filter((p) => p.brandId === brandId);
}

export function getOffersByPlan(planId: string): Offer[] {
  return OFFERS.filter((o) => o.planId === planId);
}

export function getOffersByBrand(brandId: string): Offer[] {
  return OFFERS.filter((o) => o.brandId === brandId);
}

export function getConflictsByBrand(brandId: string) {
  return CONFLICTS.filter((c) => c.brandId === brandId);
}

export function getEventsByBrand(brandId: string) {
  return EVENTS.filter((e) => e.brandId === brandId);
}

export function getBrandBySlug(slug: string): Brand | undefined {
  return BRANDS.find((b) => b.slug === slug);
}

export function getBrandById(brandId: string): Brand | undefined {
  return BRANDS.find((b) => b.brandId === brandId);
}

export function formatDate(input: string | null | undefined): string {
  if (!input) return '待核验';
  const m = input.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1]! : input;
}

export function formatPrice(amount: number | null | undefined, currency = 'CNY'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '待核验';
  const sym = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : currency === 'HKD' ? 'HK$' : `${currency} `;
  return `${sym}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export const STATUS_LABELS_ZH: Record<string, string> = {
  REPORTED: '已报告',
  PENDING: '待核验',
  VERIFIED: '已核验',
  CONFLICT: '资料冲突',
  SUPERSEDED: '已替代',
  RETRACTED: '已撤回',
  RESOLVED: '已恢复',
  UNKNOWN: '未知',
  FIRST_OBSERVATION: '首次观察',
  UNCHANGED: '未见变化',
  CHANGED: '已变化',
  INCOMPARABLE: '口径不可比',
  CORRECTION: '误录更正',
  NEW_PURCHASE: '新购用户',
  RENEWAL: '续费用户',
  ACTIVE_SUBSCRIBER: '有效期内用户',
  untested: '未测试',
  pending_live_check: '待实核',
  historical_only: '仅历史资料',
  approved: '已核实基线',
  promo: '推广资料组',
  neutral: '中立档案组',
  owner_authorized: '授权基线资料',
};

export function statusLabelZh(status: string | null | undefined): string {
  if (!status) return '未知';
  return STATUS_LABELS_ZH[status] ?? status;
}
