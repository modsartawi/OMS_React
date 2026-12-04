/**
 * Test-only (oms 1016): the cluster-fit and availability blocks in the shape BackOffice 4680 sends them (its `## Comments`,
 * `Modules/CommandCenter/CommandCenterClusterFit.cs` on BO `t4680`). Figures are raw numbers, words come as `{ en, ar }`.
 * P166 is a pharmacy whose categories mostly fit, two sit below their cluster and one above; C0301 is a pharma (walk-in
 * only) category.
 */
import type {
  CcAvailabilityFigure,
  CcCategoryAvailability,
  CcCategoryClusterFit,
  CcClusterFitBlock,
  CcClusterFitCounts,
  CcClusterFitLine,
  CcRangeState,
  CcStockAsOf,
} from '@/core/models/command-center'

/** The server's pharma mark, both languages (review of 1016/1017: a label, no longer an English string). */
export const WALK_IN_ONLY = {
  en: 'Walk-in sales only; insurance and online not counted.',
  ar: 'مبيعات الحضور فقط؛ لا تُحتسب مبيعات التأمين والمبيعات عبر الإنترنت.',
}

/** The stock copy is the night's. */
export const stockCurrent = (): CcStockAsOf => ({ asOf: '2026-12-03', current: true, message: null })

/** The stock copy is older than the night: the server's sentence names its own day. */
export const stockOld = (): CcStockAsOf => ({
  asOf: '2026-11-29',
  current: false,
  message: {
    en: 'Stock as of 2026-11-29: the stock copy is older than the night.',
    ar: 'المخزون حتى 2026-11-29: نسخة المخزون أقدم من الليلة.',
  },
})

export const available = (): CcRangeState => ({
  state: 'available',
  night: '2026-12-03',
  dataAsOf: '2026-12-02',
  lastGood: '',
  reason: '',
  message: null,
})

/** "Not available this morning": the copy was stale; the server's sentence names the last good copy. */
export const notAvailable = (): CcRangeState => ({
  state: 'not-available',
  night: '2026-12-03',
  dataAsOf: '',
  lastGood: '2026-11-30',
  reason: 'stale',
  message: {
    en: 'Not available this morning: the supply-chain copy is more than one day old. Last good copy: 2026-11-30.',
    ar: 'غير متاح هذا الصباح: نسخة سلسلة الإمداد أقدم من يوم واحد. آخر نسخة سليمة: 2026-11-30.',
  },
})

export const counts = (over: Partial<CcClusterFitCounts> = {}): CcClusterFitCounts => ({
  places: 31,
  judged: 27,
  fit: 21,
  under: 4,
  over: 2,
  tooFewDays: 4,
  moveUpWorthSar: 184250.4,
  ...over,
})

export const line = (over: Partial<CcClusterFitLine> = {}): CcClusterFitLine => ({
  findingId: 'cf-P166-C0712',
  rank: 1,
  store: 'P166',
  storeName: 'Jeddah Corniche',
  region: 'West',
  category: 'C0712',
  categoryName: 'Sun care',
  division: 'C07',
  cluster: 3,
  mark: 'under',
  markLabel: { en: 'Cluster narrower than its sales', ar: 'عنقوده أضيق من مبيعاته' },
  moveWorthSar: 96400,
  moveUpWorthSar: 96400,
  salesSar: 412800,
  deepestGradeSalesSar: 233000,
  deepestGradeStockSar: 18200,
  rangedLines: 140,
  rangedLinesNoStock: 12,
  stockInRangeSar: 61000,
  stockDeeperSar: 9300,
  stockNotRangedSar: 4100,
  walkInOnly: null,
  ...over,
})

export const pharmaLine = (): CcClusterFitLine =>
  line({
    findingId: 'cf-P166-C0301',
    rank: 2,
    category: 'C0301',
    categoryName: 'Pain relief',
    division: 'C03',
    cluster: 2,
    mark: 'over',
    markLabel: { en: 'Cluster deeper than its sales', ar: 'عنقوده أعمق من مبيعاته' },
    moveWorthSar: 41700,
    moveUpWorthSar: 0,
    walkInOnly: WALK_IN_ONLY,
  })

const note = {
  en: 'Cluster fit is information: no colour, and no part in the flag. Walk-in till sales only; insurance and online are not counted.',
  ar: 'ملاءمة العنقود للاطلاع فقط: بلا لون، ولا تدخل في الإشارة. مبيعات الحضور فقط؛ لا تُحتسب مبيعات التأمين والمبيعات عبر الإنترنت.',
}

/** The scorecard's block: available, its counts, and its largest lines (money first). */
export function scorecardClusterFit(over: Partial<CcClusterFitBlock> = {}): CcClusterFitBlock {
  return {
    status: available(),
    colour: '',
    inFlag: false,
    counts: counts(),
    pharma: counts({ places: 6, judged: 5, fit: 4, under: 0, over: 1, tooFewDays: 1, moveUpWorthSar: 0 }),
    salesBasis: 'walk-in',
    note,
    lines: [line(), pharmaLine()],
    stock: stockCurrent(),
    ...over,
  }
}

/** The scorecard's block on a morning the copy was stale: the sentence, no figure. */
export const scorecardClusterFitNotAvailable = (): CcClusterFitBlock =>
  scorecardClusterFit({ status: notAvailable(), counts: null, pharma: null, lines: [] })

const figure = (over: Partial<CcAvailabilityFigure>): CcAvailabilityFigure => ({
  subjectType: 'category',
  key: 'C07',
  share: 0.914,
  lines: 1200,
  available: 1097,
  outOfStock: 103,
  supplierService: 41,
  neverImplemented: 17,
  recentlyReceived: 9,
  replenishmentUnderWay: 22,
  warehouseOutOfStock: 11,
  otherCause: 3,
  dataAsOf: '2026-12-02',
  ...over,
})

/** The category profile's cluster section (C07, Skin care): two matrix categories, a broken step sent twice, two lines. */
export function categoryClusterFit(over: Partial<CcCategoryClusterFit> = {}): CcCategoryClusterFit {
  return {
    status: available(),
    counts: counts({ places: 1840, judged: 1712, fit: 1290, under: 260, over: 162, tooFewDays: 128, moveUpWorthSar: 2310000 }),
    categories: [
      { category: 'C0712', categoryName: 'Sun care', counts: counts({ places: 920, fit: 650, under: 170, over: 70 }), walkInOnly: null },
      { category: 'C0301', categoryName: 'Pain relief', counts: counts({ places: 920, fit: 640, under: 90, over: 92 }), walkInOnly: WALK_IN_ONLY },
    ],
    brokenSteps: [
      { category: 'C0712', categoryName: 'Sun care', stepFrom: 3, stepTo: 4, lowerMedianSar: 52000, upperMedianSar: 48700, walkInOnly: null },
      { category: 'C0712', categoryName: 'Sun care', stepFrom: 3, stepTo: 4, lowerMedianSar: 52000, upperMedianSar: 48700, walkInOnly: null },
      { category: 'C0301', categoryName: 'Pain relief', stepFrom: 1, stepTo: 2, lowerMedianSar: 30100, upperMedianSar: 29900, walkInOnly: WALK_IN_ONLY },
    ],
    lines: [line(), pharmaLine()],
    tooFewDays: [
      line({
        findingId: '',
        rank: 0,
        store: 'P402',
        storeName: 'Dammam Corniche',
        region: 'East',
        mark: 'too_few_days',
        markLabel: { en: 'Too few days', ar: 'أيام بيع قليلة' },
        moveWorthSar: 0,
        moveUpWorthSar: 0,
        salesSar: 1850,
      }),
    ],
    salesBasis: 'walk-in',
    note,
    stock: stockCurrent(),
    ...over,
  }
}

/** The category profile's availability section: the category, the chain and (narrowed to West) the region. */
export function categoryAvailability(over: Partial<CcCategoryAvailability> = {}): CcCategoryAvailability {
  return {
    status: available(),
    category: figure({}),
    chain: figure({ subjectType: 'chain', key: 'chain', share: 0.887, lines: 9800, available: 8693 }),
    region: figure({ subjectType: 'region', key: 'West', share: 0.861, lines: 2100, available: 1808 }),
    ...over,
  }
}

/** A reader restricted to their stores: the availability figures are chain-wide, so the server sends its sentence instead. */
export const restrictedAvailability = (): CcCategoryAvailability => ({
  status: {
    ...available(),
    state: 'not-available',
    message: {
      en: 'Availability is stored chain-wide, by region and by top-level category: it is not shown to a reader restricted to their stores.',
      ar: 'يُحفظ التوفر على مستوى السلسلة وحسب المنطقة والفئة الرئيسية: لا يُعرض لقارئ مقيَّد بفروعه.',
    },
  },
  category: null,
  chain: null,
  region: null,
})
