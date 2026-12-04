/**
 * Test-only: a store profile in the shape the shipped server sends (`GET CommandCenter/StoreProfile/{store}?period=`,
 * BackOffice `CommandCenterStoreProfile` / `CommandCenterStoreProfileSection` / `CommandCenterStoreProfileColumn`): every
 * section a labelled table, titles, notes and column labels in both languages (`{ en, ar }`), cells as raw values keyed
 * by column (a number, a text, a flag or null), each column's unit. Column keys, units and words as
 * `CommandCenterStoreProfileService` / `CommandCenterStoreProfileText` write them. The figures follow the asked period,
 * so a test can see a period change bring the other period's figures.
 */
import type { AnalyticsLabel } from '@/core/models/analytics'
import type { CcCellValue, CcProfileColumn, CcProfileSection, CcStoreProfile } from '@/core/models/command-center'

const L = (en: string, ar: string): AnalyticsLabel => ({ en, ar })
const col = (key: string, label: AnalyticsLabel, unit = 'text'): CcProfileColumn => ({ key, label, unit })

const T = {
  code: L('Code', 'الرمز'),
  measure: L('Measure', 'المقياس'),
  labelAr: L('Label (Arabic)', 'التسمية (عربي)'),
  value: L('Value', 'القيمة'),
  lastYear: L('Same weeks last year', 'الأسابيع نفسها من العام الماضي'),
  change: L('Change against last year', 'التغير عن العام الماضي'),
  peerMedian: L('Peer median', 'وسيط النظراء'),
  category: L('Category', 'الفئة'),
  sales: L('Sales (SAR, including VAT)', 'المبيعات (ريال، شاملة الضريبة)'),
  share: L('Share', 'الحصة'),
  peerShare: L('Peer median share', 'وسيط حصة النظراء'),
  difference: L('Difference from the peer median', 'الفرق عن وسيط النظراء'),
  payerType: L('Payer type', 'نوع الجهة الدافعة'),
  netSales: L('Net till sales (SAR, including VAT)', 'صافي مبيعات نقاط البيع (ريال، شاملة الضريبة)'),
  rank: L('Rank', 'الترتيب'),
  item: L('Item', 'الصنف'),
  itemName: L('Product', 'المنتج'),
  units: L('Units sold', 'الوحدات المباعة'),
  cumulative: L('Cumulative share', 'الحصة التراكمية'),
  inTop80: L('Within the 80% of sales', 'ضمن 80% من المبيعات'),
  sentence: L('Observation', 'الملاحظة'),
  sentenceAr: L('Observation (Arabic)', 'الملاحظة (عربي)'),
  peerValue: L('Peer figure', 'رقم النظراء'),
}

const section = (key: string, title: AnalyticsLabel, sheet: string, columns: CcProfileColumn[], rows: Record<string, CcCellValue>[], note: AnalyticsLabel | null = null): CcProfileSection => ({
  key,
  title,
  sheet,
  note,
  notAvailable: false,
  state: 'available',
  lastGood: '',
  columns,
  rows,
})

/** The period's own figures: the server reads them live for the asked period. */
const figures = {
  'rolling-4-weeks': { sales: 412000, lastYear: 388000, skin: 51800 },
  'year-to-date': { sales: 4900000, lastYear: 4420000, skin: 610000 },
  dates: { sales: 233000, lastYear: 219000, skin: 29100 },
} as const

const spans = {
  'rolling-4-weeks': ['2026-10-25', '2026-11-21', '2025-10-26', '2025-11-22'],
  'year-to-date': ['2026-01-01', '2026-11-21', '2025-01-02', '2025-11-22'],
  dates: ['2026-10-01', '2026-10-14', '2025-10-02', '2025-10-15'],
} as const

export function storeFixture({ period = 'rolling-4-weeks' }: { period?: keyof typeof figures } = {}): CcStoreProfile {
  const f = figures[period]
  const [from, to, lastYearFrom, lastYearTo] = spans[period]
  return {
    store: 'P166',
    peerGroup: 'B / Center',
    peers: 41,
    periodKind: period,
    from,
    to,
    lastYearFrom,
    lastYearTo,
    night: '2026-11-21',
    moneyBasis: 'Sales in SAR including VAT; discounts excluding VAT, as the till keeps them.',
    band: null,
    sections: [
      section(
        'headline',
        L('Headline and peers', 'الملخص والنظراء'),
        'Headline',
        [col('measure', T.code), col('label', T.measure), col('labelAr', T.labelAr), col('value', T.value, 'number'), col('lastYear', T.lastYear, 'number'), col('change', T.change, 'share'), col('peerMedian', T.peerMedian, 'number')],
        [
          { measure: 'net-sales', label: 'Net till sales (SAR, including VAT)', labelAr: 'صافي مبيعات نقاط البيع (ريال، شاملة الضريبة)', value: f.sales, lastYear: f.lastYear, change: Math.round((f.sales / f.lastYear - 1) * 1e6) / 1e6, peerMedian: 355000 },
          { measure: 'basket', label: 'Average basket (SAR, including VAT)', labelAr: 'متوسط السلة (ريال، شاملة الضريبة)', value: 61.4, lastYear: 59.875, change: 0.025469, peerMedian: null },
        ],
        L('The pharmacy against the same weeks last year and its peer group.', 'الصيدلية مقابل الأسابيع نفسها من العام الماضي ومجموعة نظرائها.'),
      ),
      section(
        'category-mix',
        L('Mix by category', 'المزيج حسب الفئة'),
        'Category mix',
        [col('category', T.category), col('value', T.sales, 'sar'), col('share', T.share, 'share'), col('peerMedianShare', T.peerShare, 'share'), col('difference', T.difference, 'share')],
        [
          { category: 'Skin care', value: f.skin, share: 0.126, peerMedianShare: 0.112, difference: 0.014 },
          { category: 'Hair care', value: 30200, share: 0.073, peerMedianShare: 0.08, difference: -0.007 },
        ],
      ),
      section(
        'payer-type-mix',
        L('Mix by payer type', 'المزيج حسب نوع الجهة الدافعة'),
        'Payer type mix',
        [col('payerType', T.code), col('label', T.payerType), col('labelAr', T.labelAr), col('value', T.netSales, 'sar'), col('share', T.share, 'share')],
        [
          { payerType: 'cash', label: 'Cash', labelAr: 'نقدي', value: 156000, share: 0.38 },
          { payerType: 'insurance', label: 'Insurance', labelAr: 'تأمين', value: 256000, share: 0.62 },
        ],
      ),
      {
        ...section('private-label-mix', L('Mix by private label', 'المزيج حسب العلامة الخاصة'), 'Private label mix', [], []),
        notAvailable: true,
        state: 'not-yet',
        note: L(
          'Not available yet: the private-label flag is not in the item dimension; it is shown as soon as the field is checked and added.',
          'غير متاح بعد: علامة العلامة الخاصة ليست في بُعد الأصناف؛ تُعرض حالما يُتحقق من الحقل ويُضاف.',
        ),
      },
      section(
        'products',
        L('Products', 'الأصناف'),
        'Products',
        [col('rank', T.rank, 'count'), col('item', T.item), col('itemName', T.itemName), col('category', T.category), col('value', T.sales, 'sar'), col('units', T.units, 'number'), col('share', T.share, 'share'), col('cumulativeShare', T.cumulative, 'share'), col('inTop80', T.inTop80, 'flag')],
        [
          { rank: 1, item: '100234', itemName: 'Sunscreen SPF 50', category: 'Skin care', value: 9800, units: 140, share: 0.62, cumulativeShare: 0.62, inTop80: true },
          { rank: 2, item: '100877', itemName: 'Night cream', category: 'Skin care', value: 4800, units: 60, share: 0.3, cumulativeShare: 0.92, inTop80: false },
          { rank: 3, item: '100911', itemName: 'Shampoo', category: 'Hair care', value: 1200, units: 31, share: 0.08, cumulativeShare: 1, inTop80: false },
        ],
      ),
      section(
        'observations',
        L('Observations', 'الملاحظات'),
        'Observations',
        [col('measure', T.code), col('sentence', T.sentence), col('sentenceAr', T.sentenceAr), col('value', T.value, 'number'), col('peerValue', T.peerValue, 'number')],
        [
          {
            measure: 'insurance-share',
            sentence: 'Insurance is a far larger share of sales here than at its peers.',
            sentenceAr: 'حصة التأمين من المبيعات هنا أكبر بكثير منها لدى نظرائها.',
            value: 0.62,
            peerValue: 0.41,
          },
        ],
      ),
    ],
  }
}
