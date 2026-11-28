import { describe, expect, it } from 'vitest'
import { directWriteBody, directWriteProblem, emptyDirectWrite, endRosterBody } from './direct-write'
import type { DutyDraftWeek } from './duty-store'

const week: DutyDraftWeek = {
  days: [
    { dayNo: 1, open24: false, stretches: [{ open: '09:00', close: '21:00', closesNextDay: false }] },
    { dayNo: 2, open24: false, stretches: [] },
  ],
  staffing: { pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 0 },
  basedOnRosterId: 'R1',
  hint: null,
}

describe('direct write: a duty administrator writes with a required note', () => {
  it('names the first problem, the note last', () => {
    const f = emptyDirectWrite()
    expect(directWriteProblem(f)).toBe('noteRequired')
    expect(directWriteProblem({ ...f, note: '  ' })).toBe('noteRequired')
    expect(directWriteProblem({ ...f, note: 'ok' })).toBeNull()
    expect(directWriteProblem({ ...f, kind: 'TEMPORARY', note: 'ok' })).toBe('endRequired')
    expect(directWriteProblem({ ...f, kind: 'TEMPORARY', fromDate: '2026-12-10', toDate: '2026-12-01', note: 'ok' })).toBe('endBeforeStart')
    expect(directWriteProblem({ ...f, kind: 'TEMPORARY', toDate: '2026-12-01', note: 'ok' })).toBe('reasonRequired')
    expect(directWriteProblem({ ...f, kind: 'PERIOD', note: 'ok' })).toBe('periodRequired')
  })

  it('a normal roster carries no end; closed days are left out', () => {
    const body = directWriteBody('P101', week, { ...emptyDirectWrite(), toDate: '2027-01-01', reasonCode: 'X', note: ' moved ' })
    expect(body).toEqual({
      storeCode: 'P101',
      kindCode: 'NORMAL',
      fromDate: null,
      toDate: null,
      reasonCode: null,
      reasonNote: null,
      periodId: null,
      pharmacistsDay: 2,
      hoursPerPharmacistDay: 8,
      pharmacistsFriday: 1,
      hoursPerPharmacistFriday: 6,
      overlapHours: 0,
      days: [{ dayNo: 1, open24: false, stretches: [{ open: '09:00', close: '21:00', closesNextDay: false }] }],
      note: 'moved',
    })
  })

  it('an end with no last day means yesterday (null)', () => {
    expect(endRosterBody('R2', '', ' done ')).toEqual({ rosterId: 'R2', lastDay: null, note: 'done' })
  })
})
