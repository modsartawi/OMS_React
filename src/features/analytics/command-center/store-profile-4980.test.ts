/**
 * oms 1065 (BackOffice spec 4980): the store profile draws the sections the C-suite profile added — the headline's growth
 * against the peers, last year and the change on the mixes, the movers, our pharmacies in the same city, and the stock on
 * the period's last night (dead stock, overstock, best sellers with an empty shelf, stock against sales by category). The
 * answer is the shipped server's shape (BO `StoreProfileReport.Layout` lists the same keys and units); the page only labels
 * and formats it.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { STORE_PROFILE_PATTERN } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { AnalyticsLabel } from '@/core/models/analytics'
import type { CcCellValue, CcProfileColumn, CcProfileSection, CcStoreProfile } from '@/core/models/command-center'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import StoreProfilePage from './StoreProfilePage'
import { storeProfileQuery } from './store-profile-api'
import type { StoreProfileRequest } from './store-profile'
import { storeFixture } from './__fixtures__/store'
import { NS } from './lang'
import { cellText } from './profile-table'

vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api: { get: vi.fn(), post: vi.fn(), blob: vi.fn() } }))

const L = (en: string, ar: string): AnalyticsLabel => ({ en, ar })
const col = (key: string, en: string, unit = 'text'): CcProfileColumn => ({ key, label: L(en, `${en} (ar)`), unit })
const section = (key: string, title: string, columns: CcProfileColumn[], rows: Record<string, CcCellValue>[]): CcProfileSection => ({
  key,
  title: L(title, `${title} (ar)`),
  sheet: title,
  note: null,
  notAvailable: false,
  state: 'available',
  lastGood: '',
  columns,
  rows,
})

/** The new sections, keys, column lists and units as BO 4982-4986 send them (`CommandCenterStoreProfileService*.cs`). */
const added: CcProfileSection[] = [
  section(
    'headline',
    'Headline and peers',
    [col('measure', 'Code'), col('label', 'Measure'), col('labelAr', 'Measure (Arabic)'), col('value', 'Value', 'number'),
      col('lastYear', 'Last year', 'number'), col('change', 'Change against last year', 'share'), col('peerMedian', 'Peer median', 'number'),
      col('peerLowerQuartile', 'Peer lower quartile', 'number'), col('peerUpperQuartile', 'Peer upper quartile', 'number'),
      col('percentile', 'Percentile among peers', 'share'), col('peers', 'Peers', 'count'),
      col('growth', 'Growth a trading day against last year (like for like)', 'share'), col('peerMedianGrowth', 'Peer median growth', 'share'),
      col('growthPercentile', 'Percentile among peers on growth', 'share'), col('growthDifference', 'Growth against the peer median (points)', 'share')],
    [{ measure: 'net-sales', label: 'Net sales per trading day', labelAr: 'صافي المبيعات لكل يوم تداول', value: 14200, lastYear: 18710, change: -0.241,
      peerMedian: 12100, peerLowerQuartile: 9800, peerUpperQuartile: 15500, percentile: 0.71, peers: 24,
      growth: -0.241, peerMedianGrowth: 0.035, growthPercentile: 0.08, growthDifference: -0.276 }],
  ),
  section(
    'town',
    'Our pharmacies in the same city',
    [col('store', 'Pharmacy'), col('sizeClass', 'Size class'), col('district', 'District'), col('distance', 'Distance (km, straight line)', 'number'),
      col('status', 'Status code'), col('statusLabel', 'Status'), col('statusLabelAr', 'Status (Arabic)'), col('days', 'Trading days', 'count'),
      col('salesPerDay', 'Sales per day', 'sar'), col('receiptsPerDay', 'Receipts per day', 'number'), col('basket', 'Average basket', 'sar'),
      col('growth', 'Growth', 'share'), col('salesPerDayLastYear', 'Sales per day last year', 'sar')],
    [
      { store: 'P352', sizeClass: 'L', district: 'Olaya', distance: 0, status: 'open', statusLabel: 'Open', statusLabelAr: 'مفتوحة', days: 28,
        salesPerDay: 14200, receiptsPerDay: 212.4, basket: 66.85, growth: -0.241, salesPerDayLastYear: 18710 },
      { store: 'P401', sizeClass: 'M', district: 'Malaz', distance: 3.27, status: 'opened', statusLabel: 'Opened: no trading in last year\'s span',
        statusLabelAr: 'افتُتحت', days: 28, salesPerDay: 9100, receiptsPerDay: 140, basket: 65, growth: null, salesPerDayLastYear: null },
    ],
  ),
  section(
    'category-mix',
    'Mix by category',
    [col('category', 'Category'), col('value', 'Sales', 'sar'), col('share', 'Share', 'share'), col('peerMedianShare', 'Peer median share', 'share'),
      col('difference', 'Difference from the peer median', 'share'), col('lastYear', 'Sales, same days last year', 'sar'),
      col('changeValue', 'Change against last year (SAR, including VAT)', 'sar'), col('change', 'Change against last year', 'share'),
      col('changeShare', 'Share of the total change', 'share')],
    [
      { category: 'Skin care', value: 51800, share: 0.3, peerMedianShare: 0.288, difference: 0.012, lastYear: 51050, changeValue: 750, change: 0.123, changeShare: 0.05 },
      { category: 'Hair care', value: null, share: null, peerMedianShare: 0.02, difference: -0.02, lastYear: 250, changeValue: -250, change: -1, changeShare: -0.4 },
      { category: 'Baby', value: 100, share: 0.001, peerMedianShare: 0.001, difference: 0, lastYear: null, changeValue: 100, change: null, changeShare: null },
      { category: 'Vitamins', value: 900, share: 0.0052, peerMedianShare: 0.0053, difference: -0.0001, lastYear: 900, changeValue: -0.001, change: -0.0002, changeShare: -0.00001 },
    ],
  ),
  section(
    'movers',
    'Products that moved most against last year',
    [col('direction', 'Code'), col('label', 'Fell or rose'), col('labelAr', 'Label (Arabic)'), col('rank', 'Rank', 'count'), col('item', 'Item'),
      col('itemName', 'Product'), col('category', 'Category'), col('value', 'Sales', 'sar'), col('lastYear', 'Sales, same days last year', 'sar'),
      col('changeValue', 'Change against last year (SAR, including VAT)', 'sar'), col('change', 'Change', 'share')],
    [{ direction: 'fell', label: 'Fell the most against last year', labelAr: 'الأكثر تراجعاً عن العام الماضي', rank: 1, item: '100200', itemName: 'Insulin pen',
      category: 'Diabetes', value: 25100, lastYear: 66100, changeValue: -41000, change: -0.62 }],
  ),
  section(
    'stock',
    'Stock on the last night',
    [col('measure', 'Code'), col('label', 'Measure'), col('labelAr', 'Measure (Arabic)'), col('value', 'Stock value (SAR, at item-master cost)', 'sar'),
      col('skus', 'SKUs', 'count'), col('share', 'Share of the stock value', 'share')],
    [{ measure: 'dead', label: 'Dead stock (no sale in the 90 days to the night)', labelAr: 'المخزون الراكد', value: 160000, skus: 812, share: 0.29 }],
  ),
  section(
    'dead-stock',
    'Dead stock',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('itemName', 'Product'), col('category', 'Category'), col('units', 'Units', 'number'),
      col('value', 'Stock value (SAR, at item-master cost)', 'sar'), col('lastSale', 'Last sale'), col('daysSinceSale', 'Days since the last sale', 'count'),
      col('band', 'Band'), col('discontinued', 'Discontinued', 'flag')],
    [{ rank: 1, item: '300400', itemName: 'Night cream', category: 'Skin care', units: 14, value: 1200, lastSale: '2026-04-30', daysSinceSale: 211, band: '180+', discontinued: true }],
  ),
  section(
    'overstock',
    'Overstock (over 180 cover days)',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('itemName', 'Product'), col('category', 'Category'), col('units', 'Units', 'number'),
      col('unitsSold90', 'Units sold in 90 days', 'number'), col('coverDays', 'Cover days', 'number'), col('value', 'Stock value (SAR, at item-master cost)', 'sar'),
      col('excessUnits', 'Units beyond 180 cover days', 'number'), col('excessValue', 'Excess beyond 180 cover days', 'sar')],
    [
      { rank: 1, item: '500600', itemName: 'Vitamin D 1000', category: 'Vitamins', units: 120, unitsSold90: 44, coverDays: 245.3, value: 2400, excessUnits: 32, excessValue: 830.5 },
      { rank: 2, item: '500700', itemName: 'Zinc 25', category: 'Vitamins', units: 60, unitsSold90: 29.96, coverDays: 180.24, value: 900, excessUnits: 1, excessValue: 15 },
    ],
  ),
  section(
    'empty-shelf',
    'Best sellers with an empty shelf',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('itemName', 'Product'), col('category', 'Category'),
      col('salesValue', 'Sales in the period (SAR, including VAT)', 'sar'), col('units', 'Units in the period', 'number'),
      col('unitsSold90', 'Units sold in 90 days', 'number'), col('lastSale', 'Last sale'), col('daysSinceSale', 'Days since the last sale', 'count')],
    [{ rank: 7, item: '700800', itemName: 'Paracetamol 500', category: 'Pain relief', salesValue: 22000, units: 1500, unitsSold90: 4300, lastSale: '2026-12-03', daysSinceSale: 4 }],
  ),
  section(
    'stock-by-category',
    'Stock against sales by category',
    [col('category', 'Category'), col('stockValue', 'Stock value (SAR, at item-master cost)', 'sar'), col('stockShare', 'Share of the stock value', 'share'),
      col('salesValue', 'Sales in the period (SAR, including VAT)', 'sar'), col('salesShare', 'Share of the period\'s sales', 'share'),
      col('difference', 'Stock share less sales share', 'share')],
    [{ category: 'Vitamins', stockValue: 99000, stockShare: 0.18, salesValue: 41000, salesShare: 0.09, difference: 0.09 }],
  ),
  section(
    'observations',
    'Observations',
    [col('measure', 'Code'), col('sentence', 'Observation'), col('sentenceAr', 'Observation (Arabic)'), col('value', 'Value', 'number'), col('peerValue', 'Peer value', 'number')],
    [{ measure: 'period-growth', sentence: 'Sales a day fell 24.1% against last year; the peers grew 3.5%.', sentenceAr: 'تراجعت المبيعات اليومية 24.1% عن العام الماضي؛ ونما النظراء 3.5%.', value: null, peerValue: null },
      { measure: 'insurance-share', sentence: 'Insurance is a far larger share of sales here than at its peers.', sentenceAr: 'حصة التأمين من المبيعات هنا أكبر بكثير منها لدى نظرائها.', value: 0.41, peerValue: 0.22 }],
  ),
]

const profile = (): CcStoreProfile => ({ ...storeFixture(), store: 'P352', sections: added })

const request = (lang: 'en' | 'ar'): StoreProfileRequest => ({ storeCode: 'P352', period: 'rolling4', lang })

const answer: PermissionsAnswer = {
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

const drawPage = (lang: 'en' | 'ar') => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData(storeProfileQuery(request(lang)).queryKey, profile())
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [`/analytics/command-center/store/P352${lang === 'ar' ? '?lang=ar' : ''}`] },
        createElement(Routes, null, createElement(Route, { path: STORE_PROFILE_PATTERN, element: createElement(StoreProfilePage) })),
      ),
    ),
  )
}

/** The markup of one profile section, from its opening tag to the next section's. */
const sectionOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-profile-section="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-profile-section="', at + 1)
  return html.slice(at, next === -1 ? undefined : next)
}

/** The `<section>` tag of one profile section. */
const tagOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-profile-section="${key}"`)
  return html.slice(html.lastIndexOf('<section', at), html.indexOf('>', at) + 1)
}

/** One cell's text in a section's row: the `<td>` contents (an `Ltr` span or a link), tags stripped. */
const cellsOf = (html: string, key: string): string[] =>
  [...sectionOf(html, key).matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))

describe('the store profile with spec 4980', () => {
  it('draws every new section as a table from its columns, in the server order', () => {
    const html = drawPage('en')
    const order = added.map((s) => html.indexOf(`data-cc-profile-section="${s.key}"`))
    expect(order.every((at) => at > -1)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    for (const s of added) {
      const markup = sectionOf(html, s.key)
      expect(markup, s.key).toContain('data-cc-state="ok"')
      expect(markup, s.key).toContain(`<bdi>${s.title.en}</bdi>`)
      expect(markup, s.key).toContain('<table')
    }
    // The Town's status and the Movers' direction read their Arabic twins in Arabic, as one column.
    expect(cellsOf(html, 'town')).toContain('Open')
    expect(sectionOf(html, 'town')).not.toContain('Status (Arabic)')
    const arHtml = drawPage('ar')
    expect(cellsOf(arHtml, 'town')).toContain('مفتوحة')
    expect(cellsOf(arHtml, 'movers')).toContain('الأكثر تراجعاً عن العام الماضي')
    expect(cellsOf(arHtml, 'observations')).toContain('تراجعت المبيعات اليومية 24.1% عن العام الماضي؛ ونما النظراء 3.5%.')
    expect(cellsOf(html, 'observations')).toContain('Sales a day fell 24.1% against last year; the peers grew 3.5%.')
    // BO 4986: the period's computed sentences (`period-*`) come first, the night's stored findings after, drawn alike.
    const observations = cellsOf(html, 'observations')
    expect(observations.indexOf('Sales a day fell 24.1% against last year; the peers grew 3.5%.')).toBeLessThan(
      observations.indexOf('Insurance is a far larger share of sales here than at its peers.'),
    )
  })

  it('a change reads signed; an empty change stays empty, never 0', () => {
    const html = drawPage('en')
    const mix = cellsOf(html, 'category-mix')
    // Skin care: +1.2 points of share against the peers (a difference of two shares is points), +750 SAR, +12.3%, +5.0%
    // of the total change.
    expect(mix.slice(0, 9)).toEqual(['Skin care', '51,800', '30.0%', '28.8%', '+1.2 pts', '51,050', '+750', '+12.3%', '+5.0%'])
    // Hair care left: -250, -100.0%; this year's sales empty.
    expect(mix.slice(9, 18)).toEqual(['Hair care', '', '', '2.0%', '-2.0 pts', '250', '-250', '-100.0%', '-40.0%'])
    // Baby is new: no last year, no change; a zero difference has no sign.
    expect(mix.slice(18, 27)).toEqual(['Baby', '100', '0.1%', '0.1%', '0.0 pts', '', '+100', '', ''])
    // A tiny negative rounds to zero and reads as zero, never "-0.0".
    expect(mix.slice(27, 36)).toEqual(['Vitamins', '900', '0.5%', '0.5%', '0.0 pts', '900', '0.00', '0.0%', '0.0%'])
    // A level (sales, share of stock) is never signed.
    expect(cellsOf(html, 'stock')).toContain('29.0%')
    // The headline's growth against the peers: the store's and the peers' growth signed, the difference in signed points.
    const headline = cellsOf(html, 'headline')
    expect(headline).toEqual(['net-sales', 'Net sales per trading day', '14,200', '18,710', '-24.1%', '12,100', '9,800', '15,500', '71.0%', '24',
      '-24.1%', '+3.5%', '8.0%', '-27.6 pts'])
    // Stock share less sales share is a difference of two shares: points.
    expect(cellsOf(html, 'stock-by-category')).toEqual(['Vitamins', '99,000', '18.0%', '41,000', '9.0%', '+9.0 pts'])
    expect(cellsOf(html, 'movers')).toContain('-41,000')
  })

  it('a change column in points carries one sign, never two', () => {
    const t = i18n.getFixedT('en', NS)
    expect(cellText(0.034, 'points', t, 'change')).toBe('+3.4 pts')
    expect(cellText(-0.034, 'points', t, 'change')).toBe('-3.4 pts')
    expect(cellText(-0.0001, 'points', t, 'change')).toBe('0.0 pts')
  })

  it('distance reads to one decimal and cover days whole', () => {
    const html = drawPage('en')
    expect(cellsOf(html, 'town')).toContain('3.3')
    expect(cellsOf(html, 'town')).toContain('0.0')
    expect(cellsOf(html, 'overstock')).toContain('245')
    expect(cellsOf(html, 'overstock')).not.toContain('245.30')
    // Just over the 180-day line: one decimal, rounded up, so an overstock never reads as 180.
    expect(cellsOf(html, 'overstock')).toContain('180.3')
    expect(cellsOf(html, 'overstock')).not.toContain('180')
    const t = i18n.getFixedT('en', NS)
    expect([180.2, 180.04, 181.6].map((days) => cellText(days, 'number', t, 'coverDays'))).toEqual(['180.2', '180.1', '182'])
    // A small change keeps its digits and its sign.
    expect(cellText(-0.0005, 'share', t, 'change')).toBe('-0.1%')
    expect(cellText(0.0005, 'share', t, 'change')).toBe('+0.1%')
  })

  it('the stock is at item-master cost: no "include VAT" line under it; sales sections keep it', () => {
    const html = drawPage('en')
    for (const key of ['stock', 'dead-stock', 'overstock', 'stock-by-category']) expect(sectionOf(html, key), key).not.toContain('Money figures include VAT.')
    // Stock by category sets the stock at cost beside the sales incl. VAT: its line says both.
    expect(sectionOf(html, 'stock-by-category')).toContain(en.profile.stockAtCostSalesInclVat)
    expect(sectionOf(drawPage('ar'), 'stock-by-category')).toContain(ar.profile.stockAtCostSalesInclVat)
    for (const key of ['stock', 'dead-stock', 'overstock', 'movers']) expect(sectionOf(html, key), key).not.toContain(en.profile.stockAtCostSalesInclVat)
    expect(sectionOf(html, 'empty-shelf')).toContain('Money figures include VAT.')
    expect(sectionOf(html, 'movers')).toContain('Money figures include VAT.')
  })

  it('the wide sections span the grid; the narrow ones keep half of it', () => {
    const html = drawPage('en')
    for (const key of ['town', 'movers', 'dead-stock', 'overstock', 'empty-shelf']) expect(tagOf(html, key), key).toContain('lg:col-span-2')
    for (const key of ['headline', 'stock', 'stock-by-category', 'category-mix']) expect(tagOf(html, key), key).not.toContain('lg:col-span-2')
    // A wide section does not leave a half-width hole above it: the grid packs the narrow ones in.
    expect(html).toMatch(/class="[^"]*\blg:grid-cols-2\b[^"]*\blg:grid-flow-row-dense\b/)
  })

  it('the category of a new section opens its category profile, and a Town pharmacy its store profile', () => {
    const html = drawPage('en')
    for (const [key, category] of [['movers', 'Diabetes'], ['dead-stock', 'Skin%20care'], ['overstock', 'Vitamins'], ['empty-shelf', 'Pain%20relief'], ['stock-by-category', 'Vitamins']])
      expect(sectionOf(html, key), key).toContain(`href="/analytics/command-center/category/top/${category}?scope=store&amp;store=P352&amp;lang=en"`)
    const town = sectionOf(html, 'town')
    expect(town).toMatch(/<a [^>]*data-cc-target="store" href="\/analytics\/command-center\/store\/P401\?lang=en"/)
    // The profiled pharmacy's own row does not link to the page already open.
    expect(town).not.toContain('/analytics/command-center/store/P352')
    expect(cellsOf(html, 'town')).toContain('P352')
  })

  it('the page\'s own dead-stock card reads apart from the period\'s dead stock', () => {
    // Not "today": the card can show an older night's list (its date sits under the title).
    expect(en.deadStock.storeTitle).toBe('Dead stock, latest list')
    expect(ar.deadStock.storeTitle).toBe('المخزون الراكد، آخر قائمة')
    expect(en.deadStock.storeTitle).not.toBe(added.find((s) => s.key === 'dead-stock')!.title.en)
  })
})
