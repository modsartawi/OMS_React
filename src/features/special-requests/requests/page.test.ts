/**
 * oms 1047 (BackOffice spec 4780) — the store's special-request pages, rendered as static markup with the permissions
 * answer, the access answer and the server's answers seeded in the query cache (the shapes 4781-4786 send).
 * Proof: an arrived request at the top; a refused line's reason; the hand-over's refusal in the server's words; the mobile
 * masked for a reader who does not raise for the store; Arabic right to left; nothing that scrolls sideways.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { SrAccess, SrLine, SrRequest } from '@/core/models/special-requests'
import { SR_KEYS } from './api'
import StoreRequestsPage from './StoreRequestsPage'
import RequestPage from './RequestPage'
import RaiseRequestPage from './RaiseRequestPage'
import { RefusalBanner } from './parts'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn(), getEnvelope: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: true, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const NONE = '0001-01-01T00:00:00'
const line = (over: Partial<SrLine> = {}): SrLine => ({
  lineId: 'L1',
  lineNumber: 1,
  item: '100234',
  description: 'Glucose sensor',
  qty: 3,
  state: 'Supply',
  stateTime: '2026-12-01T09:00:00',
  urgentRequestId: '',
  stateReason: '',
  warehouse: '',
  storageLocation: '',
  approvedQty: 0,
  expectedOn: NONE,
  refusalReason: '',
  issuedOn: NONE,
  arrivedOn: NONE,
  collectedTrxNumber: '',
  collectedValue: 0,
  collectedOn: NONE,
  collectedBy: '',
  ...over,
})
const request = (over: Partial<SrRequest> = {}): SrRequest => ({
  requestId: 'R1',
  store: 'P101',
  storeName: 'Olaya',
  kind: 'Cash',
  state: 'Supply',
  stateTime: '2026-12-01T09:00:00',
  customerName: 'Mohammed Ali',
  customerMobile: '0551234567',
  mobileMasked: false,
  customerMasked: false,
  note: '',
  raisedBy: 'pharm1',
  raisedTime: '2026-12-01T09:00:00',
  closedTime: NONE,
  oldNumber: '',
  lines: [line()],
  arrived: false,
  events: [],
  ...over,
})
const storeUser: SrAccess = { canRaise: true, canViewAll: false, canListInsurance: false, canAnswerInsurance: false, canListPurchasing: false, canAnswerPurchasing: false, stores: ['P101'] }
const viewAll: SrAccess = { ...storeUser, canRaise: false, canViewAll: true, stores: [] }

const draw = ({
  url,
  page,
  path,
  screens = ['SpecialRequests:01', 'Attachments:03:SPECIAL_REQUEST'],
  access = storeUser as SrAccess | ApiError,
  seed = (_c: QueryClient) => {},
}: {
  url: string
  page: ComponentType
  path: string
  screens?: string[]
  access?: SrAccess | ApiError
  seed?: (c: QueryClient) => void
}) => {
  // A seeded error stays an error on mount (static markup runs no fetch).
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  if (access instanceof ApiError) client.getQueryCache().build(client, { queryKey: SR_KEYS.access }).setState({ status: 'error', error: access, fetchStatus: 'idle' })
  else client.setQueryData(SR_KEYS.access, access)
  seed(client)
  return plain(renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path, element: createElement(page) }))),
    ),
  ))
}

/** The markup without the first-strong isolates `fsi()` puts around interpolated values (asserted apart, by the bidi tests). */
const plain = (html: string) => html.replace(/[⁨⁩]/g, '')

const storeList = (rows: SrRequest[], opts: { url?: string; access?: SrAccess | ApiError; screens?: string[] } = {}) =>
  draw({
    url: opts.url ?? '/special-requests/store',
    path: '/special-requests/store',
    page: StoreRequestsPage,
    access: opts.access,
    screens: opts.screens,
    seed: (c) => c.setQueryData(SR_KEYS.list('', ''), rows),
  })

const oneRequest = (r: SrRequest, opts: { url?: string; access?: SrAccess; screens?: string[] } = {}) =>
  draw({
    url: opts.url ?? `/special-requests/requests/${r.requestId}`,
    path: '/special-requests/requests/:requestId',
    page: RequestPage,
    access: opts.access,
    screens: opts.screens,
    seed: (c) => c.setQueryData(SR_KEYS.one(r.requestId), r),
  })

const order = (html: string) => [...html.matchAll(/data-sr-request="([^"]+)"/g)].map((m) => m[1])

describe('the store’s list', () => {
  it('🚩 an ‘arrived, call the customer’ request is at the top, in words', () => {
    const html = storeList([
      request({ requestId: 'newest' }),
      request({ requestId: 'back', kind: 'Insurance', state: 'WaitingForStore' }),
      request({ requestId: 'arrived', arrived: true, lines: [line({ state: 'Arrived', arrivedOn: '2026-12-04T00:00:00' })] }),
    ])
    expect(order(html)).toEqual(['arrived', 'back', 'newest'])
    expect(html).toContain('Arrived — call the customer')
    expect(html).toContain('href="/special-requests/requests/arrived"')
    // Each line with its state in words and its day.
    expect(html).toContain('Arrived on')
    expect(html).toContain('2026-12-04')
  })

  it('offers Raise to a store user, not to a reader who only views all', () => {
    expect(storeList([request()])).toContain('href="/special-requests/store/new"')
    expect(storeList([request()], { access: viewAll, screens: ['SpecialRequests:03'] })).not.toContain('href="/special-requests/store/new"')
  })

  it('🚩 the mobile is masked for a reader who does not raise for the store', () => {
    const html = storeList([request({ store: 'P202', customerName: 'Mohammed A.', customerMobile: '******4567', mobileMasked: true, customerMasked: true })], {
      access: viewAll,
      screens: ['SpecialRequests:03'],
    })
    expect(html).toContain('******4567')
    expect(html).not.toContain('0551234567')
    expect(html).toContain('data-sr-masked=""')
  })

  it('says so when the server’s switch is off (Access answers 404)', () => {
    const html = storeList([], { access: new ApiError('unknown', 'Not Found', 404) })
    expect(html).toContain('data-sr-off=""')
    expect(html).toContain('Special requests are switched off on this server.')
  })

  it('is behind the grant: no Raise and no ViewAll, no list', () => {
    const html = storeList([request()], { screens: ['DemandPlanningUrgent:01'] })
    expect(html).toContain('No access to special requests')
    expect(order(html)).toEqual([])
  })
})

describe('one request', () => {
  it('🚩 a refused line shows its reason; each line its state in words', () => {
    const html = oneRequest(
      request({
        lines: [
          line({ lineId: 'L1', state: 'Refused', stateReason: 'UrgentRefused', refusalReason: 'Discontinued by the supplier' }),
          line({ lineId: 'L2', lineNumber: 2, item: '', description: 'Freestyle Libre 3', state: 'WaitingForStock', stateReason: 'Described', expectedOn: '2026-12-20T00:00:00' }),
          line({ lineId: 'L3', lineNumber: 3, item: '100235', state: 'OnTheWay', approvedQty: 2, issuedOn: '2026-12-03T00:00:00' }),
        ],
      }),
    )
    expect(html).toContain('Refused')
    expect(html).toContain('Discontinued by the supplier')
    expect(html).toContain('Waiting for stock, expected on')
    expect(html).toContain('2026-12-20')
    expect(html).toContain('Not in the item master')
    expect(html).toContain('On the way, sent by the warehouse on')
    expect(html).toContain('2 of 3 approved')
  })

  it('the store’s reader gets the hand-over on an arrived request, the answer on a sent-back one, the cancel before anything is on the way', () => {
    const arrived = oneRequest(request({ arrived: true, lines: [line({ state: 'Arrived', arrivedOn: '2026-12-04T00:00:00' })] }))
    expect(arrived).toContain('data-sr-handover=""')
    expect(arrived).not.toContain('data-sr-cancel=""')
    const back = oneRequest(request({ kind: 'Insurance', state: 'WaitingForStore', events: [{ lineId: '', kind: 'InsuranceSentBack', fromState: 'Insurance', toState: 'WaitingForStore', note: 'The card is unreadable', by: 'ins1', time: '2026-12-02T10:00:00' }] }))
    expect(back).toContain('data-sr-answer=""')
    expect(back).toContain('data-sr-cancel=""')
    expect(back).toContain('The card is unreadable')
    expect(back).toContain('Sent back by the insurance team')
  })

  it('🚩 masked for a reader who cannot raise for the store: no whole mobile, no action', () => {
    const html = oneRequest(request({ store: 'P202', customerName: 'Mohammed A.', customerMobile: '******4567', mobileMasked: true, customerMasked: true, arrived: true, lines: [line({ state: 'Arrived' })] }), {
      access: viewAll,
      screens: ['SpecialRequests:03'],
    })
    expect(html).toContain('******4567')
    expect(html).toContain('masked: you do not raise requests for this store')
    expect(html).not.toContain('data-sr-handover')
    expect(html).not.toContain('data-sr-cancel')
    expect(html).toContain('only the store&#x27;s own staff act on it')
  })

  it('🚩 a line moved over from BusinessMonitor already shipped: the store’s reader confirms its arrival; a reader outside the store cannot', () => {
    const moved = request({
      oldNumber: 'BM-7781',
      lines: [line({ lineId: 'L1', state: 'OnTheWay', stateReason: 'ImportedOnTheWay' }), line({ lineId: 'L2', lineNumber: 2, item: '100235', state: 'OnTheWay' })],
    })
    const html = oneRequest(moved)
    expect(html).toContain('data-sr-confirm-arrival="L1"')
    expect(html).not.toContain('data-sr-confirm-arrival="L2"')
    expect(html).toContain('It has arrived')
    expect(oneRequest({ ...moved, customerMasked: true, mobileMasked: true }, { access: viewAll, screens: ['SpecialRequests:03'] })).not.toContain('data-sr-confirm-arrival')
    expect(oneRequest(moved, { url: '/special-requests/requests/R1?lang=ar' })).toContain('وصل')
  })

  it('shows the request’s documents to a reader of the SPECIAL_REQUEST category', () => {
    expect(oneRequest(request())).toContain('data-sr-documents=""')
    expect(oneRequest(request(), { screens: ['SpecialRequests:01'] })).toContain('data-sr-documents-denied=""')
  })
})

describe('the hand-over’s refusal', () => {
  const draw = (code: string, message: string) =>
    renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(RefusalBanner, { error: new ApiError('business', message, 400, [{ errorCode: code, errorMessage: message }] as never, { code }), titleKey: 'handOver.refusedTitle' }),
      ),
    )

  it('🚩 a receipt that does not hold the item: the server’s own message', () => {
    const html = draw('SR-RECEIPT-ITEM', 'Receipt 000123 at P101 holds none of the items waiting for this customer.')
    expect(html).toContain('The hand-over was refused')
    expect(html).toContain('Receipt 000123 at P101 holds none of the items waiting for this customer.')
    expect(html).not.toContain('try again shortly')
  })

  it('a receipt not at the back office yet: try again in a minute', () => {
    expect(draw('SR-RECEIPT-NOT-FOUND', 'No sale 9 at P101 yet.')).toContain('try again shortly')
  })
})

describe('Arabic, right to left', () => {
  it('?lang=ar: the page is right to left and in Arabic, the codes and dates isolated left to right', () => {
    const html = storeList([request({ arrived: true, lines: [line({ state: 'Arrived', arrivedOn: '2026-12-04T00:00:00' })] })], { url: '/special-requests/store?lang=ar' })
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('lang="ar"')
    expect(html).toContain('وصل — اتصل بالعميل')
    expect(html).toContain('<bdi dir="ltr">0551234567</bdi>')
    expect(html).toContain('href="/special-requests/requests/R1?lang=ar"')
  })

  it('one request and the form in Arabic', () => {
    expect(oneRequest(request(), { url: '/special-requests/requests/R1?lang=ar' })).toContain('dir="rtl"')
    const form = draw({ url: '/special-requests/store/new?lang=ar', path: '/special-requests/store/new', page: RaiseRequestPage })
    expect(form).toContain('dir="rtl"')
    expect(form).toContain('طلب خاص جديد')
  })
})

describe('a store’s small screen', () => {
  // A till-side PC or a tablet: nothing may force a width or scroll sideways. Cards, never a grid; fields shrink.
  const forbidden = [/ag-root|ag-theme/, /overflow-x-(auto|scroll)/, /\bw-\[\d/, /\bmin-w-\[\d/, /\bw-(64|72|80|96)\b/, /whitespace-nowrap/]
  const pages = () => [
    storeList([request({ arrived: true }), request({ requestId: 'R2', customerName: 'عبدالرحمن بن عبدالعزيز بن عبدالله آل سعود الطويل جداً' })]),
    oneRequest(request({ note: 'x'.repeat(400), lines: [line({ description: 'A very long item description '.repeat(6) })] })),
    draw({ url: '/special-requests/store/new', path: '/special-requests/store/new', page: RaiseRequestPage }),
  ]

  it('🚩 no grid, no sideways scroll, no fixed width a narrow screen cannot hold', () => {
    for (const html of pages()) for (const re of forbidden) expect([re.source, re.test(html)]).toEqual([re.source, false])
  })

  it('free text wraps instead of widening the page', () => {
    for (const html of pages().slice(0, 2)) expect(html).toContain('break-words')
  })
})

describe('the free text carries no customer (BackOffice spec 4780 review R5)', () => {
  // The customer's name and mobile live in their own fields, masked outside the store; a note is shown to every reader as
  // typed (the server does not mask it), so the page says what not to write there.
  it('🚩 the raise form’s note and the store’s answer box each say so, in English and Arabic', () => {
    const form = draw({ url: '/special-requests/store/new', path: '/special-requests/store/new', page: RaiseRequestPage })
    expect(form).toContain('data-sr-no-customer="raise"')
    expect(form).toContain('No customer name or number here')
    const back = oneRequest(request({ kind: 'Insurance', state: 'WaitingForStore' }))
    expect(back).toContain('data-sr-no-customer="answer"')
    expect(back).toContain('No customer name or number here')
    const ar = draw({ url: '/special-requests/store/new?lang=ar', path: '/special-requests/store/new', page: RaiseRequestPage })
    expect(ar).toContain('لا تكتب هنا اسم العميل أو رقمه')
  })
})
