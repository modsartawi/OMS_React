import { describe, expect, it } from 'vitest'
import { previewOverlay, WAITING_SOURCE } from './preview-overlay'
import type { DutyCalendar, DutyCalendarDay, DutyDay, DutyWaitingProposal } from './wire'

const st = (openMinute: number, closeMinute: number) => ({ openMinute, closeMinute, closesNextDay: false, endMinute: closeMinute })

// Sunday 2026-12-06 … Saturday 2026-12-12; the normal roster R1 (from 2026-01-01) gives 09:00-21:00 every day.
const day = (date: string, dayNo: number): DutyCalendarDay => ({
  date: `${date}T00:00:00`,
  dayNo,
  rosterId: 'R1',
  kindCode: 'NORMAL',
  colour: 0,
  open24: false,
  stretches: [st(540, 1260)],
})
const calendar: DutyCalendar = {
  storeCode: 'P101',
  rosters: [{ rosterId: 'R1', kindCode: 'NORMAL', sourceCode: 'SEED', fromDate: '2026-01-01T00:00:00', toDate: '2999-12-31T00:00:00', colour: 0 }],
  weeks: [
    {
      sunday: '2026-12-06T00:00:00',
      days: ['06', '07', '08', '09', '10', '11', '12'].map((d, i) => day(`2026-12-${d}`, i + 1)),
    },
  ],
}

const waiting = (over: Partial<DutyWaitingProposal>, days: DutyDay[]): DutyWaitingProposal => ({
  proposalId: 'W1',
  storeCode: 'P101',
  kindCode: 'TEMPORARY',
  fromDate: '2026-12-08T00:00:00',
  toDate: '2026-12-09T00:00:00',
  reasonCode: 'STAFFING',
  proposedBy: 'u',
  note: '',
  addedTime: '2026-12-01T00:00:00',
  step: null,
  overlapsProposalIds: [],
  days,
  ...over,
})

const allWeek = (open24 = false): DutyDay[] =>
  [1, 2, 3, 4, 5, 6, 7].map((dayNo) => ({ dayNo, open24, stretches: open24 ? [] : [st(600, 1200)] }))

describe('PreviewToggle_OverlaysWaiting', () => {
  it('with nothing waiting the calendar is unchanged', () => {
    expect(previewOverlay(calendar, [])).toEqual(calendar)
  })

  it('draws a waiting proposal on the days it covers, as if approved, and only those', () => {
    const out = previewOverlay(calendar, [waiting({}, allWeek())])
    const byDate = out.weeks[0].days.map((d) => [d.date.slice(0, 10), d.rosterId, d.stretches[0]?.openMinute])
    expect(byDate).toEqual([
      ['2026-12-06', 'R1', 540],
      ['2026-12-07', 'R1', 540],
      ['2026-12-08', 'W1', 600],
      ['2026-12-09', 'W1', 600],
      ['2026-12-10', 'R1', 540],
      ['2026-12-11', 'R1', 540],
      ['2026-12-12', 'R1', 540],
    ])
  })

  it('adds the waiting proposal to the legend as a waiting source, and points its days at it', () => {
    const out = previewOverlay(calendar, [waiting({}, allWeek())])
    expect(out.rosters[1]).toMatchObject({ rosterId: 'W1', kindCode: 'TEMPORARY', sourceCode: WAITING_SOURCE, colour: 1 })
    expect(out.weeks[0].days[2]).toMatchObject({ kindCode: 'TEMPORARY', colour: 1 })
  })

  it('a weekday the proposal leaves out is drawn closed', () => {
    const out = previewOverlay(calendar, [waiting({}, [{ dayNo: 3, open24: false, stretches: [st(600, 1200)] }])])
    expect(out.weeks[0].days[3]).toMatchObject({ rosterId: 'W1', open24: false, stretches: [] })
  })

  it('a roster in force that started later still wins over a waiting proposal that started earlier', () => {
    const later: DutyCalendar = {
      ...calendar,
      rosters: [{ ...calendar.rosters[0], kindCode: 'TEMPORARY', fromDate: '2026-12-07T00:00:00' }],
      // R1 starts on Monday, so Sunday has no roster in force.
      weeks: [{ ...calendar.weeks[0], days: calendar.weeks[0].days.map((d, i) => (i === 0 ? { ...d, rosterId: '', colour: -1 } : d)) }],
    }
    const out = previewOverlay(later, [waiting({ kindCode: 'NORMAL', fromDate: '2026-12-01T00:00:00', toDate: '2999-12-31T00:00:00' }, allWeek())])
    expect(out.weeks[0].days.map((d) => d.rosterId)).toEqual(['W1', 'R1', 'R1', 'R1', 'R1', 'R1', 'R1'])
  })

  it('on the same start the shorter span wins; on the same span the waiting one wins', () => {
    const a = waiting({ proposalId: 'A', fromDate: '2026-12-08T00:00:00', toDate: '2026-12-12T00:00:00' }, allWeek(true))
    const b = waiting({ proposalId: 'B', fromDate: '2026-12-08T00:00:00', toDate: '2026-12-09T00:00:00' }, allWeek())
    const out = previewOverlay(calendar, [a, b])
    expect(out.weeks[0].days.map((d) => d.rosterId)).toEqual(['R1', 'R1', 'B', 'B', 'A', 'A', 'A'])

    const sameStart: DutyCalendar = { ...calendar, rosters: [{ ...calendar.rosters[0], fromDate: '2026-12-08T00:00:00', toDate: '2026-12-09T00:00:00' }] }
    const tie = previewOverlay(sameStart, [b])
    expect(tie.weeks[0].days[2].rosterId).toBe('B')
  })

  it('a day with no roster takes the waiting proposal that covers it', () => {
    const empty: DutyCalendar = {
      ...calendar,
      rosters: [],
      weeks: [{ ...calendar.weeks[0], days: calendar.weeks[0].days.map((d) => ({ ...d, rosterId: '', kindCode: '', colour: -1, stretches: [] })) }],
    }
    const out = previewOverlay(empty, [waiting({}, allWeek())])
    expect(out.weeks[0].days.map((d) => d.colour)).toEqual([-1, -1, 0, 0, -1, -1, -1])
  })
})
