/**
 * Ticket 1014 (BackOffice spec 4695, door 4698) — the Returns tab's data, read off the console answer: on a sale, what each
 * line has left to refund and every return against it; on a return, the original it names; on an exchange, the other leg.
 * The answers are the prototype's transactions as 4698 is to serve them (`__fixtures__/door`). Expected numbers come from
 * the fixture's story (B sold 2 + 2 + 1 + 1 and a delivery fee; D took back one Pampers and the vitamin D, the exchange the
 * other Pampers), not from the door's arithmetic. The fee is a service line, not merchandise: it has nothing to refund.
 */
import { describe, expect, it } from 'vitest'
import { consoleAnswer, fixture } from './__fixtures__/door'
import { readConsole } from './wire'

describe('the returns tab: left to refund per line, original banner on a return, both exchange legs', () => {
  it('a partly returned sale: what is left on each line, and every return against it', () => {
    const b = readConsole(consoleAnswer(fixture('B')))
    expect(b.returns.original).toBeNull()
    expect(b.returns.leftToRefund.map((r) => [r.lineNumber, r.sold, r.returned, r.left])).toEqual([
      [1, 2, 0, 2],
      [2, 2, 2, 0],
      [3, 1, 1, 0],
      [4, 1, 0, 1],
    ])
    // The money left on a line is its total less what came back.
    const line2 = b.lines.find((l) => l.lineNumber === 2)!
    expect(b.returns.leftToRefund[1].amountLeft).toBeCloseTo(Math.max(0, line2.grandTotal - b.returns.leftToRefund[1].amountReturned), 3)
    expect(b.returns.returns.map((r) => [r.receiptNumber, r.kind, r.counts])).toEqual([
      ['1208-0003-104381', 'Return', true],
      ['1208-0003-104433', 'ExchangeReturn', true],
    ])
    const d = b.returns.returns[0]
    expect(d.lines.map((k) => [k.originalLineNumber, k.quantity])).toEqual([
      [2, 1],
      [3, 1],
    ])
    expect(d.tenders.map((k) => [k.originalTenderNumber, k.tenderType])).toEqual([[1, 'ONLINE']])
    // D's three reservations and the exchange's one were all released when the returns completed: none is open.
    expect(b.returns.reservations).toEqual([])
    // The line carries its own returned quantity too.
    expect(b.lines.map((l) => l.returnedQuantity)).toEqual([0, 2, 1, 0, 0])
  })

  it('a sale never returned: everything left, no return', () => {
    const a = readConsole(consoleAnswer(fixture('A')))
    expect(a.returns.returns).toEqual([])
    expect(a.returns.leftToRefund.every((r) => r.returned === 0 && r.left === r.sold)).toBe(true)
  })

  it('a return names its original, and its own lines and tenders point at the original’s', () => {
    const d = readConsole(consoleAnswer(fixture('D')))
    expect(d.returns.original).toMatchObject({ transactionId: fixture('B').header.transactionId, receiptNumber: 'P001-0091-008812', storeId: 'P001', kind: 'Sale' })
    expect(d.returns.lineLinks.map((k) => [k.returnLineNumber, k.originalLineNumber, k.quantity])).toEqual([
      [1, 2, 1],
      [2, 3, 1],
    ])
    expect(d.returns.tenderLinks.map((k) => [k.returnTenderNumber, k.originalTenderNumber])).toEqual([[1, 1]])
    expect(d.returns.returns).toEqual([])
  })

  it('an exchange: each leg names the other', () => {
    const exr = readConsole(consoleAnswer(fixture('EXR')))
    const exs = readConsole(consoleAnswer(fixture('EXS')))
    expect(exr.exchange?.pair).toMatchObject({ transactionId: fixture('EXS').header.transactionId, kind: 'ExchangeSale' })
    expect(exs.exchange?.pair).toMatchObject({ transactionId: fixture('EXR').header.transactionId, kind: 'ExchangeReturn' })
    expect(exr.exchange?.groupId).toBe(exs.exchange?.groupId)
    expect(readConsole(consoleAnswer(fixture('A'))).exchange).toBeNull()
  })

  it('an answer without the 4698 sections reads as empty, never throws', () => {
    const bare = readConsole({ header: { transactionId: 'T1' } })
    expect(bare.returns).toEqual({ original: null, returns: [], lineLinks: [], tenderLinks: [], conditionLinks: [], leftToRefund: [], reservations: [] })
    expect(bare.exchange).toBeNull()
  })
})
