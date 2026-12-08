/**
 * oms 1058 (BackOffice spec 4952, tickets 4956/4957): the promotion page's Buyers section - who the promotion brought in,
 * its discount and sales by group, and who came back at the regular price - drawn as static markup with the read (BO
 * `PromotionReading.Buyers`) seeded in the query cache.
 */
import { createElement } from 'react'
import i18n from '@/core/i18n'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { PromotionFound, PromotionReading, PromotionSearchResult } from '@/core/models/promotion-performance'
import type { PromotionBuyers } from '@/core/models/shoppers'
import { promotionBuyersFixture } from '@/core/shoppers/__fixtures__/shoppers'
import ar from '@/locales/ar/promotion-performance.json'
import PromotionPerformancePage from './PromotionPerformancePage'
import { PP_KEYS } from './api'
import { readingRequestOf } from './find'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const BB = {
  kind: 'bonus_buy',
  scope: 'this',
  key: 'BB4956',
  name: 'Skin care week',
  promotionNumber: null,
  validFrom: '2026-10-01',
  validTo: '2026-10-31',
  running: false,
  bonusBuys: 0,
  type: 'percent_off',
  typeEn: 'Percent off',
  typeAr: 'خصم بنسبة',
  ruleLabelEn: '',
  ruleLabelAr: '',
  match: 'exact',
} as unknown as PromotionFound

const reading = (buyers?: PromotionBuyers): PromotionReading =>
  ({
    subject: { kind: BB.kind, key: BB.key, scope: BB.scope },
    reading: 'summary',
    from: BB.validFrom,
    to: BB.validTo,
    daysRun: 31,
    header: { type: BB.type, typeEn: BB.typeEn, typeAr: BB.typeAr, types: [], name: BB.name, running: false, dayOfRun: 31, daysTotal: 31, coveredItems: null },
    summary: { salesValue: 9300, units: 310, discount: 3100, invoices: 155, stores: 12, discountDepth: 0.25, discountPerInvoice: 20, salesPerDay: 300, salesPerStorePerDay: 25, unitsPerDay: 10, unitsPerStorePerDay: 0.8, discountPerDay: 100, discountPerStorePerDay: 8.3, invoicesPerDay: 5, invoicesPerStorePerDay: 0.4 },
    notes: [],
    ...(buyers ? { buyers } : {}),
  }) as unknown as PromotionReading

const search = (text: string, ...matches: PromotionFound[]): PromotionSearchResult => ({ text, matches, more: false })

const URL_EN = '/analytics/promotions/performance?kind=bonus_buy&bb=BB4956'

const draw = (url: string, buyers?: PromotionBuyers) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(['Analytics:03']))
  client.setQueryData(PP_KEYS.search(''), search(''))
  client.setQueryData(PP_KEYS.search('BB4956'), search('BB4956', BB))
  client.setQueryData(PP_KEYS.read(readingRequestOf(BB)), reading(buyers))
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}

/** The Buyers section alone, so other sections' words cannot satisfy an assertion. */
const section = (html: string): string => {
  const at = html.indexOf('data-pp-buyers=')
  expect(at, 'the buyers section is drawn').toBeGreaterThan(-1)
  const start = html.lastIndexOf('<section', at)
  return html.slice(start, html.indexOf('</section>', at) + '</section>'.length)
}

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe('the Buyers section on the promotion page', () => {
  it('is absent when the read does not return it (the server switch off)', () => {
    const html = draw(URL_EN)
    expect(html).toContain('data-pp-page')
    expect(html).not.toContain('data-pp-buyers')
  })

  it('is drawn when the read returns it', () => {
    expect(section(draw(URL_EN, promotionBuyersFixture()))).toContain('data-pp-buyers="read"')
  })

  it('shows the member buyers and, apart, the invoices with no loyalty number, with their money', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    expect(html).toMatch(/data-pp-buyers-whole="members".*?1,500.*?SAR ⁨900,000⁩.*?SAR ⁨100,000⁩/)
    expect(html).toMatch(/data-pp-buyers-whole="without-number".*?640.*?SAR ⁨210,000⁩.*?SAR ⁨20,000⁩/)
  })

  it('shows the four classes as counts and shares of the buyers, by the server names', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    expect(html).toMatch(/data-pp-buyers-class="already_buying".*?Kept buying.*?700.*?⁨46\.7⁩%/)
    expect(html).toMatch(/data-pp-buyers-class="lapsed".*?Had stopped.*?300.*?⁨20\.0⁩%/)
    // a class under the minimum: words, never a number, and no share worked out of it
    expect(html).toMatch(/data-pp-buyers-class="new_to_category".*?data-shoppers-count="fewer">Fewer than ⁨20⁩</)
    // a withheld class shows nothing at all - neither a count nor a share
    const withheld = html.match(/data-pp-buyers-class="new_to_product".*?<\/tr>/)?.[0] ?? ''
    expect(withheld).toContain('data-shoppers-count="withheld"')
    expect(withheld.replace(/<[^>]*>/g, '')).not.toMatch(/\d/)
  })

  it('shows sales and discount by frequency group and by promotion group, each ending in the buyers total', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    for (const name of ['frequency', 'promotion']) expect(html).toContain(`data-pp-buyers-groups="${name}"`)
    expect(html).toMatch(/data-shoppers-row="occasional".*?Now and then.*?500.*?SAR ⁨250,000⁩.*?SAR ⁨30,000⁩/)
    expect(html).toMatch(/data-shoppers-row="only".*?Fewer than ⁨20⁩/)
    expect(html.match(/data-shoppers-row="total"/g)).toHaveLength(2)
  })

  it("'Fewer than 20' is words, never a number", () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    for (const m of html.matchAll(/data-shoppers-count="fewer">([^<]*)</g)) expect(m[1]).toBe('Fewer than ⁨20⁩')
    expect(html).not.toMatch(/data-shoppers-count="fewer">\s*\d/)
  })

  it('per item, who came back at the regular price: the count, its share and by class, over its window', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    const row = html.match(/data-pp-buyers-item="100200300".*?<\/tr>/)?.[0] ?? ''
    expect(row).toContain('data-pp-came-back="measured"')
    expect(row).toMatch(/45.*?⁨37\.5⁩%/)
    // a class's share is of that class's own buyers, and says so
    expect(row).toMatch(/Kept buying.*?25.*?⁨41\.0⁩% of this class&#x27;s buyers/)
    expect(row).toMatch(/Had stopped.*?Fewer than ⁨20⁩/)
    expect(row).toContain('2026-11-01')
    expect(row).toContain('2026-12-26')
  })

  it('too early and no regular-price period are words, never a zero', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    const early = html.match(/data-pp-buyers-item="100200301".*?<\/tr>/)?.[0] ?? ''
    const noRegular = html.match(/data-pp-buyers-item="100200302".*?<\/tr>/)?.[0] ?? ''
    expect(early).toContain('data-pp-came-back="too_early"')
    expect(early).toContain('Too early: the ⁨56⁩ days after the promotion are not over yet')
    expect(noRegular).toContain('data-pp-came-back="no_regular_period"')
    expect(noRegular).toContain('No regular-price period: on a promotion on ⁨50⁩ of ⁨56⁩ days')
    for (const cell of [early, noRegular]) {
      const cameBack = cell.slice(cell.indexOf('data-pp-came-back='))
      expect(cameBack).not.toMatch(/>\s*0\s*</)
      expect(cameBack).not.toContain('%')
    }
    // a window the server could not read (0 days): the words name no number
    const unread = promotionBuyersFixture()
    unread.items = unread.items.map((i) => (i.cameBack ? { ...i, cameBack: { ...i.cameBack, days: 0, windowFrom: '', windowTo: '' } } : i))
    const zeroDays = section(draw(URL_EN, unread))
    expect(zeroDays).toContain('Too early: the days after the promotion are not over yet')
    expect(zeroDays).toContain('No regular-price period: the item was on a promotion on most of the days after it')
    for (const cell of zeroDays.matchAll(/data-pp-came-back=.*?<\/td>/g)) expect(cell[0]).not.toContain('⁨0⁩')
    const unavailable = html.match(/data-pp-buyers-item="100200303".*?<\/tr>/)?.[0] ?? ''
    expect(unavailable).toContain('data-pp-came-back="unavailable"')
    expect(unavailable).toContain('Not available')
  })

  it('says beside the figures that the reading cannot tell whether a sale needed the promotion, in the server words', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    expect(html).toMatch(/data-pp-buyers-caution.*?Whether a sale needed the promotion is not read here \(server words\)/)
    // the server sent none: the page's own sentence
    const bare = section(draw(URL_EN, promotionBuyersFixture({ definitions: [] })))
    expect(bare).toMatch(/data-pp-buyers-caution.*?The reading cannot say whether a sale needed the promotion\./)
  })

  it("shows each of the server's definitions, and the short-history warning only when it applies", () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    for (const term of ['buyers', 'came_back']) expect(html).toContain(`data-pp-buyers-term="${term}"`)
    expect(html).toContain('Came back: bought again at the regular price (server words).')
    expect(html).not.toContain('data-pp-buyers-history-short')
    expect(section(draw(URL_EN, promotionBuyersFixture({ historyShort: true })))).toMatch(/data-pp-buyers-history-short.*?The history is short/)
  })

  it('a section that is not read says why in words and shows no figure', () => {
    for (const state of ['not_built', 'no_sale', 'not_a_bonus_buy', 'out_of_reach', 'unavailable']) {
      const html = section(draw(URL_EN, promotionBuyersFixture({ state, whole: null, items: [] })))
      expect(html).toContain(`data-pp-buyers-state="${state}"`)
      expect(html).not.toContain('data-shoppers-row')
      expect(html).not.toMatch(/buyers\.[a-z]/)
    }
  })

  it('no colour carries meaning: ink and muted text only, every state in words', () => {
    const html = section(draw(URL_EN, promotionBuyersFixture()))
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))
    expect(classes.filter((c) => /^(text|bg|border|fill|stroke)-(red|green|amber|yellow|emerald|rose|orange|lime|destructive|success|warning|danger|ok|bad|warn)/.test(c))).toEqual([])
    for (const m of html.matchAll(/data-pp-came-back="(\w+)">(.*?)<\/td>/g)) expect(m[2].replace(/<[^>]*>/g, '').trim().length, m[1]).toBeGreaterThan(0)
  })

  it('Arabic and English, right to left, with the server Arabic words', () => {
    const page = draw(`${URL_EN}&lang=ar`, promotionBuyersFixture())
    expect(page).toMatch(/^<div dir="rtl" lang="ar"/)
    const html = section(page)
    const t = i18n.getFixedT('ar', 'promotion-performance')
    expect(html).toContain(ar.buyers.title)
    expect(html).toContain('ظل يشتري')
    expect(html).toContain('لا يُقرأ هنا إن كان البيع يحتاج إلى العرض (كلمات الخادم).')
    expect(html).toContain(t('buyers.cameBack.tooEarly', { days: '⁨56⁩' }))
    expect(html).toContain(i18n.getFixedT('ar', 'shoppers')('figure.fewerThan', { n: '⁨20⁩' }))
    expect(html).not.toContain('Kept buying')
    expect(html).not.toContain('Too early')
    expect(html).not.toMatch(/buyers\.[a-z]/)
  })
})
