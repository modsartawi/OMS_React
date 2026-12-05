/**
 * oms 1049 (BackOffice spec 4791 tickets 4793, 4794, 4796): what "why this quantity" adds — the line's speed class, which average
 * ordered and the days it left out, and the shelf minimum where it applies. With every mode Off the server sends none of it,
 * and the page shows nothing new.
 */
import { describe, expect, it } from 'vitest'
import type { LineAverage, LineShelfMinimum, SpeedClassLine } from '@/core/models/demand-planning-forecast'
import { averageNote, shelfNote, speedClassOf } from './forecast-why'

const average = (over: Partial<LineAverage> = {}): LineAverage => ({
  mode: 'Shadow',
  used: 'desktop',
  avgDesktop: 1.5,
  avgInStock: 2,
  avgUsed: 1.5,
  desktopDays: 60,
  inStockDays: 45,
  daysLeftOut: 15,
  unitsLeftOut: 0,
  fellBack: false,
  qtyDesktop: 30,
  qtyInStock: 40,
  ...over,
})

const shelf = (over: Partial<LineShelfMinimum> = {}): LineShelfMinimum => ({
  mode: 'On',
  speedClass: 'slow',
  shelfMinimum: 3,
  ruleId: '01RULE',
  qtyAverage: 2,
  qtyShelfMinimum: 4,
  orderedToShelfMinimum: true,
  ...over,
})

const night = (speedClass: string): SpeedClassLine => ({
  night: '2026-12-04T00:00:00',
  store: 'A003',
  item: '100200',
  speedClass,
  pattern: 'steady',
  ratePerDay: 0.1,
  soldUnits: 12,
  weeksSold: 6,
  inStockDays: 120,
  stockUnits: 3,
  stockValue: 9,
  category: 'C1',
})

describe('every mode Off: nothing new', () => {
  it('no average, no shelf minimum, no speed class — whether the field is null or not sent at all', () => {
    expect(averageNote({ average: null })).toBeNull()
    expect(averageNote({})).toBeNull()
    expect(shelfNote({ shelfMinimum: null })).toBeNull()
    expect(shelfNote({})).toBeNull()
    expect(speedClassOf({ speedClass: null })).toBeNull()
    expect(speedClassOf({})).toBeNull()
  })
})

describe('speedClassOf', () => {
  it('the night’s code when it is one the page knows; anything else is not shown', () => {
    expect(speedClassOf({ speedClass: night('rare') })).toBe('rare')
    expect(speedClassOf({ speedClass: night('new') })).toBe('new')
    expect(speedClassOf({ speedClass: night('grade-a') })).toBeNull()
  })
})

describe('averageNote — the average used and the days left out', () => {
  it('in Shadow the desktop’s average ordered; the in-stock one is shown beside it with what it would order', () => {
    expect(averageNote({ average: average() })).toEqual({
      mode: 'Shadow',
      used: 'desktop',
      average: 1.5,
      daysLeftOut: 15,
      unitsLeftOut: 0,
      leftOut: 'wouldLeaveOut',
      days: 60,
      other: { used: 'in-stock', average: 2, qty: 40 },
    })
  })

  it('in On the in-stock average ordered, on its in-stock days; the desktop’s is the other', () => {
    const n = averageNote({ average: average({ mode: 'On', used: 'in-stock', avgUsed: 2, qtyDesktop: 30, qtyInStock: 40 }) })
    expect(n).toMatchObject({ used: 'in-stock', average: 2, days: 45, other: { used: 'desktop', average: 1.5, qty: 30 } })
  })

  it('fell back to the desktop’s (under the minimum of in-stock days): no other average to show', () => {
    expect(averageNote({ average: average({ mode: 'On', used: 'fell-back', avgInStock: 1.5, daysLeftOut: 50, inStockDays: 10 }) })).toMatchObject({
      used: 'fell-back',
      average: 1.5,
      daysLeftOut: 50,
      days: 60,
      other: null,
    })
  })
})

describe('averageNote — the days left out are said as what the in-stock average leaves out', () => {
  it('only the in-stock average that ordered "left out" days; the desktop’s, or a fall-back, would have left them out', () => {
    const leftOut = (used: string, daysLeftOut = 15) => averageNote({ average: average({ used, daysLeftOut }) })!.leftOut
    expect(leftOut('in-stock')).toBe('leftOut')
    expect(leftOut('desktop')).toBe('wouldLeaveOut')
    expect(leftOut('fell-back')).toBe('wouldLeaveOut')
    expect(leftOut('in-stock', 0)).toBeNull()
  })
})

describe('shelfNote — ordered to its shelf minimum where it applies', () => {
  it('On, ordered to the minimum: the minimum, the rule, and what the average would have ordered', () => {
    expect(shelfNote({ shelfMinimum: shelf() })).toEqual({
      state: 'ordered',
      speedClass: 'slow',
      shelfMinimum: 3,
      ruleId: '01RULE',
      qtyAverage: 2,
      qtyShelfMinimum: 4,
    })
  })

  it('Shadow: the average ordered; what the shelf minimum would order is said beside it', () => {
    expect(shelfNote({ shelfMinimum: shelf({ mode: 'Shadow', orderedToShelfMinimum: false, ruleId: '' }) })).toMatchObject({
      state: 'shadow',
      ruleId: '',
    })
  })
})
