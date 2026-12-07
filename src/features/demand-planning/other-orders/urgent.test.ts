/**
 * oms 1038 (BackOffice 4716 / 4743) — the urgent-request pages' rules: a store's form closes at the weekly limit and says
 * when it opens again; a request needs an item, a whole quantity and a reason; a refusal needs a reason; an approval is at
 * most what was asked; the planner never approves what they raised; a day's list splits into to-answer and answered, and a
 * request answered elsewhere while the page is open reads as answered.
 */
import { describe, expect, it } from 'vitest'
import type { UrgentPlannerRow, UrgentRequest, UrgentStoreWeek } from '@/core/models/demand-planning-urgent'
import { ApiError } from '@/core/api'
import {
  answerBlock,
  answerOf,
  answeredElsewhere,
  canApprove,
  lastOrderStep,
  localDay,
  NOTE_MAX,
  raiseBlock,
  refuseBlock,
  splitDay,
  weekOf,
  withAnswer,
} from './urgent'

const NONE = '0001-01-01T00:00:00'

const week = (over: Partial<UrgentStoreWeek> = {}): UrgentStoreWeek => ({
  store: '1204',
  storeName: 'Riyadh 4',
  limit: 3,
  used: 1,
  left: 2,
  weekFrom: '2026-11-29T00:00:00',
  weekTo: '2026-12-05T00:00:00',
  reopensOn: '2026-12-06T00:00:00',
  ...over,
})

const request = (over: Partial<UrgentRequest> = {}): UrgentRequest => ({
  urgentRequestId: 'R1',
  store: '1204',
  storeName: 'Riyadh 4',
  item: '100234',
  description: 'Paracetamol',
  qty: 24,
  reasonCode: 'OUT_OF_STOCK',
  reasonNameEn: 'Out of stock',
  reasonNameAr: 'نفد المخزون',
  note: '',
  state: 'Open',
  warehouse: 'C100',
  storageLocation: 'A003',
  raisedBy: 'store1204',
  raisedTime: '2026-12-04T08:12:00',
  answeredBy: '',
  answeredTime: NONE,
  approvedQty: 0,
  refusalReason: '',
  extraOrderId: '',
  expectedOn: NONE,
  drawn: false,
  drawnTime: NONE,
  sentQty: 0,
  outcome: '',
  outcomeReason: '',
  ...over,
})

const row = (over: Partial<UrgentRequest> = {}): UrgentPlannerRow => ({
  request: request(over),
  storeStock: 0,
  onTheWay: 0,
  warehouseStock: 840,
  lastOrder: null,
})

describe('the store’s week', () => {
  it('is open while requests are left, and names how many of how many', () => {
    expect(weekOf(week())).toEqual({ open: true, left: 2, used: 1, limit: 3, reopensOn: '2026-12-06' })
  })

  it('🚩 at the weekly limit it is closed and says the day it opens again', () => {
    expect(weekOf(week({ used: 3, left: 0 }))).toEqual({ open: false, left: 0, used: 3, limit: 3, reopensOn: '2026-12-06' })
    // A store over its limit (the limit lowered mid-week) is closed too.
    expect(weekOf(week({ limit: 2, used: 3, left: -1 })).open).toBe(false)
  })
})

describe('a request before it is sent', () => {
  const ok = { item: '100234', qty: '24', reasonCode: 'OUT_OF_STOCK', note: '' }

  it('can be sent with an item, a whole quantity and a reason', () => {
    expect(raiseBlock(ok, week())).toBeNull()
  })

  it('cannot be sent at the weekly limit, whatever is typed', () => {
    expect(raiseBlock(ok, week({ used: 3, left: 0 }))).toBe('limit')
  })

  it('cannot be sent without a store', () => {
    expect(raiseBlock(ok, null)).toBe('store')
  })

  it('names what is missing: item, quantity, reason, an overlong note', () => {
    expect(raiseBlock({ ...ok, item: '  ' }, week())).toBe('item')
    for (const qty of ['', '0', '-2', '1.5', 'x']) expect([qty, raiseBlock({ ...ok, qty }, week())]).toEqual([qty, 'qty'])
    expect(raiseBlock({ ...ok, reasonCode: '' }, week())).toBe('reason')
    expect(raiseBlock({ ...ok, note: 'x'.repeat(NOTE_MAX + 1) }, week())).toBe('noteTooLong')
  })
})

describe('the planner’s answer', () => {
  it('🚩 a refusal cannot be sent without a reason', () => {
    expect(refuseBlock('')).toBe('reason')
    expect(refuseBlock('   ')).toBe('reason')
    expect(refuseBlock('x'.repeat(NOTE_MAX + 1))).toBe('tooLong')
    expect(refuseBlock('No stock in the warehouse')).toBeNull()
  })

  it('an approval is all (empty) or a whole quantity up to what was asked', () => {
    const r = request({ qty: 24 })
    expect(answerBlock('', '', r)).toBeNull()
    expect(answerBlock('12', '', r)).toBeNull()
    expect(answerBlock('24', '', r)).toBeNull()
    expect(answerBlock('25', '', r)).toBe('more')
    expect(answerBlock('0', '', r)).toBe('qty')
    expect(answerBlock('2.5', '', r)).toBe('qty')
  })

  it('a request with no warehouse found needs the planner to name one', () => {
    expect(answerBlock('', '', request({ warehouse: '' }))).toBe('warehouse')
    expect(answerBlock('', 'c100', request({ warehouse: '' }))).toBeNull()
  })

  it('the planner never approves what they raised (case-blind), and needs the answer grant', () => {
    expect(canApprove(request({ raisedBy: 'Store1204' }), 'store1204', true)).toBe(false)
    expect(canApprove(request(), 'planner', true)).toBe(true)
    expect(canApprove(request(), 'planner', false)).toBe(false)
    expect(canApprove(request({ state: 'Approved' }), 'planner', true)).toBe(false)
  })
})

describe('the answer as the store and the planner read it', () => {
  it('open, approved in full, approved reduced, or refused with its reason; the expected day once approved', () => {
    expect(answerOf(request())).toEqual({ kind: 'open', qty: 0, expectedOn: '', reason: '' })
    expect(answerOf(request({ state: 'Approved', approvedQty: 24, expectedOn: '2026-12-07T00:00:00' }))).toEqual({
      kind: 'approved',
      qty: 24,
      expectedOn: '2026-12-07',
      reason: '',
    })
    expect(answerOf(request({ state: 'Approved', approvedQty: 12, expectedOn: '2026-12-07T00:00:00' })).kind).toBe('reduced')
    expect(answerOf(request({ state: 'Refused', refusalReason: 'No stock' }))).toEqual({ kind: 'refused', qty: 0, expectedOn: '', reason: 'No stock' })
  })
})

describe('the day’s list', () => {
  it('splits into the open ones to answer and the answered ones, each keeping the server’s order', () => {
    const rows = [row({ urgentRequestId: 'A' }), row({ urgentRequestId: 'B', state: 'Approved' }), row({ urgentRequestId: 'C' }), row({ urgentRequestId: 'D', state: 'Refused' })]
    const { toAnswer, answered } = splitDay(rows)
    expect(toAnswer.map((r) => r.request.urgentRequestId)).toEqual(['A', 'C'])
    expect(answered.map((r) => r.request.urgentRequestId)).toEqual(['B', 'D'])
  })

  it('an answer replaces its row’s request and keeps the rest of the row', () => {
    const rows = [row({ urgentRequestId: 'A' }), row({ urgentRequestId: 'B' })]
    const next = withAnswer(rows, request({ urgentRequestId: 'B', state: 'Refused', refusalReason: 'No' }))
    expect(next[1].request.state).toBe('Refused')
    expect(next[1].warehouseStock).toBe(840)
    expect(next[0]).toBe(rows[0])
  })

  it('🚩 a request answered by another planner while the page is open is known by its refusal', () => {
    const answered = new ApiError('business', 'Answered already', 400, [{ errorCode: 'DP-UR-ANSWERED', errorMessage: 'x', internalErrorCode: '' }])
    const byData = new ApiError('business', 'Answered already', 400, [], { code: 'DP-UR-ANSWERED' })
    const other = new ApiError('business', 'Too many', 400, [{ errorCode: 'DP-UR-QTY', errorMessage: 'x', internalErrorCode: '' }])
    expect(answeredElsewhere(answered)).toBe(true)
    expect(answeredElsewhere(byData)).toBe(true)
    expect(answeredElsewhere(other)).toBe(false)
    expect(answeredElsewhere(new Error('x'))).toBe(false)
  })
})

describe('how far the store’s last order got', () => {
  const last = {
    day: '2026-12-01T00:00:00',
    qty: 12,
    orderType: 'Regular',
    outcome: 'Sent',
    reason: '',
    sapQty: 12,
    deliveryState: '',
    issuedQty: 0,
    issuedOn: NONE,
    receivedQty: 0,
    receivedOn: NONE,
    expectedStatus: '',
    expectedOn: NONE,
  }

  it('🚩 a push line a guard skipped reads as skipped, with the guard’s reason — never as sent', () => {
    expect(lastOrderStep({ ...last, orderType: 'Push', outcome: 'Skipped', sapQty: 0, reason: 'PushCoverAboveCeiling' })).toEqual({
      kind: 'skipped',
      qty: 12,
      on: '2026-12-01',
      reason: 'PushCoverAboveCeiling',
    })
  })

  it('an outcome the page does not know reads as unknown, never as sent', () => {
    expect(lastOrderStep({ ...last, outcome: 'SomethingNew', sapQty: 0 })).toEqual({ kind: 'unknown', qty: 12, on: '2026-12-01', reason: '' })
    expect(lastOrderStep({ ...last, outcome: 'SentReduced', deliveryState: 'Awaiting' }).kind).toBe('sent')
    expect(lastOrderStep({ ...last, outcome: 'SentDifferentQuantity' }).kind).toBe('sent')
  })

  it('never ordered', () => {
    expect(lastOrderStep(null)).toEqual({ kind: 'never', qty: 0, on: '', reason: '' })
  })

  it('not sent (with why), waiting for the night, sent, issued, issued short, received, never delivered', () => {
    expect(lastOrderStep({ ...last, outcome: 'NotSent', sapQty: 0, reason: 'NoStockAtSupplyingWarehouse' })).toEqual({
      kind: 'notSent',
      qty: 12,
      on: '2026-12-01',
      reason: 'NoStockAtSupplyingWarehouse',
    })
    expect(lastOrderStep({ ...last, outcome: 'Pending' }).kind).toBe('pending')
    expect(lastOrderStep({ ...last, deliveryState: 'Awaiting' })).toEqual({ kind: 'sent', qty: 12, on: '2026-12-01', reason: '' })
    expect(lastOrderStep(last).kind).toBe('sent')
    expect(lastOrderStep({ ...last, deliveryState: 'Issued', issuedQty: 12, issuedOn: '2026-12-02T00:00:00' })).toEqual({
      kind: 'issued',
      qty: 12,
      on: '2026-12-02',
      reason: '',
    })
    expect(lastOrderStep({ ...last, deliveryState: 'IssuedShort', issuedQty: 5, issuedOn: '2026-12-02T00:00:00' })).toEqual({
      kind: 'issuedShort',
      qty: 5,
      on: '2026-12-02',
      reason: '',
    })
    expect(lastOrderStep({ ...last, deliveryState: 'Received', receivedQty: 12, receivedOn: '2026-12-03T00:00:00' })).toEqual({
      kind: 'received',
      qty: 12,
      on: '2026-12-03',
      reason: '',
    })
    expect(lastOrderStep({ ...last, deliveryState: 'NotDelivered' })).toEqual({ kind: 'notDelivered', qty: 12, on: '2026-12-01', reason: '' })
  })
})

describe('the planner’s day', () => {
  it('is today on the local wall clock, never the UTC day (00:30 local is still today)', () => {
    expect(localDay(new Date(2026, 11, 4, 0, 30))).toBe('2026-12-04')
    expect(localDay(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09')
  })
})

describe('a customer’s special request (oms 1048, BackOffice 4783 decision O5)', () => {
  it('🚩 marked from the server’s source fields, opening the customer’s request; the store’s own is not', async () => {
    const { customerRequestOf } = await import('./urgent')
    expect(customerRequestOf({ sourceKind: 'SpecialRequest', sourceRef: 'L1/2', sourceNumber: 'R1' }, 'en')).toEqual({ requestId: 'R1', href: '/special-requests/requests/R1' })
    expect(customerRequestOf({ sourceKind: 'SpecialRequest', sourceRef: 'L1', sourceNumber: '' }, 'ar')).toEqual({ requestId: '', href: null })
    expect(customerRequestOf({ sourceKind: '', sourceRef: '', sourceNumber: '' }, 'en')).toBeNull()
    expect(customerRequestOf({}, 'en')).toBeNull()
  })
})
