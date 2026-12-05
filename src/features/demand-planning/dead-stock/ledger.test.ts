/**
 * oms 1052 (BackOffice spec 4802, ticket 4810): the figures page's rules. The ledger's rows are the SERVER's: the web
 * prints each figure as sent and computes none, so a row explains its own change (opening + entered - the five exits =
 * closing) only because the server keeps that equation.
 */
import { describe, expect, it } from 'vitest'
import type { DeadLedger, DeadLedgerWeek } from '@/core/models/demand-planning-dead-stock'
import { LEDGER_COLUMNS, childTarget, figuresTarget, ledgerNotes, ledgerRows, printedFigures, riyals, shareText, signed } from './ledger'

const week = (over: Partial<DeadLedgerWeek> = {}): DeadLedgerWeek => ({
  weekEnding: '2026-12-04T00:00:00', nights: 7, opening: 1000, entered: 300, sold: 120, transferred: 50, returned: 80, writtenDown: 0, other: 25, closing: 1025,
  hasBaseline: false, ...over,
})
const ledger = (over: Partial<DeadLedger> = {}): DeadLedger => ({
  by: 'chain', key: '', name: '', day: '2026-12-04T00:00:00', listDay: '2026-12-04T00:00:00', restricted: false, band: null, value: 1025, lines: 40, units: 300,
  change4w: -250, referenceDay: '2026-11-06T00:00:00', writeDownsConfigured: true, salesRead: true, weeks: [week()],
  measures: {
    transferSoldShare: null, transfersMeasured: 0, transferReceivedQty: 0, transferSoldQty: 0, returnReissuedShare: null, returnsMeasured: 0, returnLinesMeasured: 0,
    returnReturnedQty: 0, returnReissuedQty: 0,
  },
  children: [], ...over,
})

describe('the ledger’s rows', () => {
  it('🚩 a week is its eight figures in the order of the equation: opening, what entered, the five exits, closing', () => {
    expect(LEDGER_COLUMNS).toEqual(['opening', 'entered', 'sold', 'transferred', 'returned', 'writtenDown', 'other', 'closing'])
    const [row] = ledgerRows(ledger())
    expect(row.weekEnding).toBe('2026-12-04')
    // A worked week: 1,000 + 300 - 120 - 50 - 80 - 0 - 25 = 1,025.
    expect(row.figures).toEqual([
      ['opening', 1000],
      ['entered', 300],
      ['sold', 120],
      ['transferred', 50],
      ['returned', 80],
      ['writtenDown', 0],
      ['other', 25],
      ['closing', 1025],
    ])
  })

  it('🚩 the rows keep the server’s figures as sent, in the server’s order, even when a week does not add up', () => {
    const rows = ledgerRows(ledger({ weeks: [week({ weekEnding: '2026-11-27T00:00:00', closing: 999 }), week({ opening: 999, other: -40, closing: 1109 })] }))
    expect(rows.map((r) => r.weekEnding)).toEqual(['2026-11-27', '2026-12-04'])
    // The first week's figures give 1,025; the server said 999 and 999 is what the page shows.
    expect(rows[0].figures.at(-1)).toEqual(['closing', 999])
    // A negative exit (a correction that raised the value) keeps its sign.
    expect(rows[1].figures[6]).toEqual(['other', -40])
  })

  it('🚩 a printed row adds up: the cells are not each rounded on their own', () => {
    const printed = (w: Partial<DeadLedgerWeek>) => Object.fromEntries(printedFigures(ledgerRows(ledger({ weeks: [week(w)] }))[0]))
    // 100.4 + 0.4 = 100.8. Each cell rounded alone would print 100 + 0 = 101.
    const small = printed({ opening: 100.4, entered: 0.4, sold: 0, transferred: 0, returned: 0, writtenDown: 0, other: 0, closing: 100.8 })
    expect(small).toEqual({ opening: 100, entered: 1, sold: 0, transferred: 0, returned: 0, writtenDown: 0, other: 0, closing: 101 })
    // 1,000.5 + 300.2 - 120.3 - 50.1 - 80.1 - 0 - 25.1 = 1,025.1. Rounded alone: 1,001 + 300 - 120 - 50 - 80 - 25 = 1,026, not 1,025.
    const week8 = printed({ opening: 1000.5, entered: 300.2, sold: 120.3, transferred: 50.1, returned: 80.1, writtenDown: 0, other: 25.1, closing: 1025.1 })
    expect(week8).toEqual({ opening: 1001, entered: 300, sold: 121, transferred: 50, returned: 80, writtenDown: 0, other: 25, closing: 1025 })
    expect(week8.opening + week8.entered - week8.sold - week8.transferred - week8.returned - week8.writtenDown - week8.other).toBe(week8.closing)
    // The opening and the closing are the plain rounding: a week's closing is the next week's opening, and the top's value.
    expect([week8.opening, week8.closing]).toEqual([1001, 1025])
    // Whole figures are printed as they are.
    expect(printed({})).toEqual({ opening: 1000, entered: 300, sold: 120, transferred: 50, returned: 80, writtenDown: 0, other: 25, closing: 1025 })
  })

  it('a row the server sent that does not add up is not made to: every cell is its own figure', () => {
    const broken = Object.fromEntries(printedFigures(ledgerRows(ledger({ weeks: [week({ closing: 999.4 })] }))[0]))
    expect(broken).toEqual({ opening: 1000, entered: 300, sold: 120, transferred: 50, returned: 80, writtenDown: 0, other: 25, closing: 999 })
  })

  it('a week the ledger did not run every night of says how many; a week that started the ledger says so', () => {
    const [whole, partial, first] = ledgerRows(ledger({ weeks: [week(), week({ nights: 4 }), week({ nights: 2, hasBaseline: true })] }))
    expect([whole.partialNights, whole.baseline]).toEqual([null, false])
    expect(partial.partialNights).toBe(4)
    expect([first.partialNights, first.baseline]).toEqual([2, true])
  })
})

describe('what the top says', () => {
  it('the write-down split not set up, sales not read and a list newer than the ledger are each said', () => {
    expect(ledgerNotes(ledger())).toEqual([])
    expect(ledgerNotes(ledger({ writeDownsConfigured: false }))).toEqual(['writeDownsOff'])
    expect(ledgerNotes(ledger({ salesRead: false }))).toEqual(['salesNotRead'])
    expect(ledgerNotes(ledger({ listDay: '2026-12-05T00:00:00', writeDownsConfigured: false, salesRead: false }))).toEqual(['listAhead', 'writeDownsOff', 'salesNotRead'])
    // No night yet: nothing to qualify.
    expect(ledgerNotes(ledger({ day: null, listDay: '2026-12-05T00:00:00', writeDownsConfigured: false, salesRead: false }))).toEqual([])
  })

  it('a change is signed; unknown is not zero', () => {
    expect(signed(750)).toBe('+750')
    expect(signed(-250.4)).toBe('-250')
    expect(signed(1234567.5)).toBe('+1,234,568')
    expect(signed(0)).toBe('0')
    expect(signed(null)).toBeNull()
    expect(signed(undefined)).toBeNull()
  })

  it('🚩 a change smaller than half a riyal is 0, never -0', () => {
    expect(signed(-0.4)).toBe('0')
    expect(signed(0.4)).toBe('0')
    expect(riyals(-0.4)).toBe('0')
    expect(riyals(-0.5)).toBe('-1')
    // A correction of a few halalas each way: no cell of the row prints -0.
    const tiny = printedFigures(ledgerRows(ledger({ weeks: [week({ opening: 0, entered: 0, sold: -0.2, transferred: 0, returned: 0, writtenDown: 0, other: 0.2, closing: 0 })] }))[0])
    expect(tiny.map(([, value]) => Object.is(value, -0))).toEqual(Array(8).fill(false))
    expect(tiny.map(([, value]) => riyals(value))).toEqual(Array(8).fill('0'))
  })

  it('money to the riyal, grouped; a share as a percent with one decimal, null until something was measured', () => {
    expect(riyals(1234567.49)).toBe('1,234,567')
    expect(riyals(-40)).toBe('-40')
    expect(riyals(null)).toBe('0')
    expect(shareText(0.4375)).toBe('43.8')
    expect(shareText(1)).toBe('100.0')
    expect(shareText(0)).toBe('0.0')
    expect(shareText(null)).toBeNull()
  })
})

describe('the address', () => {
  const target = (query: string) => figuresTarget(new URLSearchParams(query))

  it('opens on the chain, a region or a store', () => {
    expect(target('')).toEqual({ by: 'chain', key: '', region: '' })
    expect(target('by=region&key=Center')).toEqual({ by: 'region', key: 'Center', region: '' })
    expect(target('by=store&key=1204&region=Center')).toEqual({ by: 'store', key: '1204', region: 'Center' })
  })

  it('🚩 the stores with no region open their own figures: a region with an empty key is asked for as it is', () => {
    expect(target('by=region&key=')).toEqual({ by: 'region', key: '', region: '' })
    expect(target('by=region')).toEqual({ by: 'region', key: '', region: '' })
    expect(childTarget({ by: 'chain', key: '' }, { key: '' })).toEqual({ by: 'region', key: '' })
    // A store of theirs opens like any other; its way back is the chain.
    expect(childTarget({ by: 'region', key: '' }, { key: '1204' })).toEqual({ by: 'store', key: '1204', region: '' })
  })

  it('anything unknown, or a store without its code, is the chain', () => {
    expect(target('by=warehouse&key=C100')).toEqual({ by: 'chain', key: '', region: '' })
    expect(target('by=store')).toEqual({ by: 'chain', key: '', region: '' })
    expect(target('by=store&key=%20')).toEqual({ by: 'chain', key: '', region: '' })
    expect(target('by=chain&key=x&region=y')).toEqual({ by: 'chain', key: '', region: '' })
  })

  it('a region of the chain opens the region; a store of a region opens the store, remembering the region', () => {
    expect(childTarget({ by: 'chain', key: '' }, { key: 'Center' })).toEqual({ by: 'region', key: 'Center' })
    expect(childTarget({ by: 'region', key: 'Center' }, { key: '1204' })).toEqual({ by: 'store', key: '1204', region: 'Center' })
    // A store has no children; a region's row without a store code is no store.
    expect(childTarget({ by: 'store', key: '1204' }, { key: 'x' })).toBeNull()
    expect(childTarget({ by: 'region', key: 'Center' }, { key: '' })).toBeNull()
  })
})
