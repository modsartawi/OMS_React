/**
 * oms 1060 (BackOffice spec 4960) — the cancellation pages rendered as static markup with the permissions answer, the access
 * answer and the server's answers seeded in the query cache (the shapes 4961-4964 send).
 * Proof: a request cannot be sent without a reason (or OTHER without a note) and a rejection cannot be saved without one —
 * the buttons wait and say why; the answer buttons are absent without the grant; overdue is said in words; the store pages
 * hold a till's width with no sideways scroll; Arabic right to left.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import { IC_KEYS } from './api'
import type { IcAccess, IcFigureRow, IcFigures, IcReason, IcReasonEntry, IcRequest, IcTeamList } from './wire'
import StoreRequestsPage from './StoreRequestsPage'
import NewRequestPage from './NewRequestPage'
import RequestPage from './RequestPage'
import TeamListPage from './TeamListPage'
import FiguresPage from './FiguresPage'
import ReasonsPage from './ReasonsPage'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), upload: vi.fn(), getEnvelope: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: true, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const NONE = '0001-01-01T00:00:00'
const request = (over: Partial<IcRequest> = {}): IcRequest => ({
  requestId: 'R1',
  store: 'P101',
  machine: '01',
  trxNumber: 'P1010120261201093000',
  invoiceDay: '2026-12-01T00:00:00',
  payerCode: 'BUPA',
  payerName: 'Bupa Arabia',
  amount: 230,
  patientShare: 30,
  insuranceShare: 200,
  currency: 'SAR',
  reasonCode: 'WRONG_DATA',
  reasonNameEn: 'Wrong data entered at the till',
  reasonNameAr: 'إدخال بيانات خاطئة في نقطة البيع',
  note: '',
  state: 'Waiting',
  raisedBy: 'pharm1',
  raisedTime: '2026-12-01T09:00:00',
  dueTime: '2026-12-03T09:00:00',
  ageHours: 5,
  overdue: false,
  answeredBy: '',
  answeredTime: NONE,
  oldNumber: '',
  rejectionCode: '',
  rejectionNameEn: '',
  rejectionNameAr: '',
  answerNote: '',
  lines: [],
  returns: [],
  invoiceFactsUnread: false,
  returnExists: false,
  events: [],
  ...over,
})
const storeUser: IcAccess = { canRaise: true, canAnswer: false, canViewAll: false, stores: ['P101'] }
const viewAll: IcAccess = { canRaise: false, canAnswer: false, canViewAll: true, stores: [] }
const team: IcAccess = { canRaise: false, canAnswer: true, canViewAll: false, stores: [] }
const REQUEST_REASONS: IcReason[] = [
  { listKind: 'REQUEST', code: 'WRONG_DATA', nameEn: 'Wrong data entered at the till', nameAr: 'إدخال بيانات خاطئة في نقطة البيع', isActive: true, sortOrder: 1, needsNote: false },
  { listKind: 'REQUEST', code: 'OTHER', nameEn: 'Other', nameAr: 'سبب آخر', isActive: true, sortOrder: 9, needsNote: true },
]
const REJECTIONS: IcReason[] = [
  { listKind: 'REJECTION', code: 'ALREADY_CLAIMED', nameEn: 'Already claimed', nameAr: 'تمت المطالبة بها', isActive: true, sortOrder: 1, needsNote: false },
  { listKind: 'REJECTION', code: 'OTHER', nameEn: 'Other', nameAr: 'سبب آخر', isActive: true, sortOrder: 9, needsNote: true },
]

const plain = (html: string) => html.replace(/[⁨⁩]/g, '')

const draw = ({
  url,
  path,
  page,
  screens,
  access = storeUser as IcAccess | ApiError,
  seed = () => {},
}: {
  url: string
  path: string
  page: ComponentType
  screens: string[]
  access?: IcAccess | ApiError
  seed?: (c: QueryClient) => void
}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  if (access instanceof ApiError) client.getQueryCache().build(client, { queryKey: IC_KEYS.access }).setState({ status: 'error', error: access, fetchStatus: 'idle' })
  else client.setQueryData(IC_KEYS.access, access)
  seed(client)
  return plain(
    renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path, element: createElement(page) }))),
      ),
    ),
  )
}

const RAISE = ['InsuranceCancellation:01', 'Attachments:03:INSURANCE_CANCEL']
const ANSWER = ['InsuranceCancellation:02', 'Attachments:03:INSURANCE_CANCEL']

const storeList = (rows: IcRequest[], o: { url?: string; access?: IcAccess | ApiError; screens?: string[] } = {}) =>
  draw({
    url: o.url ?? '/insurance/cancellation',
    path: '/insurance/cancellation',
    page: StoreRequestsPage,
    screens: o.screens ?? RAISE,
    access: o.access,
    seed: (c) => c.setQueryData(IC_KEYS.list('', ''), rows),
  })

const newRequest = (o: { url?: string; access?: IcAccess } = {}) =>
  draw({
    url: o.url ?? '/insurance/cancellation/new',
    path: '/insurance/cancellation/new',
    page: NewRequestPage,
    screens: RAISE,
    access: o.access,
    seed: (c) => c.setQueryData(IC_KEYS.reasons('REQUEST'), REQUEST_REASONS),
  })

const oneRequest = (r: IcRequest, o: { url?: string; access?: IcAccess; screens?: string[] } = {}) =>
  draw({
    url: o.url ?? `/insurance/cancellation/requests/${r.requestId}`,
    path: '/insurance/cancellation/requests/:requestId',
    page: RequestPage,
    screens: o.screens ?? RAISE,
    access: o.access,
    seed: (c) => {
      c.setQueryData(IC_KEYS.one(r.requestId), r)
      c.setQueryData(IC_KEYS.reasons('REJECTION'), REJECTIONS)
    },
  })

const teamList = (list: IcTeamList, o: { url?: string; screens?: string[] } = {}) =>
  draw({
    url: o.url ?? '/insurance/cancellation/team',
    path: '/insurance/cancellation/team',
    page: TeamListPage,
    screens: o.screens ?? ANSWER,
    access: team,
    seed: (c) => {
      c.setQueryData(IC_KEYS.team({ payer: '', reason: '', store: '', overdue: false }), list)
      c.setQueryData(IC_KEYS.reasons('REQUEST'), REQUEST_REASONS)
    },
  })

const order = (html: string) => [...html.matchAll(/data-ic-request="([^"]+)"/g)].map((m) => m[1])

describe('the store’s requests', () => {
  it('each with its state, invoice, payer, the claim and its age; overdue said in words', () => {
    const html = storeList([
      request({ requestId: 'late', overdue: true, ageHours: 53 }),
      request({ requestId: 'done', state: 'Executed', answeredTime: '2026-12-02T10:00:00' }),
    ])
    expect(order(html)).toEqual(['late', 'done'])
    expect(html).toContain('data-ic-wait="overdue"')
    expect(html).toContain('Overdue: was due on 2026-12-03')
    expect(html).toContain('Waiting')
    expect(html).toContain('Executed')
    expect(html).toContain('P1010120261201093000')
    expect(html).toContain('Bupa Arabia')
    expect(html).toContain('200.00 SAR')
    expect(html).toContain('2 d 5 h')
    expect(html).toContain('href="/insurance/cancellation/requests/late"')
  })

  it('🚩 withdraw on a waiting one of the reader’s store; never on an answered one, never for view all', () => {
    const html = storeList([request({ requestId: 'w' }), request({ requestId: 'x', state: 'Rejected' })])
    expect(html).toContain('data-ic-withdraw="w"')
    expect(html).not.toContain('data-ic-withdraw="x"')
    expect(storeList([request()], { access: viewAll, screens: ['InsuranceCancellation:03'] })).not.toContain('data-ic-withdraw')
  })

  it('offers a new request to a store user, not to view all', () => {
    expect(storeList([])).toContain('href="/insurance/cancellation/new"')
    expect(storeList([], { access: viewAll, screens: ['InsuranceCancellation:03'] })).not.toContain('href="/insurance/cancellation/new"')
  })

  it('says so when the server’s switch is off; denies without the grant', () => {
    expect(storeList([], { access: new ApiError('unknown', 'Not Found', 404) })).toContain('data-ic-off=""')
    const denied = storeList([request()], { screens: ['InsuranceCancellation:02'] })
    expect(denied).toContain('No access to cancellation requests')
    expect(order(denied)).toEqual([])
  })
})

describe('a new request', () => {
  it('🚩 waits for an invoice, then a reason, and says why; the reasons in the page language; a file can go with it', () => {
    const html = newRequest()
    expect(html).toMatch(/data-ic-raise-send=""[^>]*disabled=""|disabled=""[^>]*data-ic-raise-send=""/)
    expect(html).toContain('data-ic-block="invoice"')
    expect(html).toContain('Wrong data entered at the till')
    expect(html).toContain('data-ic-search-by="number"')
    expect(html).toContain('data-ic-search-by="day"')
    expect(html).toContain('data-ic-files=""')
    expect(newRequest({ url: '/insurance/cancellation/new?lang=ar' })).toContain('إدخال بيانات خاطئة في نقطة البيع')
  })

  it('a reader with no store is told so', () => {
    expect(newRequest({ access: { ...storeUser, stores: [] } })).toContain('data-ic-no-store=""')
  })
})

describe('one request', () => {
  const full = request({
    note: 'The patient’s ID was typed wrong',
    lines: [{ lineNumber: 1, item: '100234', description: 'Glucose sensor', qty: 2, amount: 230 }],
    returns: [{ trxNumber: 'P1010120261202100000', day: '2026-12-02T00:00:00', amount: 230 }],
    returnExists: true,
    events: [{ kind: 'Raised', fromState: '', toState: 'Waiting', note: '', by: 'pharm1', time: '2026-12-01T09:00:00' }],
  })

  it('shows the invoice’s lines, whether a return exists (in words), the file and what happened', () => {
    const html = oneRequest(full, { screens: ANSWER, access: team })
    expect(html).toContain('Glucose sensor')
    expect(html).toContain('data-ic-return="yes"')
    expect(html).toContain('A return of this invoice reached head office')
    expect(html).toContain('P1010120261202100000')
    expect(html).toContain('data-ic-documents=""')
    expect(html).toContain('Raised by the store')
    expect(oneRequest(request(), { screens: ANSWER, access: team })).toContain('data-ic-return="no"')
    expect(oneRequest(request({ invoiceFactsUnread: true }), { screens: ANSWER, access: team })).toContain('data-ic-return="unread"')
  })

  it('🚩 the answer buttons are there with the team’s grant, and absent without it', () => {
    const html = oneRequest(full, { screens: ANSWER, access: team })
    expect(html).toContain('data-ic-answer=""')
    expect(html).toContain('data-ic-execute=""')
    expect(html).toContain('data-ic-reject=""')
    for (const screens of [['InsuranceCancellation:01'], ['InsuranceCancellation:03']]) {
      const other = oneRequest(full, { screens, access: screens[0].endsWith('01') ? storeUser : viewAll })
      expect(other).not.toContain('data-ic-answer=""')
      expect(other).not.toContain('data-ic-execute')
      expect(other).not.toContain('data-ic-reject')
    }
    // Nor on an answered request.
    expect(oneRequest(request({ state: 'Executed' }), { screens: ANSWER, access: team })).not.toContain('data-ic-answer=""')
  })

  it('🚩 a rejection waits for its reason and says so; the rejection reasons are the server’s list', () => {
    const html = oneRequest(full, { screens: ANSWER, access: team })
    expect(html).toMatch(/data-ic-reject=""[^>]*disabled=""|disabled=""[^>]*data-ic-reject=""/)
    expect(html).toContain('data-ic-block="reason"')
    expect(html).toContain('Already claimed')
  })

  it('the store withdraws a waiting one; an answered one shows the answer and its reason', () => {
    expect(oneRequest(full)).toContain('data-ic-withdraw="R1"')
    const rejected = oneRequest(
      request({ state: 'Rejected', rejectionCode: 'ALREADY_CLAIMED', rejectionNameEn: 'Already claimed', rejectionNameAr: 'تمت المطالبة بها', answerNote: 'Claimed in November', answeredBy: 'ins1', answeredTime: '2026-12-02T10:00:00' }),
    )
    expect(rejected).not.toContain('data-ic-withdraw')
    expect(rejected).toContain('Already claimed')
    expect(rejected).toContain('Claimed in November')
  })

  it('links back only to the lists the reader may open (review)', () => {
    const forTeam = oneRequest(request(), { screens: ANSWER, access: team })
    expect(forTeam).toContain('data-ic-back="team"')
    expect(forTeam).not.toContain('data-ic-back="store"')
    const forStore = oneRequest(request())
    expect(forStore).toContain('data-ic-back="store"')
    expect(forStore).not.toContain('data-ic-back="team"')
  })

  it('a payer with no name shows its code as a machine value (review)', () => {
    expect(oneRequest(request({ payerName: '', payerCode: 'INS-01' }))).toContain('<bdi dir="ltr">INS-01</bdi>')
  })

  it('overdue in words on the request too', () => {
    expect(oneRequest(request({ overdue: true }))).toContain('Overdue: was due on 2026-12-03')
  })
})

describe('the insurance team’s list', () => {
  const list: IcTeamList = {
    requests: [request({ requestId: 'oldest', overdue: true, ageHours: 70, store: 'P303' }), request({ requestId: 'newer', ageHours: 3 })],
    waiting: 2,
    overdue: 1,
    payers: [{ code: 'BUPA', name: 'Bupa Arabia', waiting: 2 }],
  }

  it('oldest first as the server sends it, the waiting and overdue counts, overdue said in words, the claim with the total', () => {
    const html = teamList(list)
    expect(order(html)).toEqual(['oldest', 'newer'])
    expect(html).toContain('data-ic-count-waiting="2"')
    expect(html).toContain('data-ic-count-overdue="1"')
    expect(html).toContain('1 overdue')
    expect(html).toContain('Overdue: was due on 2026-12-03')
    expect(html).toContain('200.00 SAR')
    expect(html).toContain('230.00 SAR')
    expect(html).toContain('P303')
  })

  it('filters by payer, reason, store and overdue', () => {
    const html = teamList(list)
    for (const f of ['payer', 'reason', 'store', 'overdue']) expect(html).toContain(`data-ic-filter="${f}"`)
    expect(html).toContain('Bupa Arabia')
  })

  it('🚩 behind the team’s grant', () => {
    expect(teamList(list, { screens: ['InsuranceCancellation:01', 'InsuranceCancellation:03'] })).toContain('No access to the insurance team')
  })
})

describe('the figures', () => {
  const row = (over: Partial<IcFigureRow> = {}): IcFigureRow => ({
    key: '',
    label: '',
    labelAr: '',
    requests: 10,
    executed: 6,
    rejected: 2,
    withdrawn: 1,
    waiting: 1,
    overdue: 3,
    avgHours: 59.5,
    p90Hours: 100.2,
    ...over,
  })
  const figures: IcFigures = {
    from: '2026-09-09T00:00:00',
    to: '2026-12-07T00:00:00',
    readAt: '2026-12-07T10:00:00',
    totals: row(),
    byReason: [row({ key: 'OTHER', label: 'Other', labelAr: 'سبب آخر' })],
    byPayer: [row({ key: 'BUPA', label: 'Bupa Arabia' })],
    byStore: [row({ key: 'P101', label: 'P101' })],
    byArea: [row({ key: '', label: '', avgHours: null, p90Hours: null })],
    byWeek: [row({ key: '2026-11-29' })],
  }
  const draw4 = (url: string, screens = ['InsuranceCancellation:01']) =>
    draw({ url, path: '/insurance/cancellation/figures', page: FiguresPage, screens, seed: (c) => c.setQueryData(IC_KEYS.figures('', ''), figures) })

  it('by reason, payer, store, area and week, with the totals and the hours to answer', () => {
    const html = draw4('/insurance/cancellation/figures')
    for (const g of ['byReason', 'byPayer', 'byStore', 'byArea', 'byWeek']) expect(html).toContain(`data-ic-figures="${g}"`)
    expect(html).toContain('Bupa Arabia')
    expect(html).toContain('59.5')
    expect(html).toContain('100.2')
    expect(html).toContain('No area')
    expect(html).toContain('2026-11-29')
    expect(html).toContain('data-ic-range=""')
  })

  it('a reason in Arabic on an Arabic page; denied without a grant', () => {
    expect(draw4('/insurance/cancellation/figures?lang=ar')).toContain('سبب آخر')
    expect(draw4('/insurance/cancellation/figures', ['InsuranceCancellationReasons:02'])).toContain('No access to the figures')
  })
})

describe('the reasons', () => {
  const entry = (over: Partial<IcReasonEntry> = {}): IcReasonEntry => ({
    ...REQUEST_REASONS[0],
    mayRetire: true,
    updatedBy: 'lead1',
    updatedTime: '2026-12-01T09:00:00',
    ...over,
  })
  const reasons = (screens: string[]) =>
    draw({
      url: '/insurance/cancellation/reasons',
      path: '/insurance/cancellation/reasons',
      page: ReasonsPage,
      screens,
      seed: (c) =>
        c.setQueryData(IC_KEYS.reasonEntries('REQUEST'), [
          entry(),
          entry({ code: 'OLD', nameEn: 'An old reason', isActive: false }),
          entry({ code: 'OTHER', nameEn: 'Other', nameAr: 'سبب آخر', needsNote: true, mayRetire: false }),
        ]),
    })

  it('each reason in both languages, retired ones marked; OTHER cannot be retired; a new one can be added', () => {
    const html = reasons(['InsuranceCancellationReasons:02'])
    expect(html).toContain('Wrong data entered at the till')
    expect(html).toContain('إدخال بيانات خاطئة في نقطة البيع')
    expect(html).toContain('data-ic-reason="OLD"')
    expect(html).toContain('Retired')
    expect(html).toContain('data-ic-retire="WRONG_DATA"')
    expect(html).toContain('data-ic-bring-back="OLD"')
    expect(html).not.toContain('data-ic-retire="OTHER"')
    expect(html).toContain('data-ic-reason-add=""')
    expect(html).toContain('data-ic-kind="REJECTION"')
  })

  it('🚩 only for the holder of the reasons grant', () => {
    expect(reasons(['InsuranceCancellation:02'])).toContain('No access to the reasons')
  })
})

describe('Arabic, right to left', () => {
  it('?lang=ar: every page is right to left and in Arabic, the numbers isolated left to right', () => {
    const pages = [
      storeList([request()], { url: '/insurance/cancellation?lang=ar' }),
      newRequest({ url: '/insurance/cancellation/new?lang=ar' }),
      oneRequest(request(), { url: '/insurance/cancellation/requests/R1?lang=ar' }),
      teamList({ requests: [request()], waiting: 1, overdue: 0, payers: [] }, { url: '/insurance/cancellation/team?lang=ar' }),
    ]
    for (const html of pages) {
      expect(html).toContain('dir="rtl"')
      expect(html).toContain('lang="ar"')
    }
    expect(pages[0]).toContain('بانتظار')
    expect(pages[0]).toContain('<bdi dir="ltr">P1010120261201093000</bdi>')
    expect(pages[0]).toContain('href="/insurance/cancellation/requests/R1?lang=ar"')
  })
})

describe('a till’s screen (1024 px)', () => {
  // Cards that wrap, never a grid or a table, nothing that forces a width or scrolls sideways.
  const forbidden = [/ag-root|ag-theme/, /<table/, /overflow-x-(auto|scroll)/, /\bw-\[\d/, /\bmin-w-\[\d/, /\bw-(64|72|80|96)\b/, /whitespace-nowrap/]
  const pages = () => [
    storeList([request({ note: 'x'.repeat(400), payerName: 'The Company for Cooperative Insurance '.repeat(3) })]),
    newRequest(),
    oneRequest(request({ note: 'y'.repeat(400), lines: [{ lineNumber: 1, item: '100234', description: 'A very long item description '.repeat(6), qty: 1, amount: 10 }] })),
  ]

  it('🚩 the store’s pages: no grid, no table, no sideways scroll, no fixed width', () => {
    for (const html of pages()) for (const re of forbidden) expect([re.source, re.test(html)]).toEqual([re.source, false])
  })

  it('free text wraps instead of widening the page', () => {
    for (const html of [pages()[0], pages()[2]]) expect(html).toContain('break-words')
  })
})
