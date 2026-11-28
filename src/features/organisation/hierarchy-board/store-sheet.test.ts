import { describe, expect, it } from 'vitest'
import { classFromLog, dutyDayNo, hoursOn } from './store-sheet'
import type { OrgChangeLogLine } from './wire'

// Ticket 1001: the store side sheet's class (derived from the store's log until the board sends one) and its
// "Duty: today's hours" line.

const line = (kind: string, effectiveDate: string, toValue: string): OrgChangeLogLine => ({
  changeLogLineId: `${kind}${effectiveDate}`, changeSetId: 'cs', author: 'a', enteredAt: `${effectiveDate}T10:00:00`, effectiveDate,
  kind, subject: 'P101', fromValue: '', toValue, reasonCode: '', note: '', relatedChangeSetId: '',
})

describe('the store sheet', () => {
  it("takes the class from the latest SET_STORE_CLASS line, and none when the log has no class line", () => {
    const log = [line('MOVE_STORE', '2026-11-01', 'p-olaya'), line('SET_STORE_CLASS', '2026-01-01', 'B'), line('SET_STORE_CLASS', '2026-06-01', 'A')]
    expect(classFromLog(log)).toEqual({ classCode: 'A', since: '2026-06-01' })
    expect(classFromLog([line('MOVE_STORE', '2026-11-01', 'p-olaya')])).toBeNull()
  })

  it('numbers days as StoreDuty does: Sunday 1 … Saturday 7', () => {
    expect(dutyDayNo('2026-11-29')).toBe(1) // a Sunday
    expect(dutyDayNo('2026-11-28')).toBe(7) // a Saturday
  })

  it("draws the day's stretches, closed, open 24, or no roster", () => {
    const hours = {
      storeCode: 'P101', kindCode: 'NORMAL', weeklyOpenHours: 80,
      days: [
        { dayNo: 7, open24: false, stretches: [{ openMinute: 540, closeMinute: 120, closesNextDay: true }] },
        { dayNo: 6, open24: true, stretches: [] },
      ],
    }
    expect(hoursOn(hours, '2026-11-28')).toEqual({ kind: 'open', stretches: [{ open: '09:00', close: '02:00', nextDay: true }] })
    expect(hoursOn(hours, '2026-11-27')).toEqual({ kind: 'open24' })
    expect(hoursOn(hours, '2026-11-29')).toEqual({ kind: 'closed' })
    expect(hoursOn(null, '2026-11-29')).toEqual({ kind: 'none' })
  })
})
