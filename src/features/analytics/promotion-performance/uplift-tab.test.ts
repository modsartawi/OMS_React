/**
 * Ticket 4511 (BackOffice spec 4504; 4441 decided it): the Uplift tab and the verdict tile, rendered as static markup with
 * the permissions answer, the search answers and the readings seeded in the query cache (the wire shapes of BO
 * `PromotionReadingService`'s summary and uplift readings, 4510/4511). The baseline lives in the address, so the verdict
 * tile above the fold and the tab read the same uplift.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { PromotionFound, PromotionNote, PromotionReading, PromotionUplift } from '@/core/models/promotion-performance'
import { ppStateOf, promotionPerformanceHref, withPpBaseline } from '@/core/promotion-performance-routes'
import PromotionPerformancePage from './PromotionPerformancePage'
import { PP_KEYS } from './api'
import { readingRequestOf } from './find'
import { customProblem, notesUnderTiles, pickerKey, upliftRequestOf } from './uplift'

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
  validFrom: '2026-10-08',
  validTo: '2026-10-14',
  running: false,
  bonusBuys: 1,
  type: 'buy_x_get_y_free',
  typeEn: 'Buy X get Y free',
  typeAr: 'اشترِ واحصل مجاناً',
  ruleLabelEn: '1+1',
  ruleLabelAr: '1+1',
  match: 'exact',
}

const ON_SALES: PromotionNote = { key: 'on-sales-not-profit', en: 'Read on sales, not profit.', ar: 'القراءة على المبيعات لا على الربح.' }
const OTHER: PromotionNote = {
  key: 'other-promotions',
  en: 'Other promotions ran on these items in the baseline: BB0060 (20 %) of its sales. The figures are not adjusted.',
  ar: 'عروض أخرى على هذه الأصناف في فترة المقارنة: BB0060 (20 %) من مبيعاتها. لم تُعدَّل الأرقام.',
}
const CALENDAR: PromotionNote = { key: 'calendar-differs', en: 'The two periods differ in the calendar: White Friday (KSA).', ar: 'تختلف الفترتان في التقويم: الجمعة البيضاء.' }
const USED = (en: string): PromotionNote => ({ key: 'baseline-used', en, ar: 'مقارنة مع فترة' })
const DROPPED: PromotionNote = { key: 'stores-dropped', en: '1 of 3 stores left out of both periods.', ar: 'استُبعد 1 من 3 فرعاً.' }
const NO_HISTORY: PromotionNote = {
  key: 'no-history-before',
  en: 'No history for that period: item sales start on 2026-01-01. Pick another baseline.',
  ar: 'لا بيانات لتلك الفترة: تبدأ مبيعات الأصناف في 2026-01-01. اختر فترة مقارنة أخرى.',
}

const summaryReading: PromotionReading = {
  subject: { kind: 'bonus_buy', key: 'BB0040', scope: 'this' },
  reading: 'summary',
  from: BB.validFrom,
  to: BB.validTo,
  daysRun: 7,
  header: {
    type: BB.type,
    typeEn: BB.typeEn,
    typeAr: BB.typeAr,
    ruleLabelEn: '1+1',
    ruleLabelAr: '1+1',
    depthBand: '10-20',
    types: [],
    name: BB.name,
    promotionNumber: '',
    bonusBuys: 1,
    validFrom: BB.validFrom,
    validTo: BB.validTo,
    running: false,
    dayOfRun: 7,
    daysTotal: 7,
    coveredItems: 3,
  },
  summary: {
    salesValue: 1250,
    units: 40,
    discount: 245,
    invoices: 40,
    stores: 3,
    discountDepth: 0.16,
    discountPerInvoice: 6.13,
    salesPerDay: 178.57,
    salesPerStorePerDay: 59.52,
    unitsPerDay: 5.7,
    unitsPerStorePerDay: 1.9,
    discountPerDay: 35,
    discountPerStorePerDay: 11.67,
    invoicesPerDay: 5.7,
    invoicesPerStorePerDay: 1.9,
  },
  notes: [ON_SALES],
}

const OPTIONS: PromotionUplift['options'] = [
  { baseline: 'days_before', from: '2026-10-01', to: '2026-10-07', available: true },
  { baseline: 'last_year', from: '2025-10-09', to: '2025-10-15', available: false },
  { baseline: 'month_before', from: '2026-09-01', to: '2026-09-30', available: true },
]

const uplift = (over: Partial<PromotionUplift> = {}): PromotionUplift => ({
  offered: true,
  baseline: 'days_before',
  baselineFrom: '2026-10-01',
  baselineTo: '2026-10-07',
  baselineAvailable: true,
  toDate: false,
  during: { days: 7, sales: 2100, units: 210, salesPerDay: 300, unitsPerDay: 30 },
  before: { days: 7, sales: 1050, units: 105, salesPerDay: 150, unitsPerDay: 15 },
  extraSalesPerDay: 150,
  extraUnitsPerDay: 15,
  change: 1,
  discountPerDay: 30,
  discountPerExtraRiyal: 0.2,
  verdict: { key: 'strong', en: 'Strong', ar: 'قوي' },
  stores: { covered: 3, likeForLike: 2, dropped: 1, droppedShare: 0.2 },
  itemsApart: [{ item: 'I3', sales: 210, units: 21 }],
  itemsCounted: 2,
  otherPromotions: [{ bonusBuy: 'BB0060', sales: 210, share: 0.2 }],
  calendar: [],
  market: { storeChange: 0.1, categoryChange: 0.05, categories: ['C1'], aboveStoreTrend: 0.9 },
  historyStart: '2026-01-01',
  rules: { strongAt: 2, paidForItselfAt: 1, minimumDays: 7, minimumInvoices: 30 },
  options: OPTIONS,
  days: ['08', '09', '10', '11', '12', '13', '14'].map((d) => ({ date: `2026-10-${d}`, sales: d === '09' ? 1400 : d === '10' ? 700 : 0, units: 0 })),
  ...over,
})

const upliftReading = (u: PromotionUplift, notes: PromotionNote[]): PromotionReading => ({ ...summaryReading, reading: 'uplift', uplift: u, notes: [ON_SALES, ...notes] })

const LIST: PromotionNote = { key: 'item-list-last-change', en: 'Covered items are the bonus buy’s item list as of its last change.', ar: 'الأصناف المشمولة هي قائمة أصناف العرض حسب آخر تعديل لها.' }
const DEFAULT = upliftReading(uplift(), [USED('Compared with the 7 days just before: 2026-10-01 to 2026-10-07, per day.'), LIST, DROPPED, OTHER, CALENDAR])
const MONTH = upliftReading(
  uplift({ baseline: 'month_before', baselineFrom: '2026-09-01', baselineTo: '2026-09-30', verdict: { key: 'weak', en: 'Weak', ar: 'ضعيف' }, change: 0.1 }),
  [USED('Compared with the month before: 2026-09-01 to 2026-09-30, per day.')],
)
const LAST_YEAR = upliftReading(
  uplift({ baseline: 'last_year', baselineFrom: '2025-10-09', baselineTo: '2025-10-15', baselineAvailable: false, verdict: null, change: null }),
  [USED('Compared with the same dates last year (364 days back): 2025-10-09 to 2025-10-15, per day.'), NO_HISTORY],
)

const URL0 = '/analytics/promotions/performance?bb=BB0040'
const at = (params: URLSearchParams) => `/analytics/promotions/performance?${params.toString()}`

/** The page at `url`, the summary seeded, and the uplift reading of the address's baseline. */
const draw = (url: string, upliftAnswer: PromotionReading) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(['Analytics:03']))
  client.setQueryData(PP_KEYS.search(''), { text: '', matches: [BB], more: false })
  client.setQueryData(PP_KEYS.search('BB0040'), { text: 'BB0040', matches: [BB], more: false })
  client.setQueryData(PP_KEYS.read(readingRequestOf(BB)), summaryReading)
  const state = ppStateOf(new URLSearchParams(url.split('?')[1]))
  client.setQueryData(PP_KEYS.read(upliftRequestOf(BB, state)), upliftAnswer)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}

/** The verdict tile's markup alone. */
const tileOf = (html: string): string => {
  const start = html.indexOf('data-pp-tile="verdict"')
  expect(start).toBeGreaterThan(-1)
  return html.slice(start, html.indexOf('data-pp-readings', start))
}

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe('verdict tile names and follows the picked baseline', () => {
  it('the address names the baseline (a custom one with its days) and the uplift request reads it', () => {
    const month = withPpBaseline(new URLSearchParams('bb=BB0040&lang=ar&rd=runs'), 'month_before')
    expect(month.get('bl')).toBe('month_before')
    expect(month.get('rd')).toBe('uplift')
    expect(month.get('lang')).toBe('ar')
    expect(upliftRequestOf(BB, ppStateOf(month))).toEqual({
      kind: 'bonus_buy',
      key: 'BB0040',
      scope: 'this',
      reading: 'uplift',
      from: '2026-10-08',
      to: '2026-10-14',
      baseline: 'month_before',
    })
    const custom = withPpBaseline(month, 'custom', '2026-09-01', '2026-09-14')
    expect(ppStateOf(custom)).toMatchObject({ baseline: 'custom', baselineFrom: '2026-09-01', baselineTo: '2026-09-14' })
    expect(upliftRequestOf(BB, ppStateOf(custom))).toMatchObject({ baseline: 'custom', baselineFrom: '2026-09-01', baselineTo: '2026-09-14' })
    // Back to the default: the address names no baseline at all.
    const back = withPpBaseline(custom, 'days_before')
    expect([back.get('bl'), back.get('bf'), back.get('bt')]).toEqual([null, null, null])
    expect(upliftRequestOf(BB, ppStateOf(back)).baseline).toBeUndefined()
    // The shared link builder writes the same address (a saved tile, the Copilot's link); half a custom range reads as the default.
    expect(promotionPerformanceHref({ bonusBuy: 'BB0040', tab: 'uplift', baseline: 'custom', baselineFrom: '2026-09-01', baselineTo: '2026-09-14' })).toBe(
      '/analytics/promotions/performance?bb=BB0040&rd=uplift&bl=custom&bf=2026-09-01&bt=2026-09-14',
    )
    expect(ppStateOf(new URLSearchParams('bb=BB0040&bl=custom&bf=2026-09-01')).baseline).toBeUndefined()
  })

  it('opens on Uplift for a bonus buy: the tile names the days just before and says Strong', () => {
    const html = draw(URL0, DEFAULT)
    expect(html).toContain('data-pp-tab-panel="uplift"')
    const tile = tileOf(html)
    expect(tile).toContain('the days just before')
    expect(tile).toContain('data-pp-verdict="strong"')
    expect(tile).toContain('Strong')
    expect(tile).toContain('On sales, not profit.')
    expect(html).toMatch(/data-pp-baseline="days_before" data-pp-on="yes"/)
  })

  it('the month before picked: the tile follows it (Weak), and so does the tab', () => {
    const html = draw(at(withPpBaseline(new URLSearchParams('bb=BB0040'), 'month_before')), MONTH)
    const tile = tileOf(html)
    expect(tile).toContain('the month before')
    expect(tile).toContain('data-pp-verdict="weak"')
    expect(tile).not.toContain('the days just before')
    expect(html).toMatch(/data-pp-baseline="month_before" data-pp-on="yes"/)
    expect(html).toMatch(/data-pp-baseline="days_before" data-pp-on="no"/)
    expect(html).toContain('data-pp-uplift-verdict="weak"')
  })

  it('the picker follows the address, never the answer on screen (Back / Forward while the previous baseline is still shown)', () => {
    // The address is back on the month before; the answer shown is still the days-just-before one (the placeholder).
    const html = draw(at(withPpBaseline(new URLSearchParams('bb=BB0040'), 'month_before')), DEFAULT)
    expect(html).toMatch(/data-pp-baseline="month_before" data-pp-on="yes"/)
    expect(html).toMatch(/data-pp-baseline="days_before" data-pp-on="no"/)
    // A custom address opens the custom days with the address's own range; the answer shown is not custom.
    const custom = draw(at(withPpBaseline(new URLSearchParams('bb=BB0040'), 'custom', '2026-09-01', '2026-09-07')), DEFAULT)
    expect(custom).toMatch(/data-pp-baseline="custom" data-pp-on="yes"/)
    expect(custom).toContain('data-pp-baseline-custom')
    expect(custom).toMatch(/data-pp-baseline-from="true" value="2026-09-01"/)
    // The picker starts afresh (its custom draft from the address's days) whenever the address's baseline changes.
    const of = (q: string) => pickerKey(ppStateOf(new URLSearchParams(q)))
    expect(of('bb=BB0040')).toBe(of('bb=BB0040&rd=runs'))
    expect(
      new Set([
        of('bb=BB0040'),
        of('bb=BB0040&bl=month_before'),
        of('bb=BB0040&bl=custom&bf=2026-09-01&bt=2026-09-07'),
        of('bb=BB0040&bl=custom&bf=2026-09-02&bt=2026-09-07'),
      ]).size,
    ).toBe(4)
  })

  it('in Arabic the tile names the baseline in Arabic, right to left', () => {
    const html = draw(`${URL0}&lang=ar`, DEFAULT)
    expect(html).toContain('dir="rtl"')
    const tile = tileOf(html)
    expect(tile).toContain('الأيام السابقة مباشرة')
    expect(tile).toContain('قوي')
  })
})

describe('baseline with no history is struck out', () => {
  it('last year (before the item sales history) is struck out with its reason and cannot be picked', () => {
    const html = draw(URL0, DEFAULT)
    expect(html).toMatch(/data-pp-baseline="last_year"[^>]*data-pp-struck="yes"/)
    expect(html).toMatch(/title="No history for that period"[^>]*data-pp-baseline="last_year"/)
    expect(html).toMatch(/data-pp-baseline="month_before"[^>]*data-pp-struck="no"/)
    // The custom range cannot start before the history either.
    expect(customProblem('2025-12-31', '2026-01-06', '2026-01-01', '2026-10-08', '2026-10-14')).toBe('history')
    expect(customProblem('2026-09-10', '2026-09-01', '2026-01-01', '2026-10-08', '2026-10-14')).toBe('order')
    expect(customProblem('2026-10-01', '2026-10-09', '2026-01-01', '2026-10-08', '2026-10-14')).toBe('overlap')
    expect(customProblem('2026-09-01', '2026-09-14', '2026-01-01', '2026-10-08', '2026-10-14')).toBeNull()
  })

  it('an address that names it anyway: the tile says there is no history, no verdict, and the reason is said once', () => {
    const html = draw(at(withPpBaseline(new URLSearchParams('bb=BB0040'), 'last_year')), LAST_YEAR)
    const tile = tileOf(html)
    expect(tile).toContain('data-pp-verdict="no-history"')
    expect(tile).toContain('the same dates last year')
    expect(html).not.toContain('data-pp-uplift-table')
    expect(html.match(/data-pp-note="no-history-before"/g)).toHaveLength(1)
  })
})

describe('warnings render once under the tiles', () => {
  it('each warning sits under the tiles once; the tab keeps only its own notes', () => {
    const html = draw(URL0, DEFAULT)
    const readings = html.indexOf('data-pp-readings')
    for (const key of ['other-promotions', 'calendar-differs', 'on-sales-not-profit']) {
      expect(html.match(new RegExp(`data-pp-note="${key}"`, 'g'))).toHaveLength(1)
      expect(html.indexOf(`data-pp-note="${key}"`)).toBeLessThan(readings)
    }
    expect(html).toMatch(/data-pp-warning[^>]*data-pp-note="other-promotions"/)
    // The tab's own note sits in the tab, once; the baseline used and the stores dropped it says in its own lines (the
    // picker's range and the like-for-like line), so their notes are not repeated beside them.
    expect(html.match(/data-pp-note="item-list-last-change"/g)).toHaveLength(1)
    expect(html.indexOf('data-pp-note="item-list-last-change"')).toBeGreaterThan(readings)
    for (const key of ['baseline-used', 'stores-dropped']) expect(html).not.toContain(`data-pp-note="${key}"`)
    expect(html).toContain('data-pp-baseline-range')
    expect(html.indexOf('data-pp-uplift-stores')).toBeGreaterThan(readings)
    expect(notesUnderTiles(summaryReading, DEFAULT).map((n) => n.key)).toEqual(['on-sales-not-profit', 'other-promotions', 'calendar-differs'])
  })

  it('the tab: the table, discount per extra riyal, the verdict with its thresholds, the market, dropped stores, items apart and the chart', () => {
    const html = draw(URL0, DEFAULT)
    expect(html).toContain('data-pp-uplift-table')
    expect(html).toMatch(/data-pp-tile="verdict"[\s\S]*SAR\s0\.20[\s\S]*Discount paid per extra riyal sold[\s\S]*<bdi dir="ltr">SAR\s0\.20<\/bdi>/)
    expect(html).toContain('data-pp-uplift-thresholds')
    expect(html.replace(/[\u2066-\u2069]/g, '')).toContain('Strong at 2× the discount or more')
    expect(html).toContain('data-pp-uplift-market')
    expect(html).toContain('data-pp-uplift-stores')
    expect(html).toContain('data-pp-uplift-apart="I3"')
    expect(html).toContain('data-pp-uplift-chart')
  })

  it('a promotion number: the tile gives the one-line reason, and it is not repeated under the tiles', () => {
    const reason: PromotionNote = {
      key: 'no-uplift-promotion-number',
      en: 'The uplift is read for one bonus buy at a time: pick one of this promotion number’s bonus buys.',
      ar: 'تُقرأ قراءة الأثر لعرض اشترِ واحصل واحد في كل مرة.',
    }
    const html = draw(URL0, upliftReading(uplift({ offered: false, verdict: null, options: [], days: [], rules: null }), [reason]))
    const tile = tileOf(html)
    expect(tile).toContain('data-pp-verdict="none"')
    expect(tile).toContain('one bonus buy at a time')
    expect(html.slice(0, html.indexOf('data-pp-readings'))).not.toContain('data-pp-note="no-uplift-promotion-number"')
  })
})
