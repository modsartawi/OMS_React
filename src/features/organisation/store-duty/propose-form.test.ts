import { describe, expect, it } from 'vitest'
import { overlapsWaiting, proposeBody, proposeProblems, startsInPast, type ProposeForm } from './propose-form'
import type { DutyDraftWeek } from './duty-store'

const form = (over: Partial<ProposeForm>): ProposeForm => ({ kind: 'NORMAL', from: '2026-12-01', to: '', reasonCode: '', note: '', periodId: '', ...over })

describe('propose form checks', () => {
  it('a normal roster needs only a start', () => {
    expect(proposeProblems(form({}), null)).toEqual([])
    expect(proposeProblems(form({ from: '' }), null)).toEqual(['fromRequired'])
  })
  it('a temporary roster needs an end not before its start, and a reason', () => {
    expect(proposeProblems(form({ kind: 'TEMPORARY' }), null)).toEqual(['toRequired', 'reasonRequired'])
    expect(proposeProblems(form({ kind: 'TEMPORARY', to: '2026-11-30', reasonCode: 'SALES' }), null)).toEqual(['toBeforeFrom'])
  })
  it('a period roster needs its period and lies inside it', () => {
    expect(proposeProblems(form({ kind: 'PERIOD', to: '2026-12-05' }), null)).toEqual(['periodRequired'])
    const period = { fromDate: '2026-12-02T00:00:00', toDate: '2026-12-10T00:00:00' }
    expect(proposeProblems(form({ kind: 'PERIOD', periodId: 'X', to: '2026-12-05' }), period)).toEqual(['outsidePeriod'])
    expect(proposeProblems(form({ kind: 'PERIOD', periodId: 'X', from: '2026-12-02', to: '2026-12-10' }), period)).toEqual([])
  })
  it('overlap with a waiting proposal: a normal roster runs on, a temporary one stops at its end', () => {
    const waiting = [{ fromDate: '2026-12-20T00:00:00', toDate: '2026-12-24T00:00:00' }]
    expect(overlapsWaiting(form({ from: '2026-12-01' }), waiting)).toBe(true)
    expect(overlapsWaiting(form({ kind: 'TEMPORARY', from: '2026-12-01', to: '2026-12-19' }), waiting)).toBe(false)
    expect(overlapsWaiting(form({ kind: 'TEMPORARY', from: '2026-12-24', to: '2026-12-30' }), waiting)).toBe(true)
  })
  it('a start on or before today is in the past', () => {
    expect(startsInPast('2026-11-28', '2026-11-28')).toBe(true)
    expect(startsInPast('2026-11-29', '2026-11-28')).toBe(false)
  })
  it('the body: a normal roster has no end, reason or period; staffing and days come from the draft', () => {
    const draft: DutyDraftWeek = {
      days: [{ dayNo: 1, open24: true, stretches: [] }],
      staffing: { pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 0 },
      basedOnRosterId: null,
      hint: null,
    }
    expect(proposeBody(form({ to: '2026-12-09', reasonCode: 'SALES', note: '  ' }), 'P101', draft, ['P102'])).toEqual({
      storeCode: 'P101',
      kindCode: 'NORMAL',
      fromDate: '2026-12-01',
      toDate: null,
      reasonCode: null,
      reasonNote: null,
      periodId: null,
      pharmacistsDay: 2,
      hoursPerPharmacistDay: 8,
      pharmacistsFriday: 1,
      hoursPerPharmacistFriday: 6,
      overlapHours: 0,
      days: [{ dayNo: 1, open24: true, stretches: [] }],
      alsoForStores: ['P102'],
      note: null,
    })
  })
})
