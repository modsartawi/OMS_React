/**
 * Ticket 4509 (BackOffice spec 4504): the Promotion performance page, rendered as static markup with the permissions
 * answer, the search answers and the readings seeded in the query cache (the wire shapes of BO `PromotionSearchService`
 * and `PromotionReadingService`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { PromotionFound, PromotionReading, PromotionSearchResult } from '@/core/models/promotion-performance'
import { foundHref, ppStateOf } from '@/core/promotion-performance-routes'
import PromotionPerformancePage from './PromotionPerformancePage'
import { PP_KEYS } from './api'
import { enterMatch, firstMatch, matchKey, openedOf, readingRequestOf } from './find'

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
  promotionNumber: 'PR-0007',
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
const PR: PromotionFound = {
  ...BB,
  scope: 'promotion_number',
  key: 'PR-0007',
  name: '',
  validTo: '2026-11-15',
  running: true,
  bonusBuys: 2,
  type: 'mixed',
  typeEn: 'Mixed',
  typeAr: 'مختلط',
  ruleLabelEn: '',
  ruleLabelAr: '',
}
const search = (text: string, ...matches: PromotionFound[]): PromotionSearchResult => ({ text, matches, more: false })

const reading = (found: PromotionFound, over: Partial<PromotionReading['header']> = {}): PromotionReading => ({
  subject: { kind: found.kind, key: found.key, scope: found.scope },
  reading: 'summary',
  from: found.validFrom,
  to: found.scope === 'promotion_number' ? '2026-11-04' : found.validTo,
  daysRun: found.scope === 'promotion_number' ? 35 : 31,
  header: {
    type: found.type,
    typeEn: found.typeEn,
    typeAr: found.typeAr,
    ruleLabelEn: found.ruleLabelEn || null,
    ruleLabelAr: found.ruleLabelAr || null,
    depthBand: '30-40',
    types: found.type === 'mixed'
      ? [
          { type: 'buy_x_get_y_free', en: 'Buy X get Y free', ar: 'اشترِ واحصل مجاناً', salesValue: 600, share: 0.6 },
          { type: 'buy_x_get_y_discounted', en: 'Buy X get Y discounted', ar: 'اشترِ واحصل بخصم', salesValue: 400, share: 0.4 },
        ]
      : [],
    name: found.name,
    promotionNumber: found.promotionNumber,
    bonusBuys: found.bonusBuys,
    validFrom: found.validFrom,
    validTo: found.validTo,
    running: found.running,
    dayOfRun: found.running ? 35 : 31,
    daysTotal: found.running ? 46 : 31,
    coveredItems: null,
    ...over,
  },
  summary: {
    salesValue: 9300,
    units: 310,
    discount: 3100,
    invoices: 155,
    stores: 12,
    discountDepth: 0.25,
    discountPerInvoice: 20,
    salesPerDay: 300,
    salesPerStorePerDay: 25,
    unitsPerDay: 10,
    unitsPerStorePerDay: 0.8,
    discountPerDay: 100,
    discountPerStorePerDay: 8.3,
    invoicesPerDay: 5,
    invoicesPerStorePerDay: 0.4,
  },
  notes: [{ key: 'on-sales-not-profit', en: 'Read on sales, not profit.', ar: 'القراءة على المبيعات لا على الربح.' }],
})

const draw = (url: string, seed: (client: QueryClient) => void, screens = ['Analytics:03']) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  client.setQueryData(PP_KEYS.search(''), search('', BB, PR))
  seed(client)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}
const seedOpened = (client: QueryClient, text: string, found: PromotionFound, matches: PromotionFound[]) => {
  client.setQueryData(PP_KEYS.search(text), search(text, ...matches))
  client.setQueryData(PP_KEYS.read(readingRequestOf(found)), reading(found))
}

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe('find box resolves a bonus buy number and a promotion number', () => {
  it('the first match opens on Enter; the address opens the match of its own kind, scope and key, case ignored', () => {
    const answerFor = search('PR-0007', PR, BB)
    expect(firstMatch(answerFor)).toBe(PR)
    expect(foundHref(PR)).toBe('/analytics/promotions/performance?pr=PR-0007')
    const at = (href: string) => ppStateOf(new URLSearchParams(href.split('?')[1]))
    expect(openedOf(at(foundHref(PR)), answerFor)).toBe(PR)
    expect(openedOf(at('/x?bb=bb0040&pr=PR-0007'), answerFor)).toBe(BB)
    expect(openedOf(at('/x?bb=BB9999'), answerFor)).toBeNull()
    // The reading is asked over the promotion's validity dates, by its key and scope.
    expect(readingRequestOf(PR)).toEqual({ kind: 'bonus_buy', key: 'PR-0007', scope: 'promotion_number', reading: 'summary', from: '2026-10-01', to: '2026-11-15' })
  })

  it('Enter opens the first match of the text as typed now, never the debounced search of an older text', async () => {
    const asked: string[] = []
    const answers: Record<string, PromotionSearchResult> = { BB: search('BB', PR), BB0040: search('BB0040', BB) }
    const fetchSearch = async (text: string) => {
      asked.push(text)
      return answers[text] ?? search(text)
    }
    expect(await enterMatch(' BB0040 ', fetchSearch)).toBe(BB)
    expect(asked).toEqual(['BB0040'])
    expect(await enterMatch('BB9999', fetchSearch)).toBeNull()
    expect(await enterMatch('   ', fetchSearch)).toBeNull()
    expect(asked).toEqual(['BB0040', 'BB9999'])
  })

  it('every match in a list has its own key: two codes of one coupon template, a bonus buy and its promotion number', () => {
    const coupon = { ...BB, kind: 'coupon', key: 'CPT00001' }
    const keys = [BB, PR, { ...coupon, code: 'CL-001' }, { ...coupon, code: 'CL-002' }, coupon, { ...BB, kind: 'bank_card' }].map(matchKey)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('a bonus buy number opens its header, the five tiles, and folds the running and recent list away', () => {
    const html = draw('/analytics/promotions/performance?bb=BB0040&pr=PR-0007', (c) => seedOpened(c, 'BB0040', BB, [BB]))
    expect(html).toContain('data-pp-header')
    expect(html).toContain('data-pp-scope="this"')
    expect(html).toContain('Panadol buy 1 get 1')
    expect(html).toContain('Buy X get Y free')
    expect(html).toContain('<bdi dir="ltr">1+1</bdi>')
    expect(html).toContain('<bdi dir="ltr">2026-10-01 – 2026-10-31</bdi>')
    expect(html).toContain('Ended')
    expect(html).toContain('Part of promotion number')
    for (const tile of ['sales', 'units', 'invoices', 'discount', 'depth']) expect(html).toContain(`data-pp-tile="${tile}"`)
    // 4511: the verdict tile beside the five.
    expect(html.match(/data-pp-tile=/g)).toHaveLength(6)
    expect(html).toContain('data-pp-tile="verdict"')
    expect(html).toContain('Read on sales, not profit.')
    expect(html).not.toMatch(/<details[^>]*open/)
  })

  it('a promotion number opens in promotion-number mode: one run, Mixed with its shares, day N of M', () => {
    const html = draw('/analytics/promotions/performance?pr=PR-0007', (c) => seedOpened(c, 'PR-0007', PR, [PR, BB]))
    expect(html).toContain('data-pp-scope="promotion_number"')
    expect(html).toContain('Promotion number')
    expect(html).toContain('Mixed (Buy X get Y free')
    expect(html).toContain('day ⁨35⁩ of ⁨46⁩')
    expect(html).not.toContain('data-pp-read-as')
  })

  it('no promotion named: the find box and the running and recent list, open', () => {
    const html = draw('/analytics/promotions/performance', () => {})
    expect(html).toContain('data-pp-find-input')
    expect(html).toMatch(/<details[^>]*open/)
    expect(html).toContain('data-pp-recent-row="BB0040"')
    expect(html).toContain('href="/analytics/promotions/performance?pr=PR-0007&amp;lang=en"')
    expect(html).not.toContain('data-pp-header')
  })

  it('in Arabic the page is right to left and in Arabic', () => {
    const html = draw('/analytics/promotions/performance?bb=BB0040&pr=PR-0007&lang=ar', (c) => seedOpened(c, 'BB0040', BB, [BB]))
    expect(html).toContain('dir="rtl" lang="ar"')
    expect(html).toContain('هل نجح؟')
    expect(html).toContain('اشترِ واحصل مجاناً')
    expect(html).toContain('القراءة على المبيعات لا على الربح.')
  })

  it('hidden until the rollout, and behind the view grant', () => {
    expect(draw('/analytics/promotions/performance', () => {}, ['PriceWatch:03'])).toContain('No access to promotion performance')
    vi.stubEnv('VITE_PROMOTION_PERFORMANCE', '')
    expect(draw('/analytics/promotions/performance', () => {})).not.toContain('data-pp-page')
  })
})

describe('Read as switches scope and the URL', () => {
  it('a bonus buy with a promotion number offers both; the address says which is pressed and which reading shows', () => {
    const asThis = draw('/analytics/promotions/performance?bb=BB0040&pr=PR-0007', (c) => seedOpened(c, 'BB0040', BB, [BB]))
    expect(asThis).toContain('data-pp-read-as')
    expect(asThis).toMatch(/aria-pressed="true"[^>]*data-pp-scope-option="this"/)
    expect(asThis).toMatch(/aria-pressed="false"[^>]*data-pp-scope-option="promotion_number"/)

    const asNumber = draw('/analytics/promotions/performance?bb=BB0040&pr=PR-0007&as=number', (c) => seedOpened(c, 'PR-0007', PR, [PR, BB]))
    expect(asNumber).toMatch(/aria-pressed="true"[^>]*data-pp-scope-option="promotion_number"/)
    expect(asNumber).toContain('data-pp-scope="promotion_number"')
    expect(asNumber).toContain('Mixed (')
  })
})
