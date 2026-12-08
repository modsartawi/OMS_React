/**
 * oms 1064 (BackOffice spec 4974 / 4978) — the store target change requests' pages, rendered as static markup with the
 * permissions answer, the access answer and the server's answers seeded in the query cache (the shapes 4978 sends).
 * Proof: a reason that needs a file refuses the request without one, in words; the approve buttons absent for a store
 * outside the reader's reach; a request's steps with who and when; a refused request's note shown to the store; Arabic right
 * to left; switched off says so.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { StAccess, StReason, StRequest } from '@/core/models/store-targets'
import { ST_KEYS } from './api'
import StoreTargetRequestsPage from './StoreTargetRequestsPage'
import RequestPage from './RequestPage'
import ApprovalsPage from './ApprovalsPage'
import AnswersPage from './AnswersPage'
import ReasonsPage from './ReasonsPage'
import AskChangePage from './AskChangePage'
import { RefusalBanner } from './parts'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn(), getEnvelope: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: true, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const NONE = '0001-01-01T00:00:00'
const request = (over: Partial<StRequest> = {}): StRequest => ({
  requestId: 'Q1',
  store: 'P101',
  month: '2026-12',
  from: '2026-12-05T00:00:00',
  to: '2026-12-09T00:00:00',
  reasonCode: 'CLOSE_ROAD',
  reasonNameEn: 'Close Road',
  reasonNameAr: 'إغلاق طريق',
  reasonNeedsFile: true,
  reasonRetired: false,
  note: 'The municipality closed the street',
  state: 'Waiting',
  stateTime: '2026-12-06T10:00:00',
  stepLevels: ['OPS_SUPERVISOR', 'OPS_SENIOR'],
  stepNo: 2,
  stepLevel: 'OPS_SENIOR',
  waitingFor: [{ employeeNumber: '7001', nameEn: 'Khalid Saad', nameAr: 'خالد سعد' }],
  awaitsMe: false,
  files: 1,
  raisedBy: 'pharm1',
  raisedTime: '2026-12-05T08:00:00',
  submittedTime: '2026-12-05T08:05:00',
  closedTime: NONE,
  answerNote: '',
  answeredBy: '',
  answeredTime: NONE,
  correctionId: '',
  events: [
    { kind: 'Raised', fromState: '', toState: 'Draft', stepNo: 0, stepLevel: '', note: '', by: 'pharm1', time: '2026-12-05T08:00:00' },
    { kind: 'Submitted', fromState: 'Draft', toState: 'Waiting', stepNo: 1, stepLevel: 'OPS_SUPERVISOR', note: '', by: 'pharm1', time: '2026-12-05T08:05:00' },
    { kind: 'Approved', fromState: 'Waiting', toState: 'Waiting', stepNo: 1, stepLevel: 'OPS_SUPERVISOR', note: 'Seen on site', by: 'sup5001', time: '2026-12-06T10:00:00' },
  ],
  ...over,
})
const storeUser: StAccess = { canRaise: true, canApprove: false, canView: false, canViewAll: false, canAnswer: false, stores: ['P101'] }
const approver: StAccess = { canRaise: false, canApprove: true, canView: false, canViewAll: false, canAnswer: false, stores: ['P101', 'P102'] }
const owner: StAccess = { canRaise: false, canApprove: false, canView: false, canViewAll: false, canAnswer: true, stores: [] }
const reasons: StReason[] = [
  { code: 'BULK_SALES', nameEn: 'Bulk Sales', nameAr: '', needsFile: false, beforePublish: true, afterPublish: false, active: true, sortOrder: 1 },
  { code: 'CLOSE_ROAD', nameEn: 'Close Road', nameAr: 'إغلاق طريق', needsFile: true, beforePublish: true, afterPublish: true, active: true, sortOrder: 2 },
]

const draw = ({
  url,
  page,
  path,
  screens,
  access,
  seed = () => {},
}: {
  url: string
  page: ComponentType
  path: string
  screens: string[]
  access: StAccess | ApiError
  seed?: (c: QueryClient) => void
}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  if (access instanceof ApiError) client.getQueryCache().build(client, { queryKey: ST_KEYS.access }).setState({ status: 'error', error: access, fetchStatus: 'idle' })
  else client.setQueryData(ST_KEYS.access, access)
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

/** The markup without the first-strong isolates `fsi()` puts around interpolated values. */
const plain = (html: string) => html.replace(/[⁨⁩]/g, '')

const STORE = ['StoreTargetRequests:01', 'Attachments:03:STORE_TARGET_REQ']
const APPROVER = ['StoreTargetRequests:02', 'Attachments:03:STORE_TARGET_REQ']
const OWNER = ['StoreTargets:02', 'Attachments:03:STORE_TARGET_REQ']

const onePage = (r: StRequest, access: StAccess, screens: string[], lang = '') =>
  draw({
    url: `/store-targets/requests/${r.requestId}${lang}`,
    path: '/store-targets/requests/:requestId',
    page: RequestPage,
    screens,
    access,
    seed: (c) => c.setQueryData(ST_KEYS.one(r.requestId), r),
  })

const approvals = (rows: StRequest[], access: StAccess) =>
  draw({
    url: '/store-targets/approvals',
    path: '/store-targets/approvals',
    page: ApprovalsPage,
    screens: APPROVER,
    access,
    seed: (c) => c.setQueryData(ST_KEYS.list({ awaitingMe: true }), rows),
  })

describe('a reason that needs a file (proof 1)', () => {
  it('🚩 a draft without its file says so in words, and its send is held', () => {
    const html = onePage(request({ state: 'Draft', stepLevels: [], stepNo: 0, waitingFor: [], files: 0, events: [] }), storeUser, STORE)
    expect(html).toContain('data-st-submit=""')
    expect(html).toContain('data-st-block="file"')
    expect(html).toContain('This reason needs a file: attach one before you send.')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-st-submit-send=""/)
  })

  it('with a file stored, the send goes', () => {
    const html = onePage(request({ state: 'Draft', stepLevels: [], stepNo: 0, waitingFor: [], files: 1, events: [] }), storeUser, STORE)
    expect(html).not.toContain('data-st-block="file"')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*data-st-submit-send=""/)
  })

  it('🚩 the server’s refusal of the submit (STT-305) is shown in its own words', () => {
    const message = "The reason 'Close Road' needs a file: attach one, then submit."
    const error = new ApiError('business', message, 400, [{ errorCode: 'STT-305', errorMessage: message }] as never, { code: 'STT-305' })
    const html = plain(
      renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RefusalBanner, { error, titleKey: 'submit.refusedTitle' }))),
    )
    expect(html).toContain('The request was not sent')
    expect(html).toContain('needs a file: attach one, then submit.')
  })

  it('the ask form names which reasons need a file', () => {
    const html = draw({
      url: '/store-targets/requests/new',
      path: '/store-targets/requests/new',
      page: AskChangePage,
      screens: STORE,
      access: storeUser,
      seed: (c) => c.setQueryData(ST_KEYS.reasons(false), reasons),
    })
    expect(html).toContain('data-st-ask-form=""')
    expect(html).toContain('Close Road (needs a file)')
    expect(html).not.toContain('Bulk Sales (needs a file)')
    // Nothing picked yet: the send waits for the reason, and says so.
    expect(html).toContain('data-st-block="reason"')
  })

  it('🚩 without the file grant the ask offers no file and says a reason that needs one cannot be asked', () => {
    const html = draw({
      url: '/store-targets/requests/new',
      path: '/store-targets/requests/new',
      page: AskChangePage,
      screens: ['StoreTargetRequests:01'],
      access: storeUser,
      seed: (c) => c.setQueryData(ST_KEYS.reasons(false), reasons),
    })
    expect(html).toContain('data-st-ask-no-files=""')
    expect(html).not.toContain('data-st-ask-pick')
  })
})

describe('the approve buttons and the reader’s reach (proof 2)', () => {
  it('🚩 present for a step owed to the reader on a store in their reach', () => {
    const html = approvals([request({ awaitsMe: true })], approver)
    expect(html).toContain('data-st-approve=""')
    expect(html).toContain('data-st-refuse=""')
  })

  it('🚩 absent for a store outside the reader’s reach, even should the row say it awaits them', () => {
    const html = approvals([request({ awaitsMe: true, store: 'P999' })], approver)
    expect(html).toContain('data-st-request="Q1"')
    expect(html).not.toContain('data-st-approve')
    expect(html).not.toContain('data-st-refuse')
    expect(html).toContain('data-st-not-yours=""')
  })

  it('🚩 absent on the request’s page for a reader whose step it is not, and for the store itself', () => {
    expect(onePage(request({ awaitsMe: false }), approver, APPROVER)).not.toContain('data-st-approve')
    expect(onePage(request({ awaitsMe: true, store: 'P999' }), approver, APPROVER)).not.toContain('data-st-approve')
    expect(onePage(request({ awaitsMe: true }), storeUser, STORE)).not.toContain('data-st-approve')
    expect(onePage(request({ awaitsMe: true }), approver, APPROVER)).toContain('data-st-approve')
  })

  it('the target owner answers an approved request: decline with a reason; the correction is web 1063’s page, said so until it exists', () => {
    const withOwner = request({ state: 'WithOwner', stepNo: 0, waitingFor: [] })
    const html = draw({
      url: '/store-targets/answers',
      path: '/store-targets/answers',
      page: AnswersPage,
      screens: OWNER,
      access: owner,
      seed: (c) => c.setQueryData(ST_KEYS.list({ state: 'WithOwner' }), [withOwner]),
    })
    expect(html).toContain('data-st-answer="Q1"')
    expect(html).toContain('data-st-decline=""')
    // The hook web 1063 connected: the correction of the store's month, answering this request.
    expect(html).toContain('href="/store-targets/correct?store=P101&amp;month=2026-12&amp;request=Q1"')
    expect(html).not.toContain('data-st-approve')
  })
})

describe('a request’s steps with who and when (proof 3)', () => {
  it('🚩 each step in order: sent by the store, the supervisor approved by whom and when, the area manager waiting with who has it', () => {
    const html = onePage(request(), storeUser, STORE)
    expect(html).toContain('data-st-steps=""')
    const order = ['data-st-step="sent"', 'data-st-step="OPS_SUPERVISOR"', 'data-st-step="OPS_SENIOR"', 'data-st-step="owner"'].map((s) => html.indexOf(s))
    expect(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1]))).toBe(true)
    expect(html).toMatch(/data-st-step="OPS_SUPERVISOR" data-st-step-status="done"/)
    expect(html).toContain('by sup5001')
    expect(html).toContain('2026-12-06 10:00')
    expect(html).toContain('Seen on site')
    expect(html).toMatch(/data-st-step="OPS_SENIOR" data-st-step-status="waiting"/)
    expect(html).toContain('Khalid Saad')
    // Where it stands, on top.
    expect(html).toContain('Waiting for the Area manager.')
  })

  it('a step nobody holds today says so', () => {
    expect(onePage(request({ waitingFor: [] }), storeUser, STORE)).toContain('Nobody holds this step today.')
  })
})

describe('a refused request shows the refusal’s note to the store (proof 4)', () => {
  it('🚩 the note, the level, who and when; the later step never reached', () => {
    const refused = request({
      state: 'Refused',
      stepNo: 0,
      waitingFor: [],
      events: [
        ...request().events,
        { kind: 'Refused', fromState: 'Waiting', toState: 'Refused', stepNo: 2, stepLevel: 'OPS_SENIOR', note: 'The road reopened on the 6th', by: 'mgr7001', time: '2026-12-07T09:00:00' },
      ],
    })
    const html = onePage(refused, storeUser, STORE)
    expect(html).toContain('data-st-closing="refused"')
    expect(html).toContain('Refused at the Area manager step')
    expect(html).toContain('The road reopened on the 6th')
    expect(html).toContain('by mgr7001')
    expect(html).toMatch(/data-st-step="owner" data-st-step-status="skipped"/)
  })

  it('a declined request shows the target owner’s reason', () => {
    const html = onePage(
      request({ state: 'Declined', stepNo: 0, waitingFor: [], answerNote: 'Already in the published target', answeredBy: 'owner1', answeredTime: '2026-12-08T11:00:00' }),
      storeUser,
      STORE,
    )
    expect(html).toContain('data-st-closing="declined"')
    expect(html).toContain('Already in the published target')
  })
})

describe('Arabic, right to left (proof 5)', () => {
  it('🚩 ?lang=ar: the page root is rtl, its words Arabic, the reason in its Arabic name, machine values isolated', () => {
    const html = onePage(request(), storeUser, STORE, '?lang=ar')
    expect(html).toMatch(/<div dir="rtl" lang="ar"[^>]*data-st-page=""/)
    expect(html).toContain('الخطوات')
    expect(html).toContain('إغلاق طريق')
    expect(html).toContain('خالد سعد')
    expect(html).toContain('<bdi dir="ltr">P101</bdi>')
    expect(html).not.toContain('Waiting for the')
  })

  it('English is left to right', () => {
    expect(onePage(request(), storeUser, STORE)).toMatch(/<div dir="ltr" lang="en"[^>]*data-st-page=""/)
  })
})

describe('the lists and the reasons', () => {
  it('a store user’s list: their request with where it stands, and Ask for a change', () => {
    const html = draw({
      url: '/store-targets/requests',
      path: '/store-targets/requests',
      page: StoreTargetRequestsPage,
      screens: STORE,
      access: storeUser,
      seed: (c) => c.setQueryData(ST_KEYS.list({ store: '' }), [request({ events: [] })]),
    })
    expect(html).toContain('data-st-ask=""')
    expect(html).toContain('data-st-request="Q1"')
    expect(html).toContain('data-st-stands="waiting"')
  })

  it('switched off on the server (Access 404) says so', () => {
    const html = draw({
      url: '/store-targets/requests',
      path: '/store-targets/requests',
      page: StoreTargetRequestsPage,
      screens: STORE,
      access: new ApiError('unknown', 'Not Found', 404),
    })
    expect(html).toContain('data-st-off=""')
  })

  it('the owner’s reasons: each says whether it needs a file, and a missing Arabic name is shown missing', () => {
    const html = draw({
      url: '/store-targets/reasons',
      path: '/store-targets/reasons',
      page: ReasonsPage,
      screens: OWNER,
      access: owner,
      seed: (c) => c.setQueryData(ST_KEYS.reasons(true), reasons),
    })
    expect(html).toMatch(/data-st-reason="CLOSE_ROAD" data-st-reason-file="yes"/)
    expect(html).toMatch(/data-st-reason="BULK_SALES" data-st-reason-file="no"/)
    expect(html).toContain('Needs a file')
    expect(html).toContain('data-st-reason-no-arabic=""')
  })

  it('a reader without the grant meets the gate, not the page', () => {
    const html = draw({ url: '/store-targets/reasons', path: '/store-targets/reasons', page: ReasonsPage, screens: STORE, access: storeUser })
    expect(html).not.toContain('data-st-reasons=""')
    expect(html).toContain('No access to store target requests')
  })
})
