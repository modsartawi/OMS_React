/**
 * oms 1048 (BackOffice spec 4780; 4782, 4784, 4787) — the three lists rendered as static markup with the permissions answer,
 * the access answer and the server's answers seeded in the query cache (the shapes the doors send).
 * Proof: an overdue request said in words; the answers offered only with the answer grant; purchasing's day worded as
 * expected; all requests filtered from the address (the store profile's link) opening each request; Arabic right to left;
 * nothing that scrolls sideways.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { SrAccess, SrInsuranceItem, SrLine, SrPurchasingItem, SrReason, SrRequest } from '@/core/models/special-requests'
import { serverQueryOf, srListFilterOf } from '@/core/special-requests/lists'
import { SR_KEYS } from './api'
import InsuranceListPage from './InsuranceListPage'
import PurchasingListPage from './PurchasingListPage'
import AllRequestsPage from './AllRequestsPage'
import StoreRequestsPage from './StoreRequestsPage'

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
  kind: 'Insurance',
  state: 'Insurance',
  stateTime: '2026-12-01T09:00:00',
  customerName: 'Mohammed A.',
  customerMobile: '******4567',
  mobileMasked: true,
  customerMasked: true,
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
const team: SrAccess = { canRaise: false, canViewAll: false, canListInsurance: true, canAnswerInsurance: true, canListPurchasing: true, canAnswerPurchasing: true, stores: [] }
const REASONS: SrReason[] = [
  { code: 'NOT_COVERED', label: 'Not covered by the policy', labelArabic: 'غير مشمول بتغطية الوثيقة', needsNote: false },
  { code: 'OTHER', label: 'Other', labelArabic: 'سبب آخر', needsNote: true },
]

const plain = (html: string) => html.replace(/[⁨⁩]/g, '')

const draw = ({ url, path, page, screens, seed }: { url: string; path: string; page: ComponentType; screens: string[]; seed: (c: QueryClient) => void }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  client.setQueryData(SR_KEYS.access, team)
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

const insuranceItem = (over: Partial<SrInsuranceItem> = {}): SrInsuranceItem => ({
  request: request(),
  waitingSince: '2026-12-01T09:00:00',
  ageHours: 98,
  ageDays: 4,
  limitDays: 2,
  overdue: true,
  ...over,
})

const insurance = (rows: SrInsuranceItem[], { url = '/special-requests/insurance', screens = ['SpecialRequestsInsurance:03', 'SpecialRequestsInsurance:02'] } = {}) =>
  draw({
    url,
    path: '/special-requests/insurance',
    page: InsuranceListPage,
    screens,
    seed: (c) => {
      c.setQueryData(SR_KEYS.insurance('Insurance'), rows)
      c.setQueryData(SR_KEYS.insuranceReasons, REASONS)
    },
  })

const purchasingItem = (over: Partial<SrPurchasingItem> = {}): SrPurchasingItem => ({
  request: request({ kind: 'Cash', state: 'Supply' }),
  line: line({ state: 'WaitingForStock', stateReason: 'NoWarehouseStock', warehouse: 'DR01', storageLocation: 'A003', expectedOn: '2026-12-20T00:00:00' }),
  waitingSince: '2026-11-28T09:00:00',
  ageHours: 170,
  ageDays: 7,
  limitDays: null,
  overdue: false,
  openQty: 120,
  overdueQty: 20,
  nextExpected: '2026-12-09T00:00:00',
  ...over,
})

const purchasing = (rows: SrPurchasingItem[], { url = '/special-requests/purchasing', screens = ['SpecialRequestsPurchasing:03', 'SpecialRequestsPurchasing:02'] } = {}) =>
  draw({
    url,
    path: '/special-requests/purchasing',
    page: PurchasingListPage,
    screens,
    seed: (c) => {
      c.setQueryData(SR_KEYS.purchasing, rows)
      c.setQueryData(SR_KEYS.purchasingReasons, REASONS)
    },
  })

const all = (rows: SrRequest[], url = '/special-requests/all', screens = ['SpecialRequests:03']) =>
  draw({
    url,
    path: '/special-requests/all',
    page: AllRequestsPage,
    screens,
    seed: (c) => c.setQueryData(SR_KEYS.all(serverQueryOf(srListFilterOf(new URLSearchParams(url.split('?')[1] ?? '')))), rows),
  })

const order = (html: string) => [...html.matchAll(/data-sr-request="([^"]+)"/g)].map((m) => m[1])

describe('the insurance list', () => {
  it('🚩 in the server’s order (oldest first), each with its wait; an overdue one says so in words', () => {
    const html = insurance([insuranceItem({ request: request({ requestId: 'old' }) }), insuranceItem({ request: request({ requestId: 'new' }), ageDays: 1, overdue: false })])
    expect(order(html)).toEqual(['old', 'new'])
    expect(html).toContain('Overdue — days waiting: 4, limit: 2')
    expect(html).toContain('Days waiting: 1 of 2 allowed')
    expect(html).toContain('href="/special-requests/requests/old"')
    // The customer masked: the team does not raise for the store.
    expect(html).toContain('******4567')
  })

  it('offers approve, send back and refuse with the answer grant; reading alone offers none', () => {
    expect(insurance([insuranceItem()])).toContain('data-sr-insurance-answer="R1"')
    expect(insurance([insuranceItem()], { screens: ['SpecialRequestsInsurance:03'] })).not.toContain('data-sr-insurance-answer')
  })

  it('is behind its grant', () => {
    const html = insurance([insuranceItem()], { screens: ['SpecialRequests:03', 'SpecialRequestsPurchasing:03'] })
    expect(html).toContain('No access to the insurance list')
    expect(order(html)).toEqual([])
  })
})

describe('the purchasing list', () => {
  it('🚩 each waiting line with what is on order, the next delivery, and purchasing’s day as expected — not promised', () => {
    const html = purchasing([purchasingItem()])
    expect(html).toContain('data-sr-line="L1"')
    expect(html).toContain('On open purchase orders')
    expect(html).toContain('>120<')
    expect(html).toContain('Of which past due')
    expect(html).toContain('2026-12-09')
    expect(html).toContain('Waiting for stock, expected on')
    expect(html).toContain('2026-12-20')
    expect(html).not.toMatch(/promised|guarantee/i)
    expect(html).toContain('DR01 · A003')
  })

  it('a described line can be given its item; a line with an item cannot', () => {
    const described = purchasing([purchasingItem({ line: line({ item: '', description: 'Freestyle Libre 3', state: 'WaitingForStock', stateReason: 'Described' }) })])
    expect(described).toContain('data-sr-mode="code"')
    expect(purchasing([purchasingItem()])).not.toContain('data-sr-mode="code"')
    expect(purchasing([purchasingItem()], { screens: ['SpecialRequestsPurchasing:03'] })).not.toContain('data-sr-purchasing-answer')
  })

  it('is behind its grant', () => {
    expect(purchasing([purchasingItem()], { screens: ['SpecialRequestsInsurance:03'] })).toContain('No access to the purchasing list')
  })
})

describe('all requests', () => {
  it('🚩 an overdue request is marked in words, and each row opens its request', () => {
    const html = all([
      request({ requestId: 'late', state: 'Supply', overdue: true, ageDays: 5, wait: null, lines: [line({ state: 'Supply' })] }),
      request({ requestId: 'fine', state: 'Supply', overdue: false, ageDays: 0, wait: null }),
    ])
    expect(html).toContain('Overdue — a line is past its limit; days waiting: 5')
    expect(html).toContain('data-sr-overdue=""')
    expect(html).toContain('href="/special-requests/requests/late"')
    expect(order(html)).toEqual(['late', 'fine'])
  })

  it('reads its filters from the address (the store profile’s link) and keeps only the arrived for “arrived”', () => {
    const html = all(
      [request({ requestId: 'a', state: 'Supply', arrived: true }), request({ requestId: 'b', state: 'Supply' })],
      '/special-requests/all?store=P101&state=arrived',
    )
    expect(order(html)).toEqual(['a'])
    expect(html).toContain('value="P101"')
    expect(html).toMatch(/<option value="arrived" selected="">/)
  })

  it('is behind the view-all grant', () => {
    expect(all([request()], '/special-requests/all', ['SpecialRequests:01'])).toContain('No access to all requests')
  })
})

describe('the store’s page opened from the store profile', () => {
  it('🚩 shows the linked state only, and offers to show all', () => {
    const html = draw({
      url: '/special-requests/store?store=P101&state=WaitingForStore',
      path: '/special-requests/store',
      page: StoreRequestsPage,
      screens: ['SpecialRequests:01'],
      seed: (c) => {
        c.setQueryData(SR_KEYS.access, { ...team, canRaise: true, stores: ['P101'] })
        c.setQueryData(SR_KEYS.list('P101', 'WaitingForStore'), [request({ requestId: 'w1', state: 'WaitingForStore', customerMasked: false })])
      },
    })
    expect(order(html)).toEqual(['w1'])
    expect(html).toContain('data-sr-linked="WaitingForStore"')
    expect(html).toContain('Show all the requests')
  })
})

describe('Arabic, right to left', () => {
  it('each list in Arabic with its codes isolated left to right', () => {
    const ins = insurance([insuranceItem()], { url: '/special-requests/insurance?lang=ar' })
    expect(ins).toContain('dir="rtl"')
    expect(ins).toContain('قائمة التأمين')
    expect(ins).toContain('متأخر — أيام الانتظار: 4، المهلة: 2')
    expect(ins).toContain('href="/special-requests/requests/R1?lang=ar"')
    const pur = purchasing([purchasingItem()], { url: '/special-requests/purchasing?lang=ar' })
    expect(pur).toContain('dir="rtl"')
    expect(pur).toContain('<bdi dir="ltr">2026-12-09</bdi>')
    const a = all([request()], '/special-requests/all?lang=ar')
    expect(a).toContain('dir="rtl"')
    expect(a).toContain('كل الطلبات')
  })
})

describe('a small screen', () => {
  const forbidden = [/ag-root|ag-theme/, /overflow-x-(auto|scroll)/, /\bw-\[\d/, /\bmin-w-\[\d/, /\bw-(64|72|80|96)\b/, /whitespace-nowrap/]
  it('🚩 no grid, no sideways scroll, no fixed width a narrow screen cannot hold', () => {
    const long = 'A very long item description '.repeat(6)
    const pages = [
      insurance([insuranceItem({ request: request({ note: 'x'.repeat(400), lines: [line({ description: long })] }) })]),
      purchasing([purchasingItem({ line: line({ item: '', description: long, state: 'WaitingForStock', stateReason: 'Described' }) })]),
      all([request({ lines: [line({ description: long })] })]),
    ]
    for (const html of pages) {
      for (const re of forbidden) expect([re.source, re.test(html)]).toEqual([re.source, false])
      expect(html).toContain('break-words')
    }
  })
})
