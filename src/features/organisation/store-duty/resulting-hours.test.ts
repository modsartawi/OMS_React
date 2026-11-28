import { describe, expect, it } from 'vitest'
import { calendarGrid, rosterColour } from './resulting-hours'
import type { DutyCalendar, DutyCalendarDay } from './wire'

const cell = (date: string, dayNo: number, colour: number, kindCode = 'NORMAL', more: Partial<DutyCalendarDay> = {}): DutyCalendarDay => ({
  date: `${date}T00:00:00`,
  dayNo,
  rosterId: colour < 0 ? '' : `R${colour}`,
  kindCode: colour < 0 ? '' : kindCode,
  colour,
  open24: false,
  stretches: colour < 0 ? [] : [{ openMinute: 540, closeMinute: 1260, closesNextDay: false, endMinute: 1260 }],
  ...more,
})

const calendar: DutyCalendar = {
  storeCode: 'P101',
  weeks: [
    {
      sunday: '2026-11-22T00:00:00',
      days: [
        cell('2026-11-22', 1, 0),
        cell('2026-11-23', 2, 1, 'TEMPORARY'),
        cell('2026-11-24', 3, 2, 'PERIOD'),
        cell('2026-11-25', 4, 5),
        cell('2026-11-26', 5, -1),
        cell('2026-11-27', 6, 0, 'NORMAL', { stretches: [] }),
        cell('2026-11-28', 7, 0, 'NORMAL', { open24: true, stretches: [] }),
      ],
    },
  ],
  rosters: [
    { rosterId: 'R0', kindCode: 'NORMAL', sourceCode: 'SEED', fromDate: '2026-01-01T00:00:00', toDate: '2999-12-31T00:00:00', colour: 0 },
    { rosterId: 'R1', kindCode: 'TEMPORARY', sourceCode: 'PROPOSAL', fromDate: '2026-11-23T00:00:00', toDate: '2026-11-23T00:00:00', colour: 1 },
  ],
}

describe('ResultingHours_ColouredByRoster', () => {
  it('a colour index picks the categorical chart token, wrapping after five; -1 has none', () => {
    expect(rosterColour(0)).toBe('var(--chart-1)')
    expect(rosterColour(4)).toBe('var(--chart-5)')
    expect(rosterColour(5)).toBe('var(--chart-1)')
    expect(rosterColour(-1)).toBeNull()
  })

  it('each day cell carries its roster colour, its kind letter, and its state', () => {
    const grid = calendarGrid(calendar, '2026-11-25')
    const days = grid.weeks[0].days
    expect(grid.weeks[0].sunday).toBe('2026-11-22')
    expect(days.map((d) => d.colour)).toEqual([
      'var(--chart-1)',
      'var(--chart-2)',
      'var(--chart-3)',
      'var(--chart-1)',
      null,
      'var(--chart-1)',
      'var(--chart-1)',
    ])
    expect(days.map((d) => d.letter)).toEqual(['', 'T', 'P', '', '', '', ''])
    expect(days.map((d) => d.state)).toEqual(['open', 'open', 'open', 'open', 'noRoster', 'closed', 'open24'])
    expect(days.map((d) => d.today)).toEqual([false, false, false, true, false, false, false])
    expect(days[0]).toMatchObject({ date: '2026-11-22', ranges: ['09:00–21:00'] })
  })

  it('the legend lists the rosters in the colour the cells use, dates as days', () => {
    expect(calendarGrid(calendar, '2026-11-25').legend).toEqual([
      { rosterId: 'R0', kindCode: 'NORMAL', colour: 'var(--chart-1)', waiting: false, fromDate: '2026-01-01', toDate: null },
      { rosterId: 'R1', kindCode: 'TEMPORARY', colour: 'var(--chart-2)', waiting: false, fromDate: '2026-11-23', toDate: '2026-11-23' },
    ])
  })

  it('an overnight close is written with the next-day mark', () => {
    const night = { ...calendar, weeks: [{ sunday: '2026-11-22', days: [cell('2026-11-22', 1, 0, 'NORMAL', { stretches: [{ openMinute: 1200, closeMinute: 120, closesNextDay: true, endMinute: 1560 }] })] }] }
    expect(calendarGrid(night, '2026-11-25').weeks[0].days[0].ranges).toEqual(['20:00–02:00⁺¹'])
  })
  it('a waiting proposal drawn by the preview (legend source WAITING) is lettered W and dashed', () => {
    const preview: DutyCalendar = {
      ...calendar,
      weeks: [{ sunday: '2026-11-22', days: [cell('2026-11-22', 1, 2, 'NORMAL', { rosterId: 'PROP1' })] }],
      rosters: [...calendar.rosters, { rosterId: 'PROP1', kindCode: 'NORMAL', sourceCode: 'WAITING', fromDate: '2026-11-22T00:00:00', toDate: '2999-12-31T00:00:00', colour: 2 }],
    }
    const grid = calendarGrid(preview, '2026-11-25')
    expect(grid.weeks[0].days[0]).toMatchObject({ letter: 'W', waiting: true, colour: 'var(--chart-3)' })
    expect(grid.legend.map((l) => l.waiting)).toEqual([false, false, true])
  })
})
