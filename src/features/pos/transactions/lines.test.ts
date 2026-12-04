/**
 * Ticket 1013 (BackOffice spec 4695) — the line conditions panel sums to the line net: a line's priced conditions (not the
 * statistical ones, not VAT, not a header condition's H copy) add up to its net, and with VAT to its grand total. On the
 * prototype's transactions as the door serves them, and on a hand-made line whose figures are worked out here.
 * The Conditions tab groups them by line, the header's line 0 first.
 */
import { describe, expect, it } from 'vitest'
import { consoleAnswer, TRANSACTIONS } from './__fixtures__/door'
import { conditionGroups, conditionsAddUp } from './lines'
import { readConsole, type ConsoleCondition, type ConsoleLine } from './wire'

const cond = (c: Partial<ConsoleCondition>): ConsoleCondition => ({
  lineNumber: 1, stepNumber: 10, conditionCounter: 1, conditionType: 'PR00', conditionName: '', calculationType: 'C', conditionRate: 0, conditionValue: 0,
  conditionOrigin: 'A', isStatistical: false, promotionNumber: null, bbyNumber: null, promotionCouponCode: null, ...c,
})

describe('the line conditions panel sums to the line net', () => {
  it('every line of every fixture transaction adds up', () => {
    for (const t of TRANSACTIONS) {
      const c = readConsole(consoleAnswer(t))
      for (const l of c.lines) expect([t.header.receiptNumber, l.lineNumber, conditionsAddUp(l).matches]).toEqual([t.header.receiptNumber, l.lineNumber, true])
    }
  })

  it('a worked line: 2 × 12.500 = 25.000, less 2.500 promotion and 1.000 coupon = 21.500 net, + 3.225 VAT = 24.725', () => {
    const line = {
      netValue: 21.5,
      grandTotal: 24.725,
      conditions: [
        cond({ stepNumber: 10, conditionType: 'PR00', conditionRate: 12.5, conditionValue: 25 }),
        cond({ stepNumber: 120, conditionType: 'ZPRM', conditionValue: -2.5, promotionNumber: 'P1' }),
        cond({ stepNumber: 130, conditionType: 'ZCOU', conditionValue: -1, promotionCouponCode: 'C1' }),
        cond({ stepNumber: 140, conditionType: 'FBBD', conditionValue: 15, conditionOrigin: 'H' }),
        cond({ stepNumber: 900, conditionType: 'MWST', conditionRate: 15, conditionValue: 3.225 }),
        cond({ stepNumber: 950, conditionType: 'ZPAT', conditionValue: 4.3, isStatistical: true }),
      ],
    } as Pick<ConsoleLine, 'netValue' | 'grandTotal' | 'conditions'>
    expect(conditionsAddUp(line)).toEqual({ net: 21.5, vat: 3.225, total: 24.725, matches: true })
    expect(conditionsAddUp({ ...line, netValue: 21.4 }).matches).toBe(false)
    expect(conditionsAddUp({ ...line, grandTotal: 24.72 }).matches).toBe(false)
  })
})

describe('the Conditions tab', () => {
  it('groups by line, the header (line 0) first, then the lines in order; a line with none still has its group', () => {
    const c = readConsole({
      lines: [{ lineNumber: 2 }, { lineNumber: 1 }],
      conditions: [cond({ lineNumber: 2 }), cond({ lineNumber: 0, conditionType: 'FBBD', conditionRate: 15 }), cond({ lineNumber: 2, stepNumber: 900 })],
    })
    expect(conditionGroups(c).map((g) => [g.lineNumber, g.conditions.length, g.line?.lineNumber ?? null])).toEqual([
      [0, 1, null],
      [1, 0, 1],
      [2, 2, 2],
    ])
  })

  it('no header group when the header has no condition', () => {
    const c = readConsole({ lines: [{ lineNumber: 1 }], conditions: [cond({ lineNumber: 1 })] })
    expect(conditionGroups(c).map((g) => g.lineNumber)).toEqual([1])
  })
})
