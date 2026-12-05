/**
 * oms 1048 (BackOffice spec 4780) — the lists' pure rules: the filter a list reads from its address (and the link that
 * carries it), what the server is asked and what the page keeps, the store profile's links (the counts equal the list they
 * open), a refusal that cannot be sent without its reason, purchasing's expected day, and a wait in words.
 */
import { describe, expect, it } from 'vitest'
import type { SrRequest } from '@/core/models/special-requests'
import {
  expectBlock,
  insuranceRefuseBlock,
  purchasingRefuseBlock,
  sendBackBlock,
  srBackHref,
  requestWaitWords,
  serverQueryOf,
  shownRows,
  srListFilterOf,
  srProfileLinks,
  waitWords,
} from './lists'
import { srListHref } from './routes'
import { labelOf } from './lang'

const req = (over: Partial<SrRequest>): SrRequest =>
  ({ requestId: 'R', store: 'P101', state: 'Supply', arrived: false, lines: [], ...over }) as SrRequest

const REASONS = [
  { code: 'NOT_COVERED', label: 'Not covered by the policy', labelArabic: 'غير مشمول', needsNote: false },
  { code: 'OTHER', label: 'Other', labelArabic: 'سبب آخر', needsNote: true },
]

describe('a list’s filter lives in its address', () => {
  it('reads store, state, item, age and overdue; anything else reads as no filter', () => {
    expect(srListFilterOf(new URLSearchParams('store=p101&state=WaitingForStore&item=100234&minAge=3&overdue=yes'))).toEqual({
      store: 'P101',
      state: 'WaitingForStore',
      item: '100234',
      minAgeDays: 3,
      overdue: 'yes',
    })
    expect(srListFilterOf(new URLSearchParams('state=Teleported&minAge=-2&overdue=maybe'))).toEqual({ store: '', state: '', item: '', minAgeDays: 0, overdue: '' })
  })

  it('the link carries the same filter back, with the page language', () => {
    const href = srListHref('all', { store: 'P101', state: 'arrived' }, 'ar')
    expect(href).toBe('/special-requests/all?store=P101&state=arrived&lang=ar')
    expect(srListFilterOf(new URLSearchParams(href.split('?')[1]))).toMatchObject({ store: 'P101', state: 'arrived' })
    expect(srListHref('store', {}, 'en')).toBe('/special-requests/store')
  })

  it('“arrived” asks the server for requests in Supply and keeps the arrived ones; the others are the server’s filters', () => {
    expect(serverQueryOf({ store: 'P101', state: 'arrived', item: '', minAgeDays: 0, overdue: '' })).toEqual({
      store: 'P101',
      state: 'Supply',
      item: '',
      minAgeDays: undefined,
      overdue: undefined,
    })
    expect(serverQueryOf({ store: '', state: 'Insurance', item: '100234', minAgeDays: 2, overdue: 'no' })).toEqual({
      store: '',
      state: 'Insurance',
      item: '100234',
      minAgeDays: 2,
      overdue: false,
    })
    const rows = [req({ requestId: 'a', arrived: true }), req({ requestId: 'b' })]
    expect(shownRows(rows, { state: 'arrived' }).map((r) => r.requestId)).toEqual(['a'])
    expect(shownRows(rows, { state: 'Supply' }).map((r) => r.requestId)).toEqual(['a', 'b'])
  })
})

describe('🚩 the store profile’s counts equal the list they link to', () => {
  // The server's rule (BackOffice 4787 `SpecialRequestWaits.StoreAsync`): an open request in WaitingForStore; an arrived one.
  const stores = [
    req({ requestId: 'w1', state: 'WaitingForStore' }),
    req({ requestId: 'w2', state: 'WaitingForStore' }),
    req({ requestId: 'a1', state: 'Supply', arrived: true }),
    req({ requestId: 's1', state: 'Supply' }),
    req({ requestId: 'i1', state: 'Insurance' }),
  ]
  const profileRow = { store: 'P101', waitingForStore: 2, arrivedNotCollected: 1 }

  const listed = (href: string) => {
    const filter = srListFilterOf(new URLSearchParams(href.split('?')[1]))
    const q = serverQueryOf(filter)
    // The server's own state filter, then the page's.
    const fromServer = stores.filter((r) => r.store === q.store && (q.state === '' || r.state === q.state))
    return shownRows(fromServer, filter)
  }

  it('a view-all reader: the all-requests page, filtered to the store and the count’s state', () => {
    const links = srProfileLinks('P101', { viewAll: true, raise: false }, 'en')
    expect(links.waiting).toBe('/special-requests/all?store=P101&state=WaitingForStore')
    expect(listed(links.waiting!)).toHaveLength(profileRow.waitingForStore)
    expect(listed(links.arrived!)).toHaveLength(profileRow.arrivedNotCollected)
  })

  it('a store’s own reader: the store’s page with the same filter; a reader of neither: no link', () => {
    const links = srProfileLinks('P101', { viewAll: false, raise: true }, 'ar')
    expect(links.arrived).toBe('/special-requests/store?store=P101&state=arrived&lang=ar')
    expect(listed(links.arrived!)).toHaveLength(profileRow.arrivedNotCollected)
    expect(srProfileLinks('P101', { viewAll: false, raise: false }, 'en')).toEqual({ waiting: null, arrived: null })
  })
})

describe('🚩 a refusal cannot be sent without a reason', () => {
  it('insurance: a reason of the list; OTHER needs words; a sent-back request needs words', () => {
    expect(insuranceRefuseBlock('', '', REASONS)).toBe('reason')
    expect(insuranceRefuseBlock('MADE_UP', 'x', REASONS)).toBe('reason')
    expect(insuranceRefuseBlock('OTHER', '  ', REASONS)).toBe('note')
    expect(insuranceRefuseBlock('OTHER', 'x'.repeat(401), REASONS)).toBe('tooLong')
    expect(insuranceRefuseBlock('NOT_COVERED', '', REASONS)).toBeNull()
    expect(insuranceRefuseBlock('OTHER', 'Out of network', REASONS)).toBeNull()
    expect(sendBackBlock('')).toBe('note')
    expect(sendBackBlock('The card is unreadable')).toBeNull()
  })

  it('purchasing: the same rule over its own list', () => {
    expect(purchasingRefuseBlock('', 'no', REASONS)).toBe('reason')
    expect(purchasingRefuseBlock('OTHER', '', REASONS)).toBe('note')
    expect(purchasingRefuseBlock('NOT_COVERED', '', REASONS)).toBeNull()
  })
})

describe('purchasing’s expected day', () => {
  const today = new Date(2026, 11, 5, 14, 0)
  it('today to a year ahead', () => {
    expect(expectBlock('', today)).toBe('date')
    expect(expectBlock('2026-12-04', today)).toBe('date')
    expect(expectBlock('2026-12-05', today)).toBeNull()
    expect(expectBlock('2027-12-06', today)).toBeNull()
    expect(expectBlock('2027-12-07', today)).toBe('date')
  })
})

describe('🚩 a wait in words, not only by colour', () => {
  it('overdue says so with its days and limit; within its limit says how long it has; no limit says only the age', () => {
    expect(waitWords({ ageDays: 4, limitDays: 2, overdue: true })).toEqual({ key: 'overdue', days: 4, limit: 2, sev: 'bad' })
    expect(waitWords({ ageDays: 1, limitDays: 2, overdue: false })).toEqual({ key: 'within', days: 1, limit: 2, sev: 'mute' })
    expect(waitWords({ ageDays: 9, limitDays: null, overdue: false })).toEqual({ key: 'noLimit', days: 9, limit: 0, sev: 'mute' })
    // Purchasing's line past its expected day: overdue without a limit of days.
    expect(waitWords({ ageDays: 9, limitDays: null, overdue: true })).toEqual({ key: 'overdueExpected', days: 9, limit: 0, sev: 'bad' })
  })
})

describe('back from one request', () => {
  const none = { canRaise: false, canViewAll: false, canListInsurance: false, canListPurchasing: false }
  it('to the list the reader may open: the store’s, then the insurance team’s, then purchasing’s', () => {
    expect(srBackHref({ ...none, canRaise: true, canListInsurance: true }, 'en')).toBe('/special-requests/store')
    expect(srBackHref({ ...none, canListInsurance: true }, 'ar')).toBe('/special-requests/insurance?lang=ar')
    expect(srBackHref({ ...none, canListPurchasing: true }, 'en')).toBe('/special-requests/purchasing')
    expect(srBackHref(undefined, 'en')).toBe('/special-requests/store')
  })
})

describe('a request’s wait in a list', () => {
  it('its own wait when it waits itself; in supply, overdue when a line is; closed, none', () => {
    const wait = { step: 'Insurance', since: '', ageHours: 80, ageDays: 3, limitDays: 2, dueBy: '', overdue: true }
    expect(requestWaitWords({ state: 'Insurance', wait, ageDays: 3, overdue: true })).toMatchObject({ key: 'overdue', days: 3, limit: 2 })
    expect(requestWaitWords({ state: 'Supply', wait: null, ageDays: 5, overdue: true })).toMatchObject({ key: 'overdueLine', days: 5, sev: 'bad' })
    expect(requestWaitWords({ state: 'Supply', wait: null, ageDays: 1, overdue: false })).toMatchObject({ key: 'noLimit', days: 1 })
    expect(requestWaitWords({ state: 'Closed', wait: null, ageDays: 0, overdue: false })).toBeNull()
  })
})

describe('a server reason in the page language (review S3)', () => {
  it('Arabic when the page is Arabic and the server sent it; else the English', () => {
    const reason = { code: 'OTHER', label: 'Other', labelArabic: 'سبب آخر', needsNote: true }
    expect(labelOf(reason, 'ar')).toBe('سبب آخر')
    expect(labelOf(reason, 'en')).toBe('Other')
    expect(labelOf({ ...reason, labelArabic: '' }, 'ar')).toBe('Other')
  })
})
