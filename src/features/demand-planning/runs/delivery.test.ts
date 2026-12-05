// oms 1021 (BackOffice 4720, 4723): the Unmet demand page's delivery rules. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { OutcomeLine, OutcomeWarehouseTotals } from '@/core/models/demand-planning-delivery'
import { deliveryRow, expectedOf, lineCount } from './delivery'

const totals = (over: Partial<OutcomeWarehouseTotals> = {}): OutcomeWarehouseTotals => ({
  warehouse: 'DR01',
  lines: 120,
  units: 900,
  pending: 0,
  sent: 70,
  sentReduced: 20,
  sentDifferentQuantity: 10,
  notSent: 20,
  reasons: { NoStock: 20 },
  awaiting: 12,
  issued: 30,
  received: 40,
  issuedShort: 6,
  notDelivered: 4,
  notDeliveredUnits: 37,
  shortUnits: 9,
  unmetLines: 30,
  unmetUnits: 186,
  ...over,
})

const NONE = '0001-01-01T00:00:00'
const line = (over: Partial<OutcomeLine> = {}): OutcomeLine => ({
  day: '2026-12-02T00:00:00',
  store: 'P001',
  storeName: 'صيدلية',
  item: '470035',
  description: 'Nido',
  warehouse: 'DR01',
  storageLocation: 'A003',
  qty: 12,
  outcome: 'NotSent',
  reason: 'NoStock',
  sapDocument: '',
  sapQty: 0,
  otherWarehouse: '',
  deliveryState: '',
  deliveryReason: '',
  deliveryDocument: '',
  issuedQty: 0,
  issuedOn: NONE,
  receivedQty: 0,
  receivedOn: NONE,
  expectedStatus: '',
  expectedOn: NONE,
  expectedQty: 0,
  expectedDocument: '',
  expectedLine: '',
  isExpectedClosed: false,
  expectedCheckedTime: NONE,
  ...over,
})

describe('deliveryRow — a warehouse and day', () => {
  it('the delivery states and the lines not followed yet add up to the lines sent', () => {
    const r = deliveryRow(totals())
    // sent = 70 in full + 20 reduced + 10 different quantity
    expect(r.sent).toBe(100)
    // 12 + 30 + 40 + 6 + 4 = 92 followed; 8 sent lines not followed yet
    expect(r.notFollowed).toBe(8)
    expect(r.awaiting + r.issued + r.received + r.issuedShort + r.notDelivered + r.notFollowed).toBe(r.sent)
  })

  it('the undelivered share is the never-delivered lines over the lines sent', () => {
    expect(deliveryRow(totals()).undeliveredShare).toBe(0.04)
    expect(
      deliveryRow(
        totals({
          sent: 0,
          sentReduced: 0,
          sentDifferentQuantity: 0,
          awaiting: 0,
          issued: 0,
          received: 0,
          issuedShort: 0,
          notDelivered: 0,
        }),
      ).undeliveredShare,
    ).toBe(0)
  })

  it('unmet demand counts the never-delivered lines and the short part beside the lines never sent, as the server totals', () => {
    const r = deliveryRow(totals())
    expect(r.unmetLines).toBe(30)
    expect([r.notSent, r.notDelivered, r.issuedShort]).toEqual([20, 4, 6])
    expect(r.unmetUnits).toBe(186)
    // the never-sent units are what the server's total leaves after the never-delivered and the short units
    expect([r.notSentUnits, r.notDeliveredUnits, r.shortUnits]).toEqual([140, 37, 9])
  })

  it('a server that has not followed any line yet (before 4720) reads as all not followed', () => {
    const r = deliveryRow(
      totals({
        awaiting: 0,
        issued: 0,
        received: 0,
        issuedShort: 0,
        notDelivered: 0,
      }),
    )
    expect(r.notFollowed).toBe(100)
  })
})

describe('expectedOf — the expected date beside a line', () => {
  it('Expected: the date and the purchase order it relies on', () => {
    expect(
      expectedOf(
        line({
          expectedStatus: 'Expected',
          expectedOn: '2026-12-09T00:00:00',
          expectedDocument: '4500000012',
          expectedLine: '00010',
        }),
      ),
    ).toEqual({
      kind: 'on',
      date: '2026-12-09',
      po: '4500000012/00010',
    })
  })

  it('Expected from the stock on hand: the date and no purchase order', () => {
    expect(expectedOf(line({ expectedStatus: 'Expected', expectedOn: '2026-12-05T00:00:00' }))).toEqual({
      kind: 'on',
      date: '2026-12-05',
      po: '',
    })
  })

  it('no delivery expected, not within 4 weeks, not calculated', () => {
    expect(expectedOf(line({ expectedStatus: 'NoDeliveryExpected' })).kind).toBe('none')
    expect(expectedOf(line({ expectedStatus: 'NotCovered' })).kind).toBe('notCovered')
    expect(expectedOf(line()).kind).toBe('')
  })

  it('an unknown status is not shown as a date', () => {
    expect(
      expectedOf(
        line({
          expectedStatus: 'Committed',
          expectedOn: '2026-12-09T00:00:00',
        }),
      ).kind,
    ).toBe('')
  })
})

describe('lineCount — the lines heading follows the order-type filter', () => {
  it('🚩 a type kept: the heading counts the lines shown, not every line of the day', () => {
    expect(lineCount({ total: 120, read: 120 }, 7, 'Push')).toEqual({ n: 7, more: null })
  })

  it('no type kept: the server’s total', () => {
    expect(lineCount({ total: 120, read: 120 }, 120, '')).toEqual({ n: 120, more: null })
  })

  it('a read stopped short of the total says so, the filter then counting within what was read', () => {
    expect(lineCount({ total: 30000, read: 20000 }, 20000, '')).toEqual({ n: 30000, more: { shown: 20000, total: 30000 } })
    expect(lineCount({ total: 30000, read: 20000 }, 12, 'Urgent')).toEqual({ n: 12, more: { shown: 20000, total: 30000 } })
  })
})
