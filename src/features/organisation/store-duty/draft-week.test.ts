import { describe, expect, it } from 'vitest'
import { draftFromPart, hhmm, toDayInputs } from './draft-week'
import type { DutyDraftPart } from './wire'

describe('draft-week turns server days into the editor input', () => {
  it('minutes to HH:mm, a next-day close kept as its clock time and flagged', () => {
    expect(hhmm(0)).toBe('00:00')
    expect(hhmm(1335)).toBe('22:15')
    expect(
      toDayInputs([
        { dayNo: 1, open24: false, stretches: [{ openMinute: 1320, closeMinute: 120, closesNextDay: true, endMinute: 1560 }] },
        { dayNo: 6, open24: true, stretches: [] },
      ]),
    ).toEqual([
      { dayNo: 1, open24: false, stretches: [{ open: '22:00', close: '02:00', closesNextDay: true }] },
      { dayNo: 6, open24: true, stretches: [] },
    ])
  })

  it('a period draft part carries its staffing and source roster', () => {
    const part: DutyDraftPart = {
      partNo: 1,
      fromDate: '2027-02-08',
      toDate: '2027-02-27',
      sourceRosterId: 'R9',
      pharmacistsDay: 2,
      hoursPerPharmacistDay: 8,
      pharmacistsFriday: 1,
      hoursPerPharmacistFriday: 6,
      overlapHours: 1,
      weeklyOpenHours: 54.5,
      days: [],
    }
    expect(draftFromPart(part)).toEqual({
      days: [],
      staffing: { pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 1 },
      basedOnRosterId: 'R9',
      hint: 'PERIOD_DRAFT',
    })
  })
})
