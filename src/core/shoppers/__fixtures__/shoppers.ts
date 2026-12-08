/**
 * Test-only: the shopper reading in the shape the shipped server sends (BackOffice `ShopperReading`, `ShopperCategoryMix`,
 * camel-cased), hand-worked so that its groups add up to its totals: 1,500 members, SAR 900,000 of sales and SAR 100,000
 * of discount, by months active (600 + 300 + 200 + 100 + 80 + 70 + 50 + 30 + 25 + 20 + 15 + 10) and by frequency group
 * (600 + 500 + 300 + 100). In the promotion groups "only" is under the minimum (fewer than 20) and "mostly" is withheld,
 * as the server's minimum-count guard does it. The group names are deliberately not the server's real ones, so a test
 * can see the page draws the names it is sent and not words of its own.
 */
import type { ShopperCategoryMix, ShopperDefinition, ShopperGroup, ShopperGroupCell, ShopperReading } from '@/core/models/shoppers'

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
