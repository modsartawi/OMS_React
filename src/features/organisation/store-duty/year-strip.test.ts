/**
 * The Calendar tab's year strip (oms 1005, BackOffice spec 4456): one line per period, a bar placed by day of year on
 * logical (inline-start) percentages; dashed when only the computed date exists.
 */
import { describe, expect, it } from 'vitest'
import type { DutyYearPeriod } from './wire'
import { monthTicks, stripBar } from './year-strip'

const period = (over: Partial<DutyYearPeriod>): DutyYearPeriod => ({
  periodId: 'p1',
  kindId: 'k1',
  kindCode: 'RAMADAN',
  countryCode: 'SA',
  nameEn: 'Ramadan',
  nameAr: 'رمضان',
  mustConfirm: true,
  year: 2026,
  fromDate: null,
  toDate: null,
  hintFromDate: null,
  hintToDate: null,
  dashed: false,
  approved: 0,
  waiting: 0,
  notYet: 0,
  ...over,
})

describe('YearStrip_DashedWhenOnlyComputed', () => {
  it('a period with typed dates is a solid bar on those dates', () => {
    const bar = stripBar(period({ fromDate: '2026-02-08T00:00:00', toDate: '2026-03-09T00:00:00', hintFromDate: '2026-02-10' }), 2026)
    expect(bar).toMatchObject({ dashed: false, from: '2026-02-08', to: '2026-03-09', days: 30 })
    // Feb 8 is day 39 of 365 (index 38); 30 days long.
    expect(bar!.startPct).toBeCloseTo((38 / 365) * 100, 6)
    expect(bar!.sizePct).toBeCloseTo((30 / 365) * 100, 6)
  })

  it('the server saying dashed wins, drawn on the computed hint', () => {
    const bar = stripBar(
      period({ dashed: true, hintFromDate: '2026-02-18T00:00:00', hintToDate: '2026-03-19T00:00:00' }),
      2026,
    )
    expect(bar).toMatchObject({ dashed: true, from: '2026-02-18', to: '2026-03-19', days: 30 })
  })

  it('no fromDate means dashed even when the flag is missing; the unset 0001-01-01 counts as no date', () => {
    const bar = stripBar(
      period({ fromDate: '0001-01-01T00:00:00', toDate: '0001-01-01T00:00:00', hintFromDate: '2026-12-25', hintToDate: '2026-12-31' }),
      2026,
    )
    expect(bar).toMatchObject({ dashed: true, from: '2026-12-25', to: '2026-12-31' })
    expect(bar!.startPct + bar!.sizePct).toBeCloseTo(100, 6)
  })

  it('a period with neither dates nor a hint has no bar', () => {
    expect(stripBar(period({}), 2026)).toBeNull()
  })

  it('a bar running past the year is clipped to the year; a leap year has 366 days', () => {
    const bar = stripBar(period({ fromDate: '2028-12-20', toDate: '2029-01-10' }), 2028)
    expect(bar!.startPct).toBeCloseTo((354 / 366) * 100, 6)
    expect(bar!.startPct + bar!.sizePct).toBeCloseTo(100, 6)
    expect(bar!.days).toBe(22)
  })

  it('month ticks start at January 0% and March at 59/365 in a common year', () => {
    const ticks = monthTicks(2026)
    expect(ticks).toHaveLength(12)
    expect(ticks[0]).toEqual({ month: 1, startPct: 0 })
    expect(ticks[2].startPct).toBeCloseTo((59 / 365) * 100, 6)
  })
})
