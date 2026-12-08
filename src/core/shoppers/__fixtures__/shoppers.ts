/**
 * Test-only: the shopper reading in the shape the shipped server sends (BackOffice `ShopperReading`, `ShopperCategoryMix`,
 * camel-cased), hand-worked so that its groups add up to its totals: 1,500 members, SAR 900,000 of sales and SAR 100,000
 * of discount, by months active (600 + 300 + 200 + 100 + 80 + 70 + 50 + 30 + 25 + 20 + 15 + 10) and by frequency group
 * (600 + 500 + 300 + 100). In the promotion groups "only" is under the minimum (fewer than 20) and "mostly" is withheld,
 * as the server's minimum-count guard does it. The group names are deliberately not the server's real ones, so a test
 * can see the page draws the names it is sent and not words of its own.
 */
import type {
  PromotionBuyerPart,
  PromotionBuyers,
  PromotionCameBack,
  ShopperCategoryMix,
  ShopperDefinition,
  ShopperGroup,
  ShopperGroupCell,
  ShopperReading,
} from '@/core/models/shoppers'

const figures = (members: number | null, sales: number | null, discount: number | null, extra: Partial<ShopperGroup> = {}) => ({
  members,
  fewerThan: null,
  withheld: false,
  sales,
  discount,
  depth: sales !== null && discount !== null ? discount / (sales + discount) : null,
  ...extra,
})

export const FREQUENCY: ShopperGroup[] = [
  { group: 'one_time', en: 'Once only', ar: 'مرة فقط', ...figures(600, 150000, 10000) },
  { group: 'occasional', en: 'Now and then', ar: 'بين حين وآخر', ...figures(500, 250000, 30000) },
  { group: 'repeat', en: 'Comes back', ar: 'يعود', ...figures(300, 300000, 35000) },
  { group: 'regular', en: 'Every month', ar: 'كل شهر', ...figures(100, 200000, 25000) },
]

export const PROMOTION: ShopperGroup[] = [
  { group: 'too_few_visits', en: 'Too few visits', ar: 'زيارات قليلة', ...figures(700, 300000, 20000) },
  { group: 'never', en: 'Never on promotion', ar: 'لا يشتري بعرض أبداً', ...figures(300, 250000, 0) },
  { group: 'mixes', en: 'Mixes', ar: 'يمزج', ...figures(350, 220000, 40000) },
  { group: 'mostly', en: 'Mostly on promotion', ar: 'غالباً بعرض', ...figures(null, null, null, { withheld: true }) },
  { group: 'only', en: 'Only on promotion', ar: 'بعرض فقط', ...figures(null, null, null, { fewerThan: 20 }) },
]

const cell = (frequency: string, promotion: string, members: number | null, extra: Partial<ShopperGroupCell> = {}): ShopperGroupCell => ({
  frequency,
  promotion,
  ...figures(members, members === null ? null : members * 100, members === null ? null : members * 10),
  ...extra,
})

export const BOTH: ShopperGroupCell[] = FREQUENCY.flatMap((f) =>
  PROMOTION.map((p) => (p.group === 'only' ? cell(f.group, p.group, null, { fewerThan: 20 }) : p.group === 'mostly' ? cell(f.group, p.group, null, { withheld: true }) : cell(f.group, p.group, 0))),
)

export const DEFINITIONS: ShopperDefinition[] = [
  { term: 'member', en: 'A member is a loyalty number on a receipt (server words).', ar: 'العضو رقم ولاء على إيصال (كلمات الخادم).' },
  { term: 'fewer', en: 'A group of fewer than 20 members shows no count (server words).', ar: 'المجموعة التي تضم أقل من 20 عضواً لا يظهر لها عدد (كلمات الخادم).' },
  { term: 'one_time', en: 'Once only: a member who shopped in 1 month (server words).', ar: 'مرة فقط: عضو تسوق في شهر واحد (كلمات الخادم).' },
]

const MONTHS = [600, 300, 200, 100, 80, 70, 50, 30, 25, 20, 15, 10]

export function readingFixture(): ShopperReading {
  return {
    available: true,
    windowFrom: '2026-01-01',
    windowTo: '2026-11-30',
    asOf: '2026-12-07',
    minMembers: 20,
    totals: {
      members: 1500,
      fewerThan: null,
      sales: 900000,
      discount: 100000,
      depth: 0.1,
      shoppingDays: 9100,
      promotionDays: 3100,
      receipts: 9800,
      promotionReceipts: 3300,
      sharedNumbers: 42,
      sharedFewerThan: null,
      sharedSales: 61000,
      sharedDiscount: 7000,
    },
    byMonthsActive: MONTHS.map((members, i) => ({
      months: i + 1,
      members,
      fewerThan: null,
      withheld: false,
      sales: members * 600,
      discount: members * 66,
      depth: 0.1,
      shoppingDays: members * 6,
      promotionDays: members * 2,
      receipts: members * 6,
      promotionReceipts: members * 2,
    })),
    byFrequencyGroup: FREQUENCY,
    byPromotionGroup: PROMOTION,
    byBothGroups: BOTH,
    coverage: [
      { category: 'Skin care', sales: 500000, discount: 60000, salesWithMember: 300000, discountWithMember: 40000, share: 0.6, discountShare: 0.6667, members: 900, fewerThan: null, withheld: false },
      { category: 'Baby care', sales: 80000, discount: 5000, salesWithMember: null, discountWithMember: null, share: null, discountShare: null, members: null, fewerThan: 20, withheld: false },
    ],
    coverageTotal: { categoriesLeftOut: 1, sales: 500000, discount: 60000, salesWithMember: 300000, discountWithMember: 40000, share: 0.6, discountShare: 0.6667, sharedSales: 61000, sharedDiscount: 7000 },
    sensitivity: [
      {
        group: 'one_time',
        monthsActive: '1',
        scored: 400,
        fewerThan: null,
        withheld: false,
        bands: [
          { band: 'much_less', members: 50, fewerThan: null, withheld: false },
          { band: 'less', members: 100, fewerThan: null, withheld: false },
          { band: 'same', members: 150, fewerThan: null, withheld: false },
          { band: 'more', members: null, fewerThan: null, withheld: true },
          { band: 'much_more', members: null, fewerThan: 20, withheld: false },
        ],
      },
    ],
    definitions: DEFINITIONS,
  }
}

/** A category's mix (`ShopperCategoryMix`), beside the chain's as {@link readingFixture} has it. */
export function categoryMixFixture(over: Partial<ShopperCategoryMix> = {}): ShopperCategoryMix {
  const chain = readingFixture()
  return {
    available: true,
    reason: '',
    found: true,
    level: 'category',
    category: 'Skin care',
    classB: '',
    windowFrom: '2026-01-01',
    windowTo: '2026-11-30',
    asOf: '2026-12-07',
    minMembers: 20,
    buyers: figures(900, 300000, 40000),
    byFrequencyGroup: [
      { ...FREQUENCY[0], ...figures(310, 50000, 5000) },
      { ...FREQUENCY[1], ...figures(290, 90000, 11000) },
      { ...FREQUENCY[2], ...figures(220, 100000, 14000) },
      { ...FREQUENCY[3], ...figures(80, 60000, 10000) },
    ],
    byPromotionGroup: [
      { ...PROMOTION[0], ...figures(400, 100000, 9000) },
      { ...PROMOTION[1], ...figures(200, 90000, 0) },
      { ...PROMOTION[2], ...figures(250, 80000, 21000) },
      { ...PROMOTION[3], ...figures(null, null, null, { withheld: true }) },
      { ...PROMOTION[4], ...figures(null, null, null, { fewerThan: 20 }) },
    ],
    byBothGroups: BOTH,
    chain: { buyers: figures(1500, 900000, 100000), byFrequencyGroup: chain.byFrequencyGroup, byPromotionGroup: chain.byPromotionGroup },
    definitions: [
      ...DEFINITIONS,
      { term: 'chain_wide', en: 'Counted over the whole chain (server words).', ar: 'يُعدّ على مستوى السلسلة كلها (كلمات الخادم).' },
    ],
    ...over,
  }
}

/** The buyer classes as the promotion read sends them (`PromotionBuyerPart.ByClass`), names deliberately not the server's:
 * 700 + 300 + 480 shown, "new to the category" fewer than 20 and "new to the product" withheld beside it. */
export const CLASSES: ShopperGroup[] = [
  { group: 'already_buying', en: 'Kept buying', ar: 'ظل يشتري', ...figures(700, 420000, 40000) },
  { group: 'lapsed', en: 'Had stopped', ar: 'كان قد توقف', ...figures(300, 180000, 20000) },
  { group: 'new_to_product', en: 'First time on the item', ar: 'أول مرة على الصنف', ...figures(null, null, null, { withheld: true }) },
  { group: 'new_to_category', en: 'First time in the category', ar: 'أول مرة في الفئة', ...figures(null, null, null, { fewerThan: 20 }) },
]

export const BUYER_DEFINITIONS: ShopperDefinition[] = [
  { term: 'buyers', en: 'Buyers are loyalty numbers that bought the promotion (server words).', ar: 'المشترون أرقام ولاء اشترت العرض (كلمات الخادم).' },
  { term: 'not_needed', en: 'Whether a sale needed the promotion is not read here (server words).', ar: 'لا يُقرأ هنا إن كان البيع يحتاج إلى العرض (كلمات الخادم).' },
  { term: 'came_back', en: 'Came back: bought again at the regular price (server words).', ar: 'عادوا: اشتروا مرة أخرى بالسعر العادي (كلمات الخادم).' },
  { term: 'history_short', en: 'The history is short, so a buyer may read newer (server words).', ar: 'التاريخ قصير، فقد يبدو المشتري أحدث (كلمات الخادم).' },
]

const cameBack = (state: string, over: Partial<PromotionCameBack> = {}): PromotionCameBack => ({
  state,
  windowFrom: '2026-11-01',
  windowTo: '2026-12-26',
  days: 56,
  promotionDays: 0,
  byClass: [],
  ...over,
})

const item = (code: string, members: number | null, back: PromotionCameBack, extra: Partial<PromotionBuyerPart['buyers']> = {}): PromotionBuyerPart => ({
  item: code,
  buyers: { ...figures(members, members === null ? null : members * 500, members === null ? null : members * 50), ...extra },
  withoutNumber: { invoices: 40, fewerThan: null, withheld: false, sales: 12000, discount: 1300 },
  byClass: [],
  byFrequencyGroup: [],
  byPromotionGroup: [],
  cameBack: back,
})

/** A promotion read's `buyers` section (BO `PromotionBuyers`), read: the whole adds up to {@link FREQUENCY} and
 * {@link PROMOTION}; one item per came-back state, the measured one with a class under the minimum. */
export function promotionBuyersFixture(over: Partial<PromotionBuyers> = {}): PromotionBuyers {
  return {
    state: 'read',
    minMembers: 20,
    firstDay: '2026-10-01',
    lastDay: '2026-10-31',
    asOf: '2026-12-07',
    historyShort: false,
    whole: {
      item: '',
      buyers: figures(1500, 900000, 100000),
      withoutNumber: { invoices: 640, fewerThan: null, withheld: false, sales: 210000, discount: 20000 },
      byClass: CLASSES,
      byFrequencyGroup: FREQUENCY,
      byPromotionGroup: PROMOTION,
    },
    items: [
      item(
        '100200300',
        120,
        cameBack('measured', {
          promotionDays: 3,
          buyers: { members: 45, fewerThan: null, withheld: false, share: 0.375 },
          byClass: [
            { group: 'already_buying', en: 'Kept buying', ar: 'ظل يشتري', members: 25, fewerThan: null, withheld: false, share: 0.4098 },
            { group: 'lapsed', en: 'Had stopped', ar: 'كان قد توقف', members: null, fewerThan: 20, withheld: false, share: null },
          ],
        }),
      ),
      item('100200301', 90, cameBack('too_early')),
      item('100200302', 60, cameBack('no_regular_period', { promotionDays: 50 })),
      item('100200303', null, cameBack('unavailable', { windowFrom: '', windowTo: '', days: 0 }), { fewerThan: 20 }),
    ],
    definitions: BUYER_DEFINITIONS,
    ...over,
  }
}
