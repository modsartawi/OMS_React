import { describe, expect, it } from 'vitest'
import { canTick, missingCounts, missingPeriods, sortMissing } from './missing'
import type { DutyDraft, DutyMissingStore, DutyYearPeriod } from './wire'

const draft = (empty: boolean): DutyDraft => ({
  periodId: 'X',
  storeCode: 'S',
  empty,
  parts: empty
    ? []
    : [{ partNo: 1, fromDate: 'a', toDate: 'b', sourceRosterId: 'R', pharmacistsDay: 1, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 8, overlapHours: 0, weeklyOpenHours: 50, days: [] }],
})
const row = (storeCode: string, status: DutyMissingStore['status'], d: DutyDraft | null): DutyMissingStore => ({ storeCode, status, draft: d })

describe('missing list', () => {
  it('nothing proposed first, then by store code', () => {
    const rows = [row('P3', 'WAITING', null), row('P2', 'NOTHING_PROPOSED', null), row('P1', 'WAITING', null)]
    expect(sortMissing(rows).map((r) => r.storeCode)).toEqual(['P2', 'P1', 'P3'])
  })

  it('only a nothing-proposed row with last year’s hours can be ticked', () => {
    expect(canTick(row('P', 'NOTHING_PROPOSED', draft(false)))).toBe(true)
    expect(canTick(row('P', 'NOTHING_PROPOSED', draft(true)))).toBe(false)
    expect(canTick(row('P', 'NOTHING_PROPOSED', null))).toBe(false)
    expect(canTick(row('P', 'WAITING', draft(false)))).toBe(false)
  })

  it('counts waiting and nothing proposed', () => {
    expect(missingCounts([row('a', 'WAITING', null), row('b', 'NOTHING_PROPOSED', null), row('c', 'NOTHING_PROPOSED', null)])).toEqual({
      waiting: 1,
      nothing: 2,
    })
  })

  it('offers must-confirm periods with dates set that have not ended, by start', () => {
    const p = (periodId: string, over: Partial<DutyYearPeriod>): DutyYearPeriod => ({
      periodId, kindId: 'k', kindCode: 'RAMADAN', countryCode: 'SA', nameEn: 'n', nameAr: 'ن', mustConfirm: true, year: 2027,
      fromDate: '2027-02-08T00:00:00', toDate: '2027-03-09T00:00:00', hintFromDate: null, hintToDate: null, dashed: false,
      approved: 0, waiting: 0, notYet: 0, ...over,
    })
    const periods = [
      p('late', { fromDate: '2027-06-01T00:00:00', toDate: '2027-06-05T00:00:00' }),
      p('early', {}),
      p('ended', { fromDate: '2026-01-01T00:00:00', toDate: '2026-01-05T00:00:00' }),
      p('optional', { mustConfirm: false }),
      p('unset', { fromDate: null, toDate: null, dashed: true }),
    ]
    expect(missingPeriods(periods, '2026-11-28').map((x) => x.periodId)).toEqual(['early', 'late'])
  })
})
