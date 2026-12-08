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
import '@/core/i18n'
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

/** The new sections, keys and units as BO 4982-4986 send them. */
const added: CcProfileSection[] = [
  section(
    'headline',
    'Headline and peers',
    [col('measure', 'Code'), col('label', 'Measure'), col('value', 'Value', 'number'), col('change', 'Change against last year', 'share'),
      col('growth', 'Growth a trading day against last year (like for like)', 'share'), col('peerMedianGrowth', 'Peer median growth', 'share'),
      col('growthPercentile', 'Percentile among peers on growth', 'share'), col('growthDifference', 'Growth against the peer median (points)', 'share')],
    [{ measure: 'net-sales', label: 'Net sales per trading day', value: 14200, change: -0.241, growth: -0.241, peerMedianGrowth: 0.035, growthPercentile: 0.08, growthDifference: -0.276 }],
  ),
  section(
    'town',
    'Our pharmacies in the same city',
    [col('store', 'Pharmacy'), col('distance', 'Distance (km, straight line)', 'number'), col('status', 'Status code'), col('statusLabel', 'Status'),
      col('statusLabelAr', 'Status (Arabic)'), col('salesPerDay', 'Sales per day', 'sar'), col('growth', 'Growth', 'share')],
    [
      { store: 'P352', distance: 0, status: 'open', statusLabel: 'Open', statusLabelAr: 'مفتوحة', salesPerDay: 14200, growth: -0.241 },
      { store: 'P401', distance: 3.27, status: 'opened', statusLabel: 'Opened: no trading in last year\'s span', statusLabelAr: 'افتُتحت', salesPerDay: 9100, growth: null },
    ],
  ),
  section(
    'category-mix',
    'Mix by category',
    [col('category', 'Category'), col('value', 'Sales', 'sar'), col('lastYear', 'Sales, same days last year', 'sar'),
      col('changeValue', 'Change against last year (SAR, including VAT)', 'sar'), col('change', 'Change against last year', 'share'),
      col('changeShare', 'Share of the total change', 'share'), col('difference', 'Difference from the peer median', 'share')],
    [
      { category: 'Skin care', value: 51800, lastYear: 51050, changeValue: 750, change: 0.123, changeShare: 0.05, difference: 0.012 },
      { category: 'Hair care', value: null, lastYear: 250, changeValue: -250, change: -1, changeShare: -0.4, difference: -0.02 },
      { category: 'Baby', value: 100, lastYear: null, changeValue: 100, change: null, changeShare: null, difference: 0 },
    ],
  ),
  section(
    'movers',
    'Products that moved most against last year',
    [col('direction', 'Code'), col('label', 'Fell or rose'), col('labelAr', 'Label (Arabic)'), col('rank', 'Rank', 'count'), col('item', 'Item'),
      col('itemName', 'Product'), col('category', 'Category'), col('changeValue', 'Change against last year (SAR, including VAT)', 'sar'), col('change', 'Change', 'share')],
    [{ direction: 'fell', label: 'Fell the most against last year', labelAr: 'الأكثر تراجعاً عن العام الماضي', rank: 1, item: '100200', itemName: 'Insulin pen', category: 'Diabetes', changeValue: -41000, change: -0.62 }],
  ),
  section(
    'stock',
    'Stock on the last night',
    [col('measure', 'Code'), col('label', 'Measure'), col('value', 'Stock value (SAR, at item-master cost)', 'sar'), col('skus', 'SKUs', 'count'), col('share', 'Share of the stock value', 'share')],
    [{ measure: 'dead', label: 'Dead stock (no sale in the 90 days to the night)', value: 160000, skus: 812, share: 0.29 }],
  ),
  section(
    'dead-stock',
    'Dead stock',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('category', 'Category'), col('value', 'Stock value', 'sar'), col('daysSinceSale', 'Days since the last sale', 'count'), col('discontinued', 'Discontinued', 'flag')],
    [{ rank: 1, item: '300400', category: 'Skin care', value: 1200, daysSinceSale: 211, discontinued: true }],
  ),
  section(
    'overstock',
    'Overstock (over 180 cover days)',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('category', 'Category'), col('coverDays', 'Cover days', 'number'), col('excessValue', 'Excess beyond 180 cover days', 'sar')],
    [{ rank: 1, item: '500600', category: 'Vitamins', coverDays: 245.3, excessValue: 830.5 }],
  ),
  section(
    'empty-shelf',
    'Best sellers with an empty shelf',
    [col('rank', 'Rank', 'count'), col('item', 'Item'), col('category', 'Category'), col('salesValue', 'Sales in the period', 'sar'), col('daysSinceSale', 'Days since the last sale', 'count')],
    [{ rank: 7, item: '700800', category: 'Pain relief', salesValue: 22000, daysSinceSale: 4 }],
  ),
  section(
    'stock-by-category',
    'Stock against sales by category',
    [col('category', 'Category'), col('stockShare', 'Share of the stock value', 'share'), col('salesShare', 'Share of the period\'s sales', 'share'), col('difference', 'Stock share less sales share', 'share')],
    [{ category: 'Vitamins', stockShare: 0.18, salesShare: 0.09, difference: 0.09 }],
  ),
  section(
    'observations',
    'Observations',
    [col('measure', 'Code'), col('sentence', 'Observation'), col('sentenceAr', 'Observation (Arabic)')],
    [{ measure: 'period-growth', sentence: 'Sales a day fell 24.1% against last year; the peers grew 3.5%.', sentenceAr: 'تراجعت المبيعات اليومية 24.1% عن العام الماضي؛ ونما النظراء 3.5%.' },
      { measure: 'insurance-share', sentence: 'Insurance is a far larger share of sales here than at its peers.', sentenceAr: 'حصة التأمين من المبيعات هنا أكبر بكثير منها لدى نظرائها.' }],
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
    // Skin care: +750 SAR, +12.3%, +5.0% of the total change, +1.2% against the peers.
    expect(mix.slice(0, 7)).toEqual(['Skin care', '51,800', '51,050', '+750', '+12.3%', '+5.0%', '+1.2%'])
    // Hair care left: -250, -100.0%; this year's sales empty.
    expect(mix.slice(7, 14)).toEqual(['Hair care', '', '250', '-250', '-100.0%', '-40.0%', '-2.0%'])
    // Baby is new: no last year, no change; a zero difference has no sign.
    expect(mix.slice(14, 21)).toEqual(['Baby', '100', '', '+100', '', '', '0.0%'])
    // A level (sales, share of stock) is never signed.
    expect(cellsOf(html, 'stock')).toContain('29.0%')
    // The headline's growth against the peers: the store's and the peers' growth signed, the difference in signed points.
    const headline = cellsOf(html, 'headline')
    expect(headline).toEqual(['net-sales', 'Net sales per trading day', '14,200', '-24.1%', '-24.1%', '+3.5%', '8.0%', '-27.6 pts'])
    expect(cellsOf(html, 'stock-by-category')).toEqual(['Vitamins', '18.0%', '9.0%', '+9.0%'])
    expect(cellsOf(html, 'movers')).toContain('-41,000')
  })

  it('distance reads to one decimal and cover days whole', () => {
    const html = drawPage('en')
    expect(cellsOf(html, 'town')).toContain('3.3')
    expect(cellsOf(html, 'town')).toContain('0.0')
    expect(cellsOf(html, 'overstock')).toContain('245')
    expect(cellsOf(html, 'overstock')).not.toContain('245.30')
  })

  it('the stock is at item-master cost: no "include VAT" line under it; sales sections keep it', () => {
    const html = drawPage('en')
    for (const key of ['stock', 'dead-stock', 'overstock', 'stock-by-category']) expect(sectionOf(html, key), key).not.toContain('Money figures include VAT.')
    expect(sectionOf(html, 'empty-shelf')).toContain('Money figures include VAT.')
    expect(sectionOf(html, 'movers')).toContain('Money figures include VAT.')
  })

  it('the wide sections span the grid; the narrow ones keep half of it', () => {
    const html = drawPage('en')
    for (const key of ['town', 'movers', 'dead-stock', 'overstock', 'empty-shelf']) expect(tagOf(html, key), key).toContain('lg:col-span-2')
    for (const key of ['headline', 'stock', 'stock-by-category', 'category-mix']) expect(tagOf(html, key), key).not.toContain('lg:col-span-2')
  })

  it('the category of a new section opens its category profile, and a Town pharmacy its store profile', () => {
    const html = drawPage('en')
    for (const [key, category] of [['movers', 'Diabetes'], ['dead-stock', 'Skin%20care'], ['overstock', 'Vitamins'], ['empty-shelf', 'Pain%20relief'], ['stock-by-category', 'Vitamins']])
      expect(sectionOf(html, key), key).toContain(`href="/analytics/command-center/category/top/${category}?scope=store&amp;store=P352&amp;lang=en"`)
    const town = sectionOf(html, 'town')
    expect(town).toMatch(/<a [^>]*data-cc-target="store" href="\/analytics\/command-center\/store\/P401\?lang=en"/)
  })

  it('the page\'s own dead-stock card reads apart from the period\'s dead stock', () => {
    expect(en.deadStock.storeTitle).toBe('Dead stock today')
    expect(ar.deadStock.storeTitle).toBe('المخزون الراكد اليوم')
    expect(en.deadStock.storeTitle).not.toBe(added.find((s) => s.key === 'dead-stock')!.title.en)
  })
})
