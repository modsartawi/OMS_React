/**
 * Ticket 4513 (BackOffice spec 4504; 4442 decided it): the Against another run tab, rendered as static markup with the
 * permissions answer, the search answers and the readings seeded in the query cache (the wire shapes of BO
 * `PromotionSearchService` and `PromotionReadingService`'s runs reading, 4512). The picks, the length and "All measures"
 * live in the address, so a link reads the same comparison.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type {
  PromotionFound,
  PromotionReading,
  PromotionRunColumn,
  PromotionRunSuggestion,
  PromotionSummary,
} from '@/core/models/promotion-performance'
import { pickOf, pickText, ppStateOf, promotionPerformanceHref, withPpAllMeasures, withPpPick } from '@/core/promotion-performance-routes'
import PromotionPerformancePage from './PromotionPerformancePage'
import { PP_KEYS, runsQuery } from './api'
import { readingRequestOf } from './find'
import { lineUpRows, pickOfSuggestion, runDayChart, runsRequestOf } from './runs'
import { openTab } from './tabs'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const BB: PromotionFound = {
  kind: 'bonus_buy',
  scope: 'this',
  key: 'BB0040',
  name: 'Panadol buy 1 get 1',
  promotionNumber: '',
  validFrom: '2026-10-01',
  validTo: '2026-10-31',
  running: false,
  bonusBuys: 1,
  type: 'buy_x_get_y_free',
  typeEn: 'Buy X get Y free',
  typeAr: 'اشترِ واحصل مجاناً',
  ruleLabelEn: '1+1',
  ruleLabelAr: '1+1',
  match: 'exact',
}

const summary = (sales: number, over: Partial<PromotionSummary> = {}): PromotionSummary => ({
  salesValue: sales * 31 * 10,
  units: 310,
  discount: 3100,
  invoices: 155,
  stores: 10,
  discountDepth: 0.25,
  discountPerInvoice: 20,
  salesPerDay: sales * 10,
  salesPerStorePerDay: sales,
  unitsPerDay: 10,
  unitsPerStorePerDay: 1,
  discountPerDay: 100,
  discountPerStorePerDay: 10,
  invoicesPerDay: 5,
  invoicesPerStorePerDay: 0.5,
  customers: 87,
  knownCustomerShare: 0.42,
  discountPerUnit: 10,
  basket: { averageInvoiceWith: 61.5, unitsPerInvoiceWith: 2.2, averageInvoiceWithout: 48.25, unitsPerInvoiceWithout: 1.8 },
  ...over,
})

const SUGGESTIONS: PromotionRunSuggestion[] = [
  { kind: 'bonus_buy', key: 'BB0031', scope: 'this', name: 'Panadol buy 1 get 1', from: '2025-10-01', to: '2025-10-31', itemsShared: 1, reason: { key: 'same-name', en: 'Same name', ar: 'الاسم نفسه' } },
  { kind: 'bonus_buy', key: 'BB0022', scope: 'this', name: 'Panadol 20 % off', from: '2025-06-01', to: '2025-06-20', itemsShared: 0.62, reason: { key: 'items-shared', en: '62 % of items shared', ar: '62٪ من الأصناف مشتركة' } },
]

const column = (key: string, from: string, to: string, sales: number, change: number | null, events: string[] = []): PromotionRunColumn => ({
  subject: { kind: 'bonus_buy', key, scope: 'this' },
  name: 'Panadol buy 1 get 1',
  from,
  to,
  daysRun: 31,
  wholeDays: 31,
  running: false,
  tooLittleToJudge: false,
  summary: summary(sales),
  changes: [
    { measure: 'sales_per_store_per_day', value: sales, change, changeShare: change === null ? null : change / 30 },
    { measure: 'units_per_store_per_day', value: 1, change: change === null ? null : 0, changeShare: change === null ? null : 0 },
    { measure: 'invoices_per_store_per_day', value: 0.5, change: change === null ? null : 0, changeShare: change === null ? null : 0 },
    { measure: 'discount_per_store_per_day', value: 10, change: change === null ? null : 0, changeShare: change === null ? null : 0 },
    { measure: 'discount_depth', value: 0.25, change: change === null ? null : 0, changeShare: change === null ? null : 0 },
    { measure: 'discount_per_invoice', value: 20, change: change === null ? null : 0, changeShare: change === null ? null : 0 },
  ],
  bonusBuys: [{ code: key, name: 'Panadol buy 1 get 1', salesValue: sales * 310, units: 310, discount: 3100, invoices: 155, stores: 10, items: 3, linedUpWith: null, linedUpBy: null }],
  runDays: [1, 2, 3].map((d) => ({ runDay: d, date: `${from.slice(0, 8)}0${d}`, salesPerStore: sales, discount: 100, invoices: 5, events: d === 2 ? events : [] })),
  events: events.map((e) => ({ key: e, en: 'White Friday', ar: 'الجمعة البيضاء' })),
})

const summaryReading = (found: PromotionFound): PromotionReading => ({
  subject: { kind: found.kind, key: found.key, scope: found.scope },
  reading: 'summary',
  from: found.validFrom,
  to: found.validTo,
  daysRun: 31,
  header: {
    type: found.type,
    typeEn: found.typeEn,
    typeAr: found.typeAr,
    ruleLabelEn: found.ruleLabelEn,
    ruleLabelAr: found.ruleLabelAr,
    depthBand: '20-30',
    types: [],
    name: found.name,
    promotionNumber: '',
    bonusBuys: 1,
    validFrom: found.validFrom,
    validTo: found.validTo,
    running: false,
    dayOfRun: 31,
    daysTotal: 31,
    coveredItems: null,
  },
  summary: summary(30),
  notes: [{ key: 'on-sales-not-profit', en: 'Read on sales, not profit.', ar: 'القراءة على المبيعات لا على الربح.' }],
})

const HEAD = column('BB0040', '2026-10-01', '2026-10-31', 30, null)
const runsReading = (columns: PromotionRunColumn[]): PromotionReading => ({
  ...summaryReading(BB),
  reading: 'runs',
  notes: [
    { key: 'on-sales-not-profit', en: 'Read on sales, not profit.', ar: 'القراءة على المبيعات لا على الربح.' },
    ...(columns.length > 1 ? [{ key: 'calendar-differs', en: 'The runs fall in different calendar events: BB0040: none; BB0031: White Friday.', ar: 'تقع الدورات في مناسبات مختلفة من التقويم.' }] : []),
  ],
  runs: { length: 'whole', firstDays: null, suggestions: SUGGESTIONS, columns },
})

const URL0 = '/analytics/promotions/performance?bb=BB0040'

/** The page at `url`, the summary reading and the runs reading of the address's picks seeded. */
const draw = (url: string, columns: PromotionRunColumn[]) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(['Analytics:03']))
  client.setQueryData(PP_KEYS.search(''), { text: '', matches: [BB], more: false })
  client.setQueryData(PP_KEYS.search('BB0040'), { text: 'BB0040', matches: [BB], more: false })
  client.setQueryData(PP_KEYS.read(readingRequestOf(BB)), summaryReading(BB))
  const state = ppStateOf(new URLSearchParams(url.split('?')[1]))
  client.setQueryData(PP_KEYS.read(runsRequestOf(BB, state)), runsReading(columns))
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}
const at = (params: URLSearchParams) => `/analytics/promotions/performance?${params.toString()}`

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe('picking runs updates columns and URL', () => {
  it('a pick goes into the address with its days, in the order picked, at most three; picking it again takes it away', () => {
    const start = new URLSearchParams('bb=BB0040&lang=ar')
    const one = withPpPick(start, pickOfSuggestion(SUGGESTIONS[0]))
    expect(one.getAll('vs')).toEqual(['BB0031@2025-10-01..2025-10-31'])
    expect(one.get('rd')).toBe('runs')
    expect(one.get('lang')).toBe('ar')
    const two = withPpPick(one, { kind: 'bonus_buy', key: 'PR-0007', scope: 'promotion_number' })
    const three = withPpPick(two, { kind: 'bank_card', key: 'ALRAJHI-NOV', scope: 'this', from: '2025-11-01', to: '2025-11-30' })
    expect(three.getAll('vs')).toEqual(['BB0031@2025-10-01..2025-10-31', 'pr:PR-0007', 'bank_card:ALRAJHI-NOV@2025-11-01..2025-11-30'])
    // A fourth changes nothing (up to four columns, 4442 (2)).
    expect(withPpPick(three, pickOfSuggestion(SUGGESTIONS[1]))).toBe(three)
    // Picking one again takes it away; the others keep their order.
    expect(withPpPick(three, { kind: 'bonus_buy', key: 'pr-0007', scope: 'promotion_number' }).getAll('vs')).toEqual([
      'BB0031@2025-10-01..2025-10-31',
      'bank_card:ALRAJHI-NOV@2025-11-01..2025-11-30',
    ])
    // The address reads back as the request: the picks in order, each with its days.
    expect(runsRequestOf(BB, ppStateOf(three))).toEqual({
      kind: 'bonus_buy',
      key: 'BB0040',
      scope: 'this',
      reading: 'runs',
      from: '2026-10-01',
      to: '2026-10-31',
      against: [
        { kind: 'bonus_buy', key: 'BB0031', scope: 'this', from: '2025-10-01', to: '2025-10-31' },
        { kind: 'bonus_buy', key: 'PR-0007', scope: 'promotion_number' },
        { kind: 'bank_card', key: 'ALRAJHI-NOV', scope: 'this', from: '2025-11-01', to: '2025-11-30' },
      ],
    })
    for (const pick of runsRequestOf(BB, ppStateOf(three)).against!) expect(pickOf(pickText(pick))).toEqual(pick)
    // The shared link builder writes the same address (a saved tile, the Copilot's link).
    expect(promotionPerformanceHref({ bonusBuy: 'BB0040', tab: 'runs', against: ppStateOf(three).against })).toBe(
      '/analytics/promotions/performance?bb=BB0040&rd=runs&vs=BB0031%402025-10-01..2025-10-31&vs=pr%3APR-0007&vs=bank_card%3AALRAJHI-NOV%402025-11-01..2025-11-30',
    )
  })

  it('no pick: the suggestions with their reasons, and nothing compared yet', () => {
    const html = draw(`${URL0}&rd=runs`, [HEAD])
    expect(html).toContain('data-pp-tab-panel="runs"')
    expect(html).toContain('data-pp-suggestion="BB0031"')
    expect(html).toContain('data-pp-suggestion="BB0022"')
    expect(html).toContain('62 % of items shared')
    expect(html).toContain('data-pp-runs-pick-first')
    expect(html).not.toContain('data-pp-run-table')
  })

  it('a picked run is a second column with its changes against the first, the notes once, and the run-day chart', () => {
    const url = at(withPpPick(new URLSearchParams('bb=BB0040'), pickOfSuggestion(SUGGESTIONS[0])))
    const html = draw(url, [HEAD, column('BB0031', '2025-10-01', '2025-10-31', 24, -6, ['white_friday'])])
    expect(html).toContain('data-pp-run-table')
    expect(html.match(/data-pp-run-column=/g)).toHaveLength(2)
    expect(html).toMatch(/data-pp-suggestion="BB0031" data-pp-picked="yes"/)
    expect(html).toMatch(/data-pp-suggestion="BB0022" data-pp-picked="no"/)
    expect(html).toContain('data-pp-run-remove="BB0031"')
    // -6 against 30 a day per store: -20 %, written whole and signed.
    expect(html).toContain('<bdi dir="ltr">-20.0% · -6.00</bdi>')
    // The runs' own note, once; the summary's note stays under the tiles only.
    expect(html).toContain('data-pp-note="calendar-differs"')
    expect(html.match(/data-pp-note="on-sales-not-profit"/g)).toHaveLength(1)
    expect(html).toContain('data-pp-run-chart="sales"')
    expect(html).toContain('White Friday')
  })

  it('the tab: Uplift for a bonus buy once it is built, Against another run for the other kinds and until then', () => {
    const built = (tab: string) => tab === 'runs' || tab === 'uplift'
    expect(openTab(undefined, 'bonus_buy', built)).toBe('uplift')
    expect(openTab(undefined, 'bank_card', built)).toBe('runs')
    expect(openTab('uplift', 'web_promotion', built)).toBe('runs')
    expect(openTab('runs', 'bonus_buy', built)).toBe('runs')
    expect(openTab(undefined, 'bonus_buy', (tab) => tab === 'runs')).toBe('runs')
    // 4511 built the Uplift tab: a bonus buy opens on it, and Against another run is a click away.
    const html = draw(URL0, [HEAD])
    expect(html).toContain('data-pp-tab-panel="uplift"')
    expect(html).toContain('data-pp-tab="uplift" data-pp-tab-closed=""')
    expect(draw(`${URL0}&rd=runs`, [HEAD])).toContain('data-pp-tab-panel="runs"')
  })

  it('in Arabic the tab is in Arabic', () => {
    const url = at(withPpPick(new URLSearchParams('bb=BB0040&lang=ar'), pickOfSuggestion(SUGGESTIONS[0])))
    const html = draw(url, [HEAD, column('BB0031', '2025-10-01', '2025-10-31', 24, -6, ['white_friday'])])
    expect(html).toContain('مقابل تشغيل آخر')
    expect(html).toContain('تشغيلات سابقة مقترحة')
    expect(html).toContain('الاسم نفسه')
    expect(html).toContain('الجمعة البيضاء')
  })
})

describe('all measures expands the full list', () => {
  it('six headline rows; "All measures" (in the address) adds the rest of the measure list', () => {
    const picked = withPpPick(new URLSearchParams('bb=BB0040'), pickOfSuggestion(SUGGESTIONS[0]))
    const columns = [HEAD, column('BB0031', '2025-10-01', '2025-10-31', 24, -6)]
    const headline = draw(at(picked), columns)
    expect(headline.match(/data-pp-run-row=/g)).toHaveLength(6)
    expect(headline).toContain('All measures')
    expect(headline).not.toContain('Customers (members)')

    const all = draw(at(withPpAllMeasures(picked, true)), columns)
    expect(all.match(/data-pp-run-row=/g)).toHaveLength(6 + 16)
    expect(all).toContain('Headline only')
    expect(all).toContain('Customers (members)')
    expect(all).toContain('data-pp-run-row="averageInvoiceWithout"')
    expect(all).toMatch(/<bdi dir="ltr">SAR\s48\.25<\/bdi>/)
    expect(all).toContain('<bdi dir="ltr">42.0%</bdi>')
    expect(withPpAllMeasures(withPpAllMeasures(picked, true), false).toString()).toBe(picked.toString())
  })
})

describe('while a new comparison loads', () => {
  it('the same promotion keeps its last answer on screen (dimmed); another promotion’s is never shown', () => {
    const state = ppStateOf(new URLSearchParams('bb=BB0040'))
    const previous = runsReading([HEAD])
    const query = runsQuery(BB, ppStateOf(new URLSearchParams('bb=BB0040&vs=BB0031')))
    const asked = (found: PromotionFound) => ({ queryKey: PP_KEYS.read(runsRequestOf(found, state)) })
    expect(query.placeholderData(previous, asked(BB))).toBe(previous)
    expect(query.placeholderData(previous, asked({ ...BB, key: 'BB0099' }))).toBeUndefined()
    expect(query.placeholderData(previous, asked({ ...BB, scope: 'promotion_number' }))).toBeUndefined()
    expect(query.placeholderData(previous, asked({ ...BB, kind: 'coupon' }))).toBeUndefined()
    expect(query.placeholderData(previous, undefined)).toBeUndefined()
  })
})

describe('bonus buys lined up and the run-day series', () => {
  it('lines a promotion number’s bonus buys up by the server’s pairing, lists the unpaired, and ends a shorter run early', () => {
    const head = { ...HEAD, bonusBuys: [
      { ...HEAD.bonusBuys[0], code: 'BB1', name: 'A' },
      { ...HEAD.bonusBuys[0], code: 'BB2', name: 'B' },
    ] }
    const short = column('PR-0006', '2025-10-01', '2025-10-31', 24, -6)
    const other = { ...short, runDays: short.runDays.slice(0, 2), bonusBuys: [
      { ...HEAD.bonusBuys[0], code: 'BB7', name: 'B', linedUpWith: 'BB2', linedUpBy: 'name' as const },
      { ...HEAD.bonusBuys[0], code: 'BB8', name: 'C' },
    ] }
    expect(lineUpRows([head, other]).map((r) => r.map((b) => b?.code ?? null))).toEqual([
      ['BB1', null],
      ['BB2', 'BB7'],
      [null, 'BB8'],
    ])
    // A second later bonus buy lined up with the same head (the server pairs one to one; never drop one that is not)
    // keeps a row of its own.
    const twice = { ...other, bonusBuys: [...other.bonusBuys, { ...HEAD.bonusBuys[0], code: 'BB9', name: 'B', linedUpWith: 'BB2', linedUpBy: 'items' as const }] }
    expect(lineUpRows([head, twice]).map((r) => r.map((b) => b?.code ?? null))).toEqual([
      ['BB1', null],
      ['BB2', 'BB7'],
      [null, 'BB8'],
      [null, 'BB9'],
    ])
    const chart = runDayChart([head, other], 'sales', 'en')
    expect(chart.rows.map((r) => r.values)).toEqual([
      { c0: 30, c1: 24 },
      { c0: 30, c1: 24 },
      { c0: 30, c1: null },
    ])
  })
})
