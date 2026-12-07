/**
 * oms 1056 (BackOffice spec 4922, ticket 4931): the people's verdict on the promotion page, drawn as static markup with the
 * permissions answer, the search, the reading (BO `PromotionReading.Verdict`) and the reason list seeded in the query cache.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type {
  PromotionFound,
  PromotionPersonVerdict,
  PromotionReading,
  PromotionSearchResult,
  PromotionVerdictReason,
} from '@/core/models/promotion-performance'
import PromotionPerformancePage from './PromotionPerformancePage'
import { VerdictFormView, VerdictHistory } from './PeopleVerdict'
import { PP_KEYS } from './api'
import { readingRequestOf } from './find'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const BB: PromotionFound = {
  kind: 'web_promotion',
  scope: 'this',
  key: 'WP0040',
  name: 'Vitamins week',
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

const REASONS: PromotionVerdictReason[] = [
  { code: 'SUPPLIER_FUNDS', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'The supplier funds it', nameAr: 'المورّد يموّله', needsNote: false },
  { code: 'OTHER', family: 'OTHER', nameEn: 'Other (note required)', nameAr: 'سبب آخر (الملاحظة مطلوبة)', needsNote: true },
]

const VERDICT: PromotionPersonVerdict = {
  verdictId: '01KVERDICT00000000000000002',
  subject: { kind: 'web_promotion', key: 'WP0040', scope: 'this' },
  verdict: 'drop',
  verdictEn: 'Drop',
  verdictAr: 'إيقاف',
  reason: 'SUPPLIER_FUNDS',
  reasonEn: 'The supplier funds it',
  reasonAr: 'المورّد يموّله',
  family: 'BUSINESS_KNOWS_BETTER',
  note: 'Funding ends in November',
  givenBy: 'u1001',
  givenByName: 'Category Manager One',
  givenAt: '2026-12-01 10:15:00',
  current: true,
  figures: {} as PromotionPersonVerdict['figures'],
}

const reading = (verdict?: PromotionPersonVerdict): PromotionReading =>
  ({
    subject: { kind: BB.kind, key: BB.key, scope: BB.scope },
    reading: 'summary',
    from: BB.validFrom,
    to: BB.validTo,
    daysRun: 31,
    header: { type: BB.type, typeEn: BB.typeEn, typeAr: BB.typeAr, types: [], name: BB.name, running: false, dayOfRun: 31, daysTotal: 31, coveredItems: null },
    summary: { salesValue: 9300, units: 310, discount: 3100, invoices: 155, stores: 12, discountDepth: 0.25, discountPerInvoice: 20, salesPerDay: 300, salesPerStorePerDay: 25, unitsPerDay: 10, unitsPerStorePerDay: 0.8, discountPerDay: 100, discountPerStorePerDay: 8.3, invoicesPerDay: 5, invoicesPerStorePerDay: 0.4 },
    notes: [],
    ...(verdict ? { verdict } : {}),
  }) as unknown as PromotionReading

const search = (text: string, ...matches: PromotionFound[]): PromotionSearchResult => ({ text, matches, more: false })

const URL_EN = '/analytics/promotions/performance?kind=web_promotion&bb=WP0040'

const draw = (url: string, { verdict, screens = ['Analytics:03'], reasons }: { verdict?: PromotionPersonVerdict; screens?: string[]; reasons?: PromotionVerdictReason[] }) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  client.setQueryData(PP_KEYS.search(''), search(''))
  client.setQueryData(PP_KEYS.search('WP0040'), search('WP0040', BB))
  client.setQueryData(PP_KEYS.read(readingRequestOf(BB)), reading(verdict))
  if (reasons) client.setQueryData(PP_KEYS.verdictReasons(), reasons)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PromotionPerformancePage))),
  )
}

beforeEach(() => vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe("the people's verdict on the promotion page", () => {
  it('shows the latest verdict, its reason and note, who gave it and when, and says it is a record only', () => {
    const html = draw(URL_EN, { verdict: VERDICT })
    expect(html).toContain('data-pp-people-verdict')
    expect(html).toContain('data-pp-person-verdict="drop"')
    expect(html).toContain('Drop')
    expect(html).toContain('The supplier funds it')
    expect(html).toContain('Funding ends in November')
    expect(html).toContain('Category Manager One')
    expect(html).toContain('2026-12-01 10:15')
    expect(html).toContain('A verdict is a record: it changes no promotion.')
    expect(html).toContain('data-pp-verdict-earlier')
  })

  it('the section is absent when the read returns no verdict part, for a viewer', () => {
    expect(draw(URL_EN, {})).not.toContain('data-pp-people-verdict')
  })

  it('the control is absent without the grant, even with a verdict shown', () => {
    const html = draw(URL_EN, { verdict: VERDICT, reasons: REASONS })
    expect(html).toContain('data-pp-people-verdict')
    expect(html).not.toContain('data-pp-verdict-give')
  })

  it('with the grant, the control shows once the reasons are in, so the first verdict can be given', () => {
    const html = draw(URL_EN, { screens: ['Analytics:03', 'BusinessDecisions:02'], reasons: REASONS })
    expect(html).toContain('data-pp-people-verdict')
    expect(html).toContain('data-pp-verdict-give')
    expect(html).toContain('No verdict given yet.')
    // the reasons not in (the server switched off: a bare 404): no control and, with no verdict, no section
    expect(draw(URL_EN, { screens: ['Analytics:03', 'BusinessDecisions:02'] })).not.toContain('data-pp-people-verdict')
  })

  it('in Arabic the section is right to left and in Arabic, with the server Arabic words', () => {
    const html = draw(`${URL_EN}&lang=ar`, { verdict: VERDICT, screens: ['Analytics:03', 'BusinessDecisions:02'], reasons: REASONS })
    expect(html).toContain('dir="rtl" lang="ar"')
    expect(html).toContain('إيقاف')
    expect(html).toContain('المورّد يموّله')
    expect(html).toContain(i18n.getFixedT('ar', 'promotion-performance')('people.record'))
    expect(html).not.toContain('A verdict is a record')
    expect(html).not.toMatch(/people\.[a-z]/)
  })
})

describe('the verdict form', () => {
  const t = i18n.getFixedT('en', 'promotion-performance')
  const form = (over: Partial<{ verdict: string; reason: string; note: string }>) =>
    renderToStaticMarkup(
      createElement(VerdictFormView, {
        form: { verdict: 'keep', reason: 'SUPPLIER_FUNDS', note: '', ...over },
        reasons: REASONS,
        busy: false,
        error: null,
        lang: 'en',
        t,
        onChange: () => {},
        onSave: () => {},
        onCancel: () => {},
      }),
    )

  it("'Other' cannot be saved without a note", () => {
    const blocked = form({ reason: 'OTHER', note: '' })
    expect(blocked).toMatch(/<button[^>]*disabled=""[^>]*data-pp-verdict-save/)
    expect(blocked).toContain('data-pp-verdict-problem="note"')
    expect(form({ reason: 'OTHER', note: 'Stock runs out' })).not.toMatch(/<button[^>]*disabled=""[^>]*data-pp-verdict-save/)
  })

  it('offers keep, drop and review, and the server reasons in the page language', () => {
    const html = form({})
    for (const v of ['keep', 'drop', 'review']) expect(html).toContain(`data-pp-verdict-option="${v}"`)
    expect(html).toContain('The supplier funds it')
  })
})

describe('the earlier verdicts', () => {
  const t = i18n.getFixedT('en', 'promotion-performance')
  it('lists every verdict, the current one marked, the earlier ones kept', () => {
    const earlier = { ...VERDICT, verdictId: 'V1', verdict: 'keep' as const, verdictEn: 'Keep', current: false, givenAt: '2026-11-20 09:00:00' }
    const html = renderToStaticMarkup(createElement(VerdictHistory, { list: [VERDICT, earlier], lang: 'en', t }))
    expect(html.match(/data-pp-verdict-row=/g)).toHaveLength(2)
    expect(html).toContain('data-pp-verdict-current')
    expect(html).toContain('Keep')
    expect(html).toContain('2026-11-20 09:00')
  })
})
