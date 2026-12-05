/**
 * oms 1047 (BackOffice spec 4780) — the special requests' pure rules both web tickets read: the store list's order (an
 * arrived request first: the pharmacist calls the customer), each line's state in words, the age, who may act on a request,
 * and the mobile as a reader may see it.
 */
import { describe, expect, it } from 'vitest'
import type { SrLine, SrRequest } from '@/core/models/special-requests'
import { canActOn, dayOf, daysSince, lineWords, offeredActions, shownMobile, storeListOrder } from './requests'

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
  expectedOn: '0001-01-01T00:00:00',
  refusalReason: '',
  issuedOn: '0001-01-01T00:00:00',
  arrivedOn: '0001-01-01T00:00:00',
  collectedTrxNumber: '',
  collectedValue: 0,
  collectedOn: '0001-01-01T00:00:00',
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
  raisedBy: 'u1',
  raisedTime: '2026-12-01T09:00:00',
  closedTime: '0001-01-01T00:00:00',
  oldNumber: '',
  lines: [line()],
  arrived: false,
  events: [],
  ...over,
})

describe('the store list order', () => {
  it('🚩 an arrived request (call the customer) is first, then one sent back to the store, then the open, then the closed — each in the server’s order', () => {
    const rows = [
      request({ requestId: 'closed', state: 'Closed' }),
      request({ requestId: 'open-new' }),
      request({ requestId: 'back', state: 'WaitingForStore' }),
      request({ requestId: 'open-old' }),
      request({ requestId: 'arrived', arrived: true }),
    ]
    expect(storeListOrder(rows).map((r) => r.requestId)).toEqual(['arrived', 'back', 'open-new', 'open-old', 'closed'])
  })
})

describe('a line in words', () => {
  it('waits for insurance while its request does', () => {
    expect(lineWords(line(), request({ state: 'Insurance', kind: 'Insurance' })).key).toBe('waitingInsurance')
    expect(lineWords(line(), request({ state: 'WaitingForStore', kind: 'Insurance' })).key).toBe('waitingStore')
    expect(lineWords(line(), request()).key).toBe('checking')
  })

  it('on the way with its day: issued, or approved and expected; reduced says how many', () => {
    const issued = lineWords(line({ state: 'OnTheWay', approvedQty: 3, issuedOn: '2026-12-03T00:00:00', expectedOn: '2026-12-04T00:00:00' }), request())
    expect(issued).toMatchObject({ key: 'issued', date: '2026-12-03' })
    const approved = lineWords(line({ state: 'OnTheWay', approvedQty: 2, expectedOn: '2026-12-04T00:00:00' }), request())
    expect(approved).toMatchObject({ key: 'onTheWay', date: '2026-12-04', approved: 2, qty: 3, reduced: true })
  })

  it('waiting for stock, with purchasing’s expected date when there is one', () => {
    expect(lineWords(line({ state: 'WaitingForStock', stateReason: 'NoWarehouseStock' }), request())).toMatchObject({ key: 'waitingStock', date: '', reason: 'NoWarehouseStock' })
    expect(lineWords(line({ state: 'WaitingForStock', expectedOn: '2026-12-20T00:00:00' }), request())).toMatchObject({ key: 'expected', date: '2026-12-20' })
  })

  it('arrived and collected with their days and the receipt', () => {
    expect(lineWords(line({ state: 'Arrived', arrivedOn: '2026-12-04T00:00:00' }), request())).toMatchObject({ key: 'arrived', date: '2026-12-04', sev: 'warn' })
    expect(lineWords(line({ state: 'Collected', collectedOn: '2026-12-05T11:00:00', collectedTrxNumber: '000123' }), request())).toMatchObject({
      key: 'collected',
      date: '2026-12-05',
      receipt: '000123',
      sev: 'ok',
    })
  })

  it('🚩 a refused line carries its reason; without words, the reason code', () => {
    expect(lineWords(line({ state: 'Refused', stateReason: 'UrgentRefused', refusalReason: 'No stock at the warehouse' }), request())).toMatchObject({
      key: 'refused',
      text: 'No stock at the warehouse',
      sev: 'bad',
    })
    expect(lineWords(line({ state: 'Refused', stateReason: 'PurchasingRefused' }), request())).toMatchObject({ key: 'refused', text: '', reason: 'PurchasingRefused' })
  })

  it('an unknown state reads as unknown, never as a known one', () => {
    expect(lineWords(line({ state: 'Teleported' }), request()).key).toBe('unknown')
  })
})

describe('days and ages', () => {
  it('the day of a stamp, none for the server’s no-date', () => {
    expect(dayOf('2026-12-05T10:30:00')).toBe('2026-12-05')
    expect(dayOf('0001-01-01T00:00:00')).toBe('')
    expect(dayOf('')).toBe('')
  })

  it('whole days since a stamp, on the local calendar', () => {
    expect(daysSince('2026-12-01T23:30:00', new Date(2026, 11, 5, 0, 30))).toBe(4)
    expect(daysSince('2026-12-05T08:00:00', new Date(2026, 11, 5, 9, 0))).toBe(0)
    expect(daysSince('0001-01-01T00:00:00', new Date(2026, 11, 5))).toBe(0)
  })
})

describe('who may act on a request, and what they may do', () => {
  const access = { stores: ['P101'] }

  it('only a reader who raises for the request’s store acts on it', () => {
    expect(canActOn(request(), access)).toBe(true)
    expect(canActOn(request({ store: 'P202' }), access)).toBe(false)
    expect(canActOn(request({ customerMasked: true }), access)).toBe(false)
  })

  it('answer the insurance team when sent back; hand over once a line is on the way or arrived; cancel before any line is on the way', () => {
    expect(offeredActions(request({ kind: 'Insurance', state: 'WaitingForStore' }), access)).toEqual({ answer: true, handOver: false, cancel: true })
    expect(offeredActions(request({ lines: [line({ state: 'Arrived' })], arrived: true }), access)).toEqual({ answer: false, handOver: true, cancel: false })
    expect(offeredActions(request({ lines: [line({ state: 'WaitingForStock' })] }), access)).toEqual({ answer: false, handOver: false, cancel: true })
    expect(offeredActions(request({ state: 'Closed', lines: [line({ state: 'Collected' })] }), access)).toEqual({ answer: false, handOver: false, cancel: false })
    expect(offeredActions(request({ store: 'P202', state: 'WaitingForStore' }), access)).toEqual({ answer: false, handOver: false, cancel: false })
  })
})

describe('the mobile as the reader sees it', () => {
  it('whole for the store’s own reader', () => {
    expect(shownMobile(request(), { stores: ['P101'] })).toEqual({ text: '0551234567', masked: false })
  })

  it('🚩 masked for a reader who does not raise for the store — as sent, and masked again here if the server ever sent it whole', () => {
    expect(shownMobile(request({ customerMobile: '******4567', mobileMasked: true }), { stores: [] })).toEqual({ text: '******4567', masked: true })
    expect(shownMobile(request(), { stores: ['P202'] })).toEqual({ text: '******4567', masked: true })
  })
})

describe('an imported line already shipped (BackOffice 4789)', () => {
  it('🚩 the store’s own reader confirms its arrival by hand, while the request is in supply; no one else, no other line', async () => {
    const { confirmableLines } = await import('./requests')
    const imported = line({ lineId: 'L1', state: 'OnTheWay', stateReason: 'ImportedOnTheWay' })
    const r = request({ oldNumber: 'BM-1', lines: [imported, line({ lineId: 'L2', state: 'OnTheWay' })] })
    expect(confirmableLines(r, { stores: ['P101'] }).map((l) => l.lineId)).toEqual(['L1'])
    expect(confirmableLines(r, { stores: ['P202'] })).toEqual([])
    expect(confirmableLines({ ...r, state: 'Closed' }, { stores: ['P101'] })).toEqual([])
    expect(confirmableLines(request({ lines: [line({ state: 'Arrived', stateReason: 'ArrivalConfirmed' })] }), { stores: ['P101'] })).toEqual([])
  })
})
