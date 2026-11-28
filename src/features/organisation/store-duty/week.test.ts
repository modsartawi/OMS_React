import { describe, expect, it } from 'vitest'
import { checkWeek, keepHeldStaffing, weeklyHours } from './week'
import type { DutyDayInput } from './wire'

const s = (open: string, close: string, closesNextDay = false) => ({ open, close, closesNextDay })
const day = (dayNo: number, ...stretches: ReturnType<typeof s>[]): DutyDayInput => ({ dayNo, open24: false, stretches })
const open24 = (dayNo: number): DutyDayInput => ({ dayNo, open24: true, stretches: [] })
const codes = (days: DutyDayInput[]) => checkWeek(days).map((p) => `${p.dayNo}:${p.code}`)

describe('WeekEditor_LiveChecks', () => {
  it('a plain week passes, and a closed day (absent or with no stretch) is fine', () => {
    expect(codes([day(1, s('09:00', '13:00'), s('16:00', '23:00')), day(2), day(6, s('16:00', '23:00'))])).toEqual([])
  })

  it('overlapping stretches are refused; touching stretches are allowed', () => {
    expect(codes([day(1, s('09:00', '13:00'), s('12:45', '18:00'))])).toEqual(['1:DutyStretchesOverlap'])
    expect(codes([day(1, s('09:00', '13:00'), s('13:00', '18:00'))])).toEqual([])
  })

  it('an overnight stretch overlaps a later same-day stretch by its end', () => {
    // Sorted by opening: 01:00–02:00 then 22:00–03:00⁺¹ — no overlap. But 20:00–02:00⁺¹ with 21:00–22:00 overlaps.
    expect(codes([day(1, s('20:00', '02:00', true), s('21:00', '22:00'))])).toEqual(['1:DutyStretchesOverlap'])
  })

  it('a same-day close at or before its opening is refused', () => {
    expect(codes([day(3, s('18:00', '09:00'))])).toEqual(['3:DutyCloseBeforeOpen'])
    expect(codes([day(3, s('09:00', '09:00'))])).toEqual(['3:DutyCloseBeforeOpen'])
  })

  it('a next-day close at or after its opening (24 h or more) is refused', () => {
    expect(codes([day(3, s('09:00', '09:00', true))])).toEqual(['3:DutyCloseBeforeOpen'])
    expect(codes([day(3, s('09:00', '10:00', true))])).toEqual(['3:DutyCloseBeforeOpen'])
    expect(codes([day(3, s('09:00', '02:00', true))])).toEqual([])
  })

  it('a fourth stretch is refused', () => {
    const four = day(2, s('06:00', '08:00'), s('09:00', '11:00'), s('12:00', '14:00'), s('15:00', '17:00'))
    expect(codes([four])).toEqual(['2:DutyTooManyStretches'])
    expect(codes([day(2, s('06:00', '08:00'), s('09:00', '11:00'), s('12:00', '14:00'))])).toEqual([])
  })

  it('an overnight close past the next day opening is refused; equal passes', () => {
    expect(codes([day(1, s('16:00', '02:00', true)), day(2, s('01:00', '12:00'))])).toEqual(['1:DutyOvernightPastNextOpening'])
    expect(codes([day(1, s('16:00', '02:00', true)), day(2, s('02:00', '12:00'))])).toEqual([])
  })

  it('the next day closed passes; the next day open 24 opens at 00:00 and fails', () => {
    expect(codes([day(1, s('16:00', '02:00', true))])).toEqual([])
    expect(codes([day(1, s('16:00', '02:00', true)), day(2)])).toEqual([])
    expect(codes([day(1, s('16:00', '02:00', true)), open24(2)])).toEqual(['1:DutyOvernightPastNextOpening'])
  })

  it('Saturday wraps to Sunday', () => {
    expect(codes([day(1, s('01:00', '12:00')), day(7, s('16:00', '02:00', true))])).toEqual(['7:DutyOvernightPastNextOpening'])
  })

  it('times are HH:mm from 00:00 to 23:45 on the quarter hour', () => {
    expect(codes([day(1, s('09:10', '13:00'))])).toEqual(['1:DutyTimeNotQuarterHour'])
    expect(codes([day(1, s('9:00', '13:00'))])).toEqual(['1:DutyTimeInvalid'])
    expect(codes([day(1, s('24:00', '13:00'))])).toEqual(['1:DutyTimeInvalid'])
    expect(codes([day(1, s('23:45', '01:00', true))])).toEqual([])
  })

  it('open 24 with stretches, a weekday out of range, and a weekday given twice are refused', () => {
    expect(codes([{ dayNo: 4, open24: true, stretches: [s('09:00', '10:00')] }])).toEqual(['4:DutyOpen24WithStretches'])
    expect(codes([day(8, s('09:00', '10:00'))])).toEqual(['8:DutyDayInvalid'])
    expect(codes([day(4, s('09:00', '10:00')), day(4)])).toEqual(['4:DutyDayInvalid'])
  })
})

describe('WeeklyHours_Computed', () => {
  it('sums every stretch end − open, exact and unrounded', () => {
    // Sun 09:00–13:00 (4) + 16:00–23:15 (7.25); Mon 22:00–02:00⁺¹ (4); Fri 16:00–23:45 (7.75) = 23
    const week = [day(1, s('09:00', '13:00'), s('16:00', '23:15')), day(2, s('22:00', '02:00', true)), day(6, s('16:00', '23:45'))]
    expect(weeklyHours(week)).toBe(23)
    expect(weeklyHours([day(1, s('09:00', '09:15'))])).toBe(0.25)
    expect(weeklyHours([day(1, s('09:00', '13:10'))])).toBeCloseTo(4.1667, 4)
  })

  it('open 24 counts 24; a closed day counts 0', () => {
    expect(weeklyHours([open24(1), day(2), open24(7)])).toBe(48)
    expect(weeklyHours([])).toBe(0)
  })

  it('skips a stretch whose time is not HH:mm', () => {
    expect(weeklyHours([day(1, s('xx', '13:00'), s('14:00', '15:00'))])).toBe(1)
  })
})

describe('a waiting proposal handed to the editor keeps the staffing it holds', () => {
  const zero = { pharmacistsDay: 0, hoursPerPharmacistDay: 0, pharmacistsFriday: 0, hoursPerPharmacistFriday: 0, overlapHours: 0 }
  const held = { pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 0 }
  const draft = { days: [day(1, s('09:00', '13:00'))], staffing: zero, basedOnRosterId: null, hint: 'WAITING' }
  it('a WAITING draft with zero staffing takes the held staffing, once: the hint is marked applied', () => {
    expect(keepHeldStaffing(draft, held)).toEqual({ ...draft, staffing: held, hint: 'WAITING_APPLIED' })
    expect(keepHeldStaffing({ ...draft, hint: null }, held)).toBeNull()
  })

  it('a WAITING draft with nothing to take keeps its staffing but is still marked applied', () => {
    expect(keepHeldStaffing({ ...draft, staffing: held }, zero)).toEqual({ ...draft, staffing: held, hint: 'WAITING_APPLIED' })
    expect(keepHeldStaffing(draft, zero)).toEqual({ ...draft, hint: 'WAITING_APPLIED' })
  })

  it('once applied, a staffing the user zeroes is left zero', () => {
    const applied = keepHeldStaffing(draft, held)!
    expect(keepHeldStaffing({ ...applied, staffing: zero }, held)).toBeNull()
  })
})
