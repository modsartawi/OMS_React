import { describe, expect, it } from 'vitest'
import { changedDays, parseDayText } from './awaiting'
import type { DutyDayChange } from './wire'

const change = (dayNo: number, before: string, after: string): DutyDayChange => ({ dayNo, dayName: 'x', before, after })

describe('AwaitingMe_BeforeAfterDiff_OnlyChangedDays', () => {
  it('maps each change to its weekday with before and after parsed', () => {
    expect(changedDays([change(6, '09:00-21:00', '10:00-22:00')])).toEqual([
      {
        dayNo: 6,
        before: { kind: 'hours', stretches: [{ open: '09:00', close: '21:00',nextDay: false }] },
        after: { kind: 'hours', stretches: [{ open: '10:00', close: '22:00', nextDay: false }] },
      },
    ])
  })

  it('drops a day whose before and after are the same', () => {
    const days = changedDays([change(1, '09:00-21:00', '09:00-21:00'), change(2, 'closed', '24 hours')])
    expect(days.map((d) => d.dayNo)).toEqual([2])
  })

  it('reads "closed" and "24 hours" as kinds the screen localises, not English words', () => {
    expect(parseDayText('closed')).toEqual({ kind: 'closed' })
    expect(parseDayText('24 hours')).toEqual({ kind: 'open24' })
    expect(parseDayText('')).toEqual({ kind: 'closed' })
  })

  it('reads several stretches and a next-day close', () => {
    expect(parseDayText('09:00-21:00, 22:00-02:00+1')).toEqual({
      kind: 'hours',
      stretches: [
        { open: '09:00', close: '21:00', nextDay: false },
        { open: '22:00', close: '02:00', nextDay: true },
      ],
    })
  })

  it('keeps the weekdays in Sunday-first order', () => {
    const days = changedDays([change(7, 'closed', '24 hours'), change(1, 'closed', '24 hours')])
    expect(days.map((d) => d.dayNo)).toEqual([1, 7])
  })
})
