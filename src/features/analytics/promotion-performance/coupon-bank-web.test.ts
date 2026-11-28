/**
 * Ticket 4516 (BackOffice spec 4504 "The page"; stories 1, 3, 6, 33): a promotion without an uplift — a coupon campaign,
 * a bank card campaign, a web promotion, and a bonus buy whose uplift is not offered — opens on "Against another run" with
 * its Uplift tab greyed and the verdict tile's one-line reason; a coupon's header shows its shape and its Codes drill-down
 * the coupon block, opened on a code typed in the find box; the bank card campaigns come as a pick list with bank, dates
 * and channels. Static markup with the answers seeded in the query cache (the wire shapes of BO `PromotionSearchService`
 * and `PromotionReadingService`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { PromotionCouponBlock, PromotionFound, PromotionReading, PromotionSearchResult, PromotionUplift } from '@/core/models/promotion-performance'
import { foundHref, ppStateOf, withPpDrill } from '@/core/promotion-performance-routes'
import { openDrill } from './drill'
import PromotionPerformancePage from './PromotionPerformancePage'
import { PP_KEYS, promotionApi } from './api'
import { readingRequestOf } from './find'
import { openTab, tabClosed } from './tabs'
import { upliftRequestOf } from './uplift'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const PAGE = '/analytics/promotions/performance'
const answer = (): PermissionsAnswer => ({
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})
const found = (over: Partial<PromotionFound>): PromotionFound => ({
  kind: 'bonus_buy',
  scope: 'this',
  key: 'BB0040',
  name: 'Panadol buy 1 get 1',
  promotionNumber: '',
  validFrom: '2026-10-01',
  validTo: '2026-10-31',
  running: false,
  bonusBuys: 1,
  type: '',
  typeEn: '',
  typeAr: '',
  ruleLabelEn: '',
  ruleLabelAr: '',
  match: 'exact',
  ...over,
})
const COUPON = found({ kind: 'coupon', key: 'CPT00001', name: 'Seed code list', validTo: '2026-12-31', running: true, bonusBuys: 0 })
const BLUE = found({
  kind: 'bank_card',
  key: 'BLUEWEEK-2026',
  name: 'Al Rajhi Blue Week 2026',
  validFrom: '2026-10-25',
  validTo: '2026-11-01',
  bonusBuys: 0,
  bank: 'Al Rajhi',
  channels: 'both',
  match: 'listed',
})
const ALINMA = found({
  kind: 'bank_card',
  key: 'ALINMA-ONLINE-2026',
  name: 'Alinma 15% online, Sep-Oct 2026',
  validFrom: '2026-09-30',
  validTo: '2026-10-07',
  bonusBuys: 0,
  bank: 'Alinma',
  channels: 'online',
  match: 'listed',
})
const BASKET = found({ key: 'BB0077', name: 'Spend 200 save 30', type: 'spend_and_save', typeEn: 'Spend and save', ruleLabelEn: 'spend 200 save 30' })
const search = (text: string, ...matches: PromotionFound[]): PromotionSearchResult => ({ text, matches, more: false })

const note = (key: string, en: string) => ({ key, en, ar: en })
const NO_UPLIFT_COUPON = note('no-uplift-coupon', 'No uplift for a coupon: a coupon is a reason to visit, not a list of covered items, so it is read run against run.')

const BLOCK: PromotionCouponBlock = {
  template: 'CPT00001',
  name: 'Seed code list',
  material: 'COUP9001',
  shape: 'code_list',
  codesIssued: 7,
  codesUsed: 5,
  redemptionRate: 5 / 7,
  netRedemptions: 4,
  redemptions: 5,
  refunds: 1,
  cap: null,
  usesToDate: null,
  capUsedShare: null,
  refusedTries: [note('already_used', 'Already used'), note('unknown_code', 'Unknown code')].map((n, i) => ({ ...n, count: 3 - i })),
  refusedTriesTotal: 5,
  mismatches: [
    { ...note('burned_on_voided_sale', 'Burned on a voided sale'), count: 1 },
    { ...note('no_receipt_found', 'No receipt found'), count: 1 },
    { ...note('burned_with_no_discount', 'Burned with no discount'), count: 1 },
    { ...note('reversed_discount_kept', 'Reversed, discount kept'), count: 1 },
    { ...note('discount_with_no_redemption', 'Discount with no redemption'), count: 0 },
  ],
  online: [{ channel: 'own_app_web', invoices: 2, discount: 18.4 }],
  code: null,
}

const reading = (f: PromotionFound, over: Partial<PromotionReading> = {}): PromotionReading => ({
  subject: { kind: f.kind, key: f.key, scope: f.scope },
  reading: 'summary',
  from: f.validFrom,
  to: f.validTo,
  daysRun: 31,
  header: {
    type: null,
    typeEn: null,
    typeAr: null,
    ruleLabelEn: null,
    ruleLabelAr: null,
    depthBand: '10-20',
    types: [],
    name: f.name,
    promotionNumber: '',
    bonusBuys: 0,
    validFrom: f.validFrom,
    validTo: f.validTo,
    running: f.running,
    dayOfRun: 31,
    daysTotal: 31,
    coveredItems: null,
  },
  summary: {
    salesValue: 9300,
    units: 310,
    discount: 1550,
    invoices: 155,
    stores: 12,
    discountDepth: 0.15,
    discountPerInvoice: 10,
    salesPerDay: 300,
    salesPerStorePerDay: 25,
    unitsPerDay: 10,
    unitsPerStorePerDay: 0.8,
    discountPerDay: 50,
    discountPerStorePerDay: 4.2,
    invoicesPerDay: 5,
    invoicesPerStorePerDay: 0.4,
  },
  notes: [],
  ...over,
})

const draw = (url: string, seed: (client: QueryClient) => void) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer())
  client.setQueryData(PP_KEYS.search(''), search(''))
  seed(client)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}
const openCoupon = (client: QueryClient, code?: string) => {
  client.setQueryData(PP_KEYS.search('CPT00001'), search('CPT00001', COUPON))
  const block = code ? { ...BLOCK, code: { code, netRedemptions: 1, refusedTries: 2 } } : BLOCK
  client.setQueryData(PP_KEYS.read(readingRequestOf(COUPON, code)), reading(COUPON, { coupon: block, noUplift: NO_UPLIFT_COUPON }))
}

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => {
  vi.unstubAllEnvs()
  api.get.mockReset()
})

describe('coupon greys uplift and opens on runs', () => {
  it('every kind without an uplift opens on Against another run, whatever the address asks; a bonus buy on Uplift', () => {
    const built = () => true
    for (const kind of ['coupon', 'bank_card', 'web_promotion']) {
      expect(tabClosed('uplift', kind, built)).toBe('kind')
      expect(openTab(undefined, kind, built)).toBe('runs')
      expect(openTab('uplift', kind, built)).toBe('runs')
    }
    expect(openTab(undefined, 'bonus_buy', built)).toBe('uplift')
    // A bonus buy whose uplift the server does not offer (basket-wide, no item list): greyed too, with its own reason.
    expect(tabClosed('uplift', 'bonus_buy', built, false)).toBe('none')
    expect(openTab('uplift', 'bonus_buy', built, false)).toBe('runs')
    expect(tabClosed('runs', 'bonus_buy', built, false)).toBeNull()
  })

  it('a coupon: Uplift greyed, Against another run open, the verdict tile gives the one-line reason, the header its shape', () => {
    const html = draw(`${PAGE}?kind=coupon&bb=CPT00001`, (c) => openCoupon(c))
    expect(html).toMatch(/data-pp-tab="uplift" data-pp-tab-closed="kind"/)
    expect(html).toContain('data-pp-tab-panel="runs"')
    expect(html).toContain('data-pp-verdict="none"')
    expect(html).toContain(NO_UPLIFT_COUPON.en)
    expect(html).toMatch(/data-pp-fact="shape"[^]*?Code list/)
    expect(html).toContain('Coupon')
  })

  it('a basket-wide bonus buy: the uplift reading says not offered, so its tab is greyed and the page opens on runs', () => {
    const html = draw(`${PAGE}?bb=BB0077`, (c) => {
      c.setQueryData(PP_KEYS.search('BB0077'), search('BB0077', BASKET))
      c.setQueryData(PP_KEYS.read(readingRequestOf(BASKET)), reading(BASKET))
      const reason = note('no-uplift-basket', 'No uplift for a basket-wide offer.')
      c.setQueryData(
        PP_KEYS.read(upliftRequestOf(BASKET, ppStateOf(new URLSearchParams('bb=BB0077')))),
        reading(BASKET, { reading: 'uplift', notes: [reason], uplift: { offered: false } as PromotionUplift }),
      )
    })
    expect(html).toMatch(/data-pp-tab="uplift" data-pp-tab-closed="none"/)
    expect(html).toContain('data-pp-tab-panel="runs"')
    expect(html).toContain('No uplift for a basket-wide offer.')
  })
})

describe('typed code opens Codes with the code expanded', () => {
  it('the match carries its code into the address, and the address into the coupon reading', () => {
    const typed = { ...COUPON, code: 'CL-003' }
    expect(foundHref(typed)).toBe(`${PAGE}?kind=coupon&bb=CPT00001&code=CL-003`)
    expect(foundHref(COUPON)).toBe(`${PAGE}?kind=coupon&bb=CPT00001`)
    const state = ppStateOf(new URLSearchParams('kind=coupon&bb=CPT00001&code=CL-003'))
    expect(state.code).toBe('CL-003')
    expect(readingRequestOf(COUPON, state.code)).toEqual({
      kind: 'coupon',
      key: 'CPT00001',
      scope: 'this',
      reading: 'summary',
      from: '2026-10-01',
      to: '2026-12-31',
      code: 'CL-003',
    })
    expect(readingRequestOf(found({}), 'CL-003')).not.toHaveProperty('code')
  })

  it('a typed code: Codes open with the counts, refused tries by reason, the five mismatch lines and the code expanded', () => {
    const html = draw(`${PAGE}?kind=coupon&bb=CPT00001&code=CL-003`, (c) => openCoupon(c, 'CL-003'))
    expect(html).toMatch(/<details open=""[^>]*data-pp-codes/)
    expect(html).toContain('data-pp-code-expanded="CL-003"')
    for (const k of ['codesIssued', 'codesUsed', 'rate', 'net', 'online']) expect(html).toContain(`data-pp-coupon-count="${k}"`)
    expect(html).toContain('Already used')
    expect(html).toContain('Unknown code')
    expect(html.match(/data-pp-mismatch=/g)).toHaveLength(5)
    expect(html).toContain('Discount with no redemption')
  })

  it('no code typed: the Codes drill-down is offered (4517: a tab of the drill-down frame), not open, nothing expanded; another kind has none', () => {
    const html = draw(`${PAGE}?kind=coupon&bb=CPT00001`, (c) => openCoupon(c))
    expect(html).toContain('data-pp-drill-option="codes"')
    expect(html).not.toMatch(/<details open=""[^>]*data-pp-codes/)
    expect(html).not.toContain('data-pp-code-expanded')
    const bank = draw(`${PAGE}?kind=bank_card&bb=BLUEWEEK-2026`, (c) => {
      c.setQueryData(PP_KEYS.search('BLUEWEEK-2026'), search('BLUEWEEK-2026', BLUE))
      c.setQueryData(PP_KEYS.read(readingRequestOf(BLUE)), reading(BLUE))
    })
    expect(bank).not.toContain('data-pp-drill-option="codes"')
  })
})

describe('a coupon opened from a typed code can leave Codes', () => {
  it('picking another drill-down opens it; picking Codes again keeps the code', () => {
    const params = new URLSearchParams('kind=coupon&bb=CPT00001&code=CL-003')
    expect(openDrill(ppStateOf(params), COUPON)).toBe('codes')
    for (const d of ['where', 'item', 'day', 'customers'] as const)
      expect(openDrill(ppStateOf(withPpDrill(params, d)), COUPON), d).toBe(d)
    expect(openDrill(ppStateOf(withPpDrill(params, 'where', 'region')), COUPON)).toBe('where')
    expect(ppStateOf(withPpDrill(params, 'codes')).code).toBe('CL-003')
  })
})

describe('bank campaign pick list', () => {
  it('every bank card campaign with its bank, dates and channels, each opening its page', () => {
    const html = draw(PAGE, (c) => c.setQueryData(PP_KEYS.search('', 'bank_card'), search('', BLUE, ALINMA)))
    expect(html).toContain('data-pp-bank-list')
    expect(html).toContain('data-pp-bank-row="BLUEWEEK-2026"')
    expect(html).toContain('data-pp-bank-row="ALINMA-ONLINE-2026"')
    expect(html).toContain('Al Rajhi')
    expect(html).toContain('In store and online')
    expect(html).toContain('<bdi dir="ltr">2026-10-25 – 2026-11-01</bdi>')
    expect(html).toContain(`href="${PAGE}?kind=bank_card&amp;bb=BLUEWEEK-2026&amp;lang=en"`)
  })

  it('asks the search for the bank kind with no text', async () => {
    api.get.mockResolvedValue(search('', BLUE))
    await promotionApi.search('', 'bank_card')
    expect(api.get).toHaveBeenCalledWith('Analytics/Promotion/Search', { text: '', kind: 'bank_card' })
    await promotionApi.search('BB0040')
    expect(api.get).toHaveBeenLastCalledWith('Analytics/Promotion/Search', { text: 'BB0040' })
  })

  it('a bank campaign opened: its header names the bank and the channels; no uplift, so it opens on runs', () => {
    const html = draw(`${PAGE}?kind=bank_card&bb=BLUEWEEK-2026&lang=ar`, (c) => {
      c.setQueryData(PP_KEYS.search('BLUEWEEK-2026'), search('BLUEWEEK-2026', BLUE))
      c.setQueryData(PP_KEYS.read(readingRequestOf(BLUE)), reading(BLUE))
    })
    expect(html).toMatch(/data-pp-fact="bank"[^]*?Al Rajhi/)
    expect(html).toMatch(/data-pp-fact="channels"[^]*?في الفرع وعبر الإنترنت/)
    expect(html).toContain('data-pp-tab-panel="runs"')
  })
})
