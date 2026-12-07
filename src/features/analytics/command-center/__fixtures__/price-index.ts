/**
 * Test-only: the price index in the shape the shipped server sends (BackOffice 4774 `CommandCenterCategoryPriceIndex`, 4776
 * `CommandCenterCategoryManagerView` / `CommandCenterCategoryManagerList`): indexes as shares (1.042 = 104.2), coverage a
 * share, every figure not known null, sentences in both languages as `CommandCenterPriceIndexReads` writes them.
 */
import type {
  CcCategoryManagerList,
  CcCategoryManagerView,
  CcCategoryPriceIndex,
  CcPriceIndexLine,
} from '@/core/models/command-center-price-index'
import type { CcCategoryProfile } from '@/core/models/command-center'
import { categoryFixture } from './category'

export const BASIS = {
  en: 'One price for the kingdom (the reference store’s): the same for every region and pharmacy. We are 100; above 100 the competitor is dearer. Weighted by our walk-in units of the 30 days before the day.',
  ar: 'سعر واحد للمملكة (سعر الفرع المرجعي): هو نفسه لكل منطقة وصيدلية. نحن 100؛ أعلى من 100 يعني أن المنافس أغلى. مرجّح بوحداتنا المباعة في الفروع خلال الثلاثين يوماً السابقة لليوم.',
}

export const NOT_MATCHED = {
  en: 'Not available: no product of this category is matched with this competitor.',
  ar: 'غير متاح: لا يوجد صنف من هذه الفئة مطابق لدى هذا المنافس.',
}

export const NO_NIGHT = { en: 'Not available yet: no night has read the price index.', ar: 'غير متاح بعد: لم تقرأ أي ليلة مؤشر الأسعار.' }

export const tooFewWords = (coverage: string) => ({
  en: `Coverage ${coverage} of the category's sales, under 10%: too few products to read.`,
  ar: `التغطية ${coverage} من مبيعات الفئة، أقل من 10%: عدد الأصناف قليل جداً للقراءة.`,
})

/** A competitor whose figures are shown. */
export const shownLine = (competitor: string, o: Partial<CcPriceIndexLine> = {}): CcPriceIndexLine => ({
  competitor,
  shelf: 1.042,
  paid: 1.018,
  shelfWeek: 1.038,
  paidWeek: 1.021,
  shelfLastWeek: 1.031,
  paidLastWeek: 1.005,
  items: 412,
  coverage: 0.36,
  tooFew: false,
  notAvailable: false,
  message: null,
  ...o,
})

/** Under the coverage limit: the indexes are null, the coverage kept, the server's sentence instead. */
export const tooFewLine = (competitor: string): CcPriceIndexLine => ({
  ...shownLine(competitor),
  shelf: null,
  paid: null,
  shelfWeek: null,
  paidWeek: null,
  shelfLastWeek: null,
  paidLastWeek: null,
  items: 9,
  coverage: 0.042,
  tooFew: true,
  message: tooFewWords('4.2%'),
})

export const COVERAGE_NOT_KNOWN = {
  en: "Coverage not known: the night read the prices before the day's sales were ready.",
  ar: 'التغطية غير معروفة: قُرئت الأسعار قبل أن تكتمل مبيعات اليوم.',
}

/** Coverage not known (BO spec 4773): the figures shown, `coverage` null, and the server's sentence saying why. */
export const coverageNotKnownLine = (competitor: string, o: Partial<CcPriceIndexLine> = {}): CcPriceIndexLine =>
  shownLine(competitor, { coverage: null, message: COVERAGE_NOT_KNOWN, ...o })

/** No matched product: every figure null. */
export const notMatchedLine = (competitor: string): CcPriceIndexLine => ({
  ...tooFewLine(competitor),
  items: 0,
  coverage: null,
  tooFew: false,
  notAvailable: true,
  message: NOT_MATCHED,
})

export function priceIndexFixture(o: Partial<CcCategoryPriceIndex> = {}): CcCategoryPriceIndex {
  return {
    available: true,
    night: '2026-12-03',
    dataAsOf: '2026-12-03',
    message: null,
    coverageLimit: 0.1,
    basis: BASIS,
    competitors: [
      // Dearer than us on the day's paid index, cheaper than us, and level (100.0 as shown).
      shownLine('NAHDI'),
      shownLine('ORANGE', { shelf: 0.991, paid: 0.976, shelfWeek: 0.984, paidWeek: 0.981, paidLastWeek: 0.995, coverage: 0.28, items: 301 }),
      shownLine('UNITED', { shelf: 1.0003, paid: 0.99996, paidWeek: 1.0, paidLastWeek: null }),
    ],
    canOpenPriceRoom: true,
    ...o,
  }
}

/** A top-level profile with the switch on: the price section before "not available", and no price line in that list. */
export function pricedCategoryFixture(priceIndex: CcCategoryPriceIndex = priceIndexFixture()): CcCategoryProfile {
  const profile = categoryFixture()
  return {
    ...profile,
    sections: ['sales', 'second-level', 'product-health', 'promotion', 'selling', 'price-index', 'not-available'],
    priceIndex,
    notAvailable: profile.notAvailable.filter((n) => n.section !== 'price-index'),
  }
}

export function managerViewFixture(o: Partial<CcCategoryManagerView> = {}): CcCategoryManagerView {
  return {
    manager: { userId: 'U123', name: 'Category manager one', categoryManagers: ['MANAGER ONE'] },
    isMe: true,
    unowned: false,
    managersAvailable: true,
    night: '2026-12-03',
    dataAsOf: '2026-12-03',
    priceIndexAvailable: true,
    priceIndexMessage: null,
    coverageLimit: 0.1,
    basis: BASIS,
    priceAlertsAvailable: true,
    clusterAlertsShown: true,
    canOpenPriceRoom: true,
    categories: [
      {
        category: 'BABY CARE',
        categoryCode: 'A001',
        competitors: [shownLine('NAHDI'), tooFewLine('ORANGE')],
        priceAlerts: { open: 7 },
        clusterAlerts: { open: 3, overdue: 1 },
      },
      {
        category: 'SKIN CARE',
        categoryCode: 'A007',
        competitors: [shownLine('NAHDI', { paid: 0.962, paidWeek: 0.97, paidLastWeek: 0.99 }), notMatchedLine('ORANGE')],
        priceAlerts: { open: 0 },
        clusterAlerts: { open: 0, overdue: 0 },
      },
    ],
    ...o,
  }
}

/** The same page while cluster alerts are off: the flag false and the member ABSENT from every category. */
export function withoutClusterAlerts(view: CcCategoryManagerView = managerViewFixture()): CcCategoryManagerView {
  return {
    ...view,
    clusterAlertsShown: false,
    categories: view.categories.map(({ clusterAlerts: _absent, ...rest }) => rest),
  }
}

export function managerListFixture(o: Partial<CcCategoryManagerList> = {}): CcCategoryManagerList {
  return {
    managersAvailable: true,
    managers: [
      { userId: 'U123', name: 'Category manager one', categoryManagers: ['MANAGER ONE'], categories: 2 },
      { userId: 'U456', name: null, categoryManagers: ['MANAGER TWO'], categories: 1 },
    ],
    unownedCategories: 4,
    ...o,
  }
}
