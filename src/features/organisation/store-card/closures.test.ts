/**
 * BackOffice spec 4682, ticket 4690: the store's temporary closures on its card - the periods listed newest first with their
 * state (an open-ended one says so), the editor's form (from, to inclusive or empty, reason) that refuses a period ending
 * before it starts or sharing a day with another, and a viewer who reads the list with no controls, in English and Arabic.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ClosuresView } from './ClosuresPanel'
import { closureProblem, type StoreClosurePeriod, type StoreClosuresView } from './closures-api'
import { drawCard } from './test-render'

const noop = () => {}
const period = (extra: Partial<StoreClosurePeriod>): StoreClosurePeriod => ({
  storeClosurePeriodId: 'P1',
  fromDate: '2026-12-10T00:00:00',
  toDate: '2026-12-12T00:00:00',
  reason: 'Renovation',
  enteredBy: 'editor1',
  enteredTime: '2026-12-01T09:30:00',
  state: 'PAST',
  ...extra,
})
const closures = (extra: Partial<StoreClosuresView> = {}): StoreClosuresView => ({
  storeCode: 'S101',
  temporarilyClosed: true,
  periods: [
    period({ storeClosurePeriodId: 'P3', fromDate: '2027-02-01T00:00:00', toDate: null, reason: 'Mall works', state: 'PLANNED' }),
    period({ storeClosurePeriodId: 'P2', fromDate: '2026-12-20T00:00:00', toDate: '2026-12-31T00:00:00', reason: 'Flood', state: 'CURRENT' }),
    period({}),
  ],
  ...extra,
})
const draw = (canEdit: boolean, extra: Partial<StoreClosuresView> = {}, lng: 'en' | 'ar' = 'en') =>
  drawCard(createElement(ClosuresView, { closures: closures(extra), canEdit, busy: false, onSave: noop, onDelete: noop }), lng)

describe('closure periods list and form', () => {
  it('lists every period with its days and state; an open-ended one has no end', () => {
    const html = draw(false)
    expect(html).toContain('data-temporarily-closed="true"')
    expect(html).toContain('Temporarily closed today')
    expect(html.match(/data-closure-period=/g)).toHaveLength(3)
    expect(html).toContain('2026-12-20')
    expect(html).toContain('2026-12-31')
    expect(html).toContain('Flood')
    expect(html).toContain('data-closure-state="CURRENT"')
    expect(html).toContain('data-closure-state="PLANNED"')
    expect(html).toContain('No end yet')
    expect(draw(false, { periods: [], temporarilyClosed: false })).toContain('No temporary closure.')
  })

  it('gives the editor the form and the row actions, a viewer none', () => {
    const editor = draw(true)
    expect(editor).toContain('data-closure-from')
    expect(editor).toContain('data-closure-to')
    expect(editor).toContain('data-closure-reason')
    expect(editor).toContain('data-closure-save')
    expect(editor).toContain('data-closure-edit')
    expect(editor).toContain('data-closure-delete')
    const viewer = draw(false)
    expect(viewer).not.toContain('data-closure-save')
    expect(viewer).not.toContain('data-closure-from')
    expect(viewer).not.toContain('data-closure-delete')
  })

  it('refuses a period with no start, one ending before it starts, and one sharing a day with another', () => {
    const periods = closures().periods
    const draft = (fromDate: string, toDate: string, id?: string) => ({ storeClosurePeriodId: id, fromDate, toDate, reason: '' })
    expect(closureProblem(periods, draft('', ''))).toBe('fromRequired')
    expect(closureProblem(periods, draft('2027-01-10', '2027-01-09'))).toBe('endsBeforeStart')
    expect(closureProblem(periods, draft('2026-12-31', '2027-01-05'))).toBe('overlap') // P2's last day
    expect(closureProblem(periods, draft('2026-12-01', '2026-12-10'))).toBe('overlap') // P1's first day
    expect(closureProblem(periods, draft('2027-03-01', '2027-03-02'))).toBe('overlap') // after the open-ended P3
    expect(closureProblem(periods, draft('2027-01-01', ''))).toBe('overlap') // open-ended into P3
    expect(closureProblem(periods, draft('2027-01-01', '2027-01-31'))).toBeNull() // between P2 and P3
    expect(closureProblem(periods, draft('2026-12-20', '2027-01-15', 'P2'))).toBeNull() // a period never clashes with itself
  })

  it('draws in Arabic', () => {
    const html = draw(true, {}, 'ar')
    expect(html).toContain('مغلق مؤقتاً اليوم')
    expect(html).toContain('بلا تاريخ انتهاء')
  })
})
