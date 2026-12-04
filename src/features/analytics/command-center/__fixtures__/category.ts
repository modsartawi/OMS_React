/**
 * Test-only: a category profile in the shape the shipped server sends (`GET CommandCenter/Category`, BackOffice
 * `CommandCenterCategoryProfile` and its parts): a typed answer, not tables — the warehouse's category names, raw
 * numbers (shares and growth as fractions), the section keys in the server's order, and the phase-1 "not available
 * yet" list with the server's (English) reasons, as `CommandCenterCategoryProfileService.NotAvailableYet` writes them.
 * The figures follow the narrowing, so a test can see every section carry the narrowing's figures.
 */
import type { CcCategoryLevel, CcCategoryLine, CcCategoryProfile, CcScope, CcSellingLine } from '@/core/models/command-center'

/** The narrowing's own figures: the server reads them live for the chain, the region or the pharmacy. */
const figures = (scope: CcScope) =>
  scope.kind === 'store'
    ? { sales: 38400, units: 1210, stock: 61000, promo: 0.22 }
    : scope.kind === 'region'
      ? { sales: 1100000, units: 35800, stock: 1900000, promo: 0.27 }
      : { sales: 4200000, units: 131500, stock: 7600000, promo: 0.25 }

const line = (category: string, classB: string, salesValue: number, share: number | null, growth: number | null, isThis = false): CcCategoryLine => ({
  category,
  classB,
  isThis,
  salesValue,
  units: Math.round(salesValue / 32),
  share,
  growth,
})

const selling = (key: string, direction: string, share: number, peerMedian: number, rank: number, region = 'West'): CcSellingLine => ({
  key,
  peerGroup: key.startsWith('P') ? 'B / West' : '',
  region,
  categorySales: 41000,
  totalSales: 320000,
  share,
  peerMedian,
  difference: Math.round((share - peerMedian) * 1e6) / 1e6,
  direction,
  rank,
})

export const NOT_AVAILABLE_YET = [
  { section: 'margin', reason: 'Not available yet: finance has not named the cost to use for margin.' },
  { section: 'availability', reason: 'Not available yet: availability needs the stock kept every night, which the warehouse does not hold yet.' },
  { section: 'price-index', reason: 'Not available yet: the price index covers only the watched items, from the price room.' },
  { section: 'private-label', reason: 'Not available yet: the private-label flag is not in the item dimension; it is shown as soon as the field is checked and added.' },
]

export function categoryFixture({ level = 'top', scope = { kind: 'chain' } }: { level?: CcCategoryLevel; scope?: CcScope } = {}): CcCategoryProfile {
  const f = figures(scope)
  const top = level === 'top'
  return {
    level,
    category: 'Skin care',
    classB: top ? '' : 'Face care',
    isUnclassified: false,
    filter: scope.kind === 'store' ? 'pharmacy' : scope.kind,
    filterKey: scope.kind === 'store' ? scope.storeCode : scope.kind === 'region' ? scope.region : '',
    from: '2026-10-25',
    to: '2026-11-21',
    moneyBasis: 'Sales in SAR including VAT; discounts excluding VAT, as the till keeps them; stock at cost.',
    sections: top ? ['sales', 'second-level', 'product-health', 'promotion', 'selling', 'not-available'] : ['sales', 'product-health', 'promotion', 'selling', 'not-available'],
    sales: {
      salesValue: f.sales,
      units: f.units,
      share: 0.112,
      growth: 0.041,
      sales90: f.sales * 3,
      salesPrevious90: Math.round((f.sales * 3) / 1.041),
      growthFrom: '2026-08-24',
      growthTo: '2026-11-21',
      growthPreviousFrom: '2026-05-26',
      growthPreviousTo: '2026-08-23',
      beside: top
        ? [line('Skin care', '', f.sales, 0.112, 0.041, true), line('Hair care', '', 3000000, 0.08, -0.013)]
        : [line('Skin care', 'Face care', f.sales, 0.42, 0.05, true), line('Skin care', 'Sun care', 900000, 0.21, 0.12)],
    },
    secondLevel: top ? [line('Skin care', 'Face care', 1764000, 0.42, 0.05), line('Skin care', 'Sun care', 900000, 0.21, 0.12)] : [],
    productHealth: {
      available: true,
      reason: '',
      snapshot: '2026-11-21',
      classes: [
        { class: 'star', pharmacyProducts: 214, stockValue: f.stock },
        { class: 'stale', pharmacyProducts: 96, stockValue: 410000 },
        { class: 'dead', pharmacyProducts: 41, stockValue: 120000 },
      ],
      storedDeadStockValue: scope.kind === 'chain' && top ? 120000 : null,
    },
    promotion: { promotedSalesValue: Math.round(f.sales * f.promo), promotedShare: f.promo, discountValue: 96000, promotionDiscountValue: 61000 },
    selling: {
      pharmacies: [selling('P166', 'over', 0.146, 0.112, 1), selling('P412', 'under', 0.083, 0.112, 3)],
      regions: [selling('West', 'over', 0.123, 0.112, 1, 'West')],
    },
    clusterFit: null,
    availability: null,
    notAvailable: NOT_AVAILABLE_YET.map((n) => ({ ...n })),
  }
}
