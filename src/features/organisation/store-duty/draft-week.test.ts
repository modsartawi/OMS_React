import { describe, expect, it } from 'vitest'
import { draftFromPart, draftFromWaiting, toDayInputs } from './draft-week'
import { hhmm } from './week'
import type { DutyDraftPart, DutyWaitingProposal } from './wire'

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
      { dayNo: 2, open24: false, stretches: [] },
      { dayNo: 3, open24: false, stretches: [] },
      { dayNo: 4, open24: false, stretches: [] },
      { dayNo: 5, open24: false, stretches: [] },
      { dayNo: 6, open24: true, stretches: [] },
      { dayNo: 7, open24: false, stretches: [] },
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
      days: [1, 2, 3, 4, 5, 6, 7].map((dayNo) => ({ dayNo, open24: false, stretches: [] })),
      staffing: { pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 1 },
      basedOnRosterId: 'R9',
      hint: 'PERIOD_DRAFT',
    })
  })

  it('a weekday missing on the wire is closed: the draft still holds all seven days', () => {
    const p = {
      proposalId: 'P1',
      days: [
        { dayNo: 2, open24: true, stretches: [] },
        { dayNo: 5, open24: false, stretches: [{ openMinute: 540, closeMinute: 1020, closesNextDay: false, endMinute: 1020 }] },
      ],
    } as unknown as DutyWaitingProposal
    expect(draftFromWaiting(p).days).toEqual([
      { dayNo: 1, open24: false, stretches: [] },
      { dayNo: 2, open24: true, stretches: [] },
      { dayNo: 3, open24: false, stretches: [] },
      { dayNo: 4, open24: false, stretches: [] },
      { dayNo: 5, open24: false, stretches: [{ open: '09:00', close: '17:00', closesNextDay: false }] },
      { dayNo: 6, open24: false, stretches: [] },
      { dayNo: 7, open24: false, stretches: [] },
    ])
  })
})
