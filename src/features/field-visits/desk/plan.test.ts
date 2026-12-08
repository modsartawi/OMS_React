/**
 * oms 1062 (BackOffice spec 4966 / 4971) — the month plan as a calendar: each day says, in words as well as colour, what
 * was planned and visited, planned and not visited, planned ahead, and visited without a plan; the month's weeks; the
 * copy's left-out rows in words; which rows the visitor may take out.
 */
import { describe, expect, it } from 'vitest'
import type { FvPlanDone } from '@/core/models/field-visits'
import en from '@/locales/en/field-visits.json'
import ar from '@/locales/ar/field-visits.json'
import { canRemovePlan, copyReasonKey, monthWeeks, PLAN_STATUS_SEV, planDays, planTotals, shiftMonth, type PlanStatus } from './plan'

const row = (day: string, store: string, planId: string, visitId = '') => ({ day: `${day}T00:00:00`, store, planId, visitId })
const done: FvPlanDone = {
  visitor: 'sup1',
  month: '2026-12',
  planned: 4,
  done: [row('2026-12-01', 'P101', 'PL1', 'V1')],
  notVisited: [row('2026-12-02', 'P205', 'PL2')],
  ahead: [row('2026-12-20', 'P300', 'PL3'), row('2026-12-20', 'P150', 'PL4')],
  unplanned: [row('2026-12-02', 'P777', '', 'V9')],
}

describe('a plan day', () => {
  it('🚩 shows planned, visited and unplanned, each with its own word and its own colour', () => {
    const days = planDays(done)
    expect(days['2026-12-01']).toEqual([{ store: 'P101', status: 'visited', planId: 'PL1', visitId: 'V1' }])
    expect(days['2026-12-02'].map((e) => [e.store, e.status])).toEqual([
      ['P205', 'missed'],
      ['P777', 'unplanned'],
    ])
    // Ahead: by store code within the day.
    expect(days['2026-12-20'].map((e) => [e.store, e.status])).toEqual([
      ['P150', 'planned'],
      ['P300', 'planned'],
    ])
    const statuses: PlanStatus[] = ['visited', 'missed', 'planned', 'unplanned']
    // Colour is never alone: four distinct colours AND four distinct words, in both languages.
    expect(new Set(statuses.map((s) => PLAN_STATUS_SEV[s])).size).toBe(4)
    for (const words of [en.plan.status, ar.plan.status]) {
      expect(statuses.every((s) => typeof words[s] === 'string' && words[s].trim() !== '')).toBe(true)
      expect(new Set(statuses.map((s) => words[s])).size).toBe(4)
    }
  })

  it('the month in numbers: planned, visited, missed, ahead, and unplanned apart', () => {
    expect(planTotals(done)).toEqual({ planned: 4, visited: 1, missed: 1, ahead: 2, unplanned: 1 })
  })

  it('only the visitor’s own planned row of today or later can be taken out', () => {
    const [first] = planDays(done)['2026-12-20']
    expect(canRemovePlan(first, true)).toBe(true)
    expect(canRemovePlan(first, false)).toBe(false)
    expect(canRemovePlan(planDays(done)['2026-12-01'][0], true)).toBe(false)
    expect(canRemovePlan(planDays(done)['2026-12-02'][1], true)).toBe(false)
  })
})

describe('the month', () => {
  it('weeks from Sunday; days outside the month are blank', () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthWeeks('2026-12')
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(weeks.at(-1)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null])
    expect(weeks).toHaveLength(5)
  })

  it('a month before and after, across the year', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})

describe('the copy from last month', () => {
  it('says why a row was left out, in words; an unknown reason reads as other', () => {
    for (const r of ['NO_TWIN', 'PAST', 'LEVEL', 'STORE', 'AREA']) expect(copyReasonKey(r)).toBe(`plan.copy.reason.${r}`)
    expect(copyReasonKey('X')).toBe('plan.copy.reason.other')
  })
})
