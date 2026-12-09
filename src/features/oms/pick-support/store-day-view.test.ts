/** The Store day tab's URL state and door params (spec 5019, BackOffice 5026; oms 1078). */
import { describe, expect, it } from 'vitest'
import { dayFromParams, dayQuery, dayToParams, localDay, withAsked } from './store-day-view'

const params = (qs: string) => new URLSearchParams(qs)

describe('localDay', () => {
  it('is the local calendar day, never the UTC one', () => {
    // 00:55 local on 9 Dec: a UTC reading would still say 8 Dec east of Greenwich.
    expect(localDay(new Date(2026, 11, 9, 0, 55))).toBe('2026-12-09')
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

describe('dayQuery', () => {
  const today = '2026-12-09'

  it('asks nothing without a store', () => {
    expect(dayQuery({ dayStore: '  ', date: '', source: '', state: '' }, today)).toBeNull()
  })

  it('a blank date is today, local', () => {
    expect(dayQuery({ dayStore: '1139', date: '', source: '', state: '' }, today)).toEqual({ store: '1139', date: '2026-12-09' })
  })

  it('sends the filters trimmed and upper-cased, and drops blank ones', () => {
    expect(dayQuery({ dayStore: ' 1139 ', date: '2026-12-01', source: ' wsft', state: 'voided ' }, today)).toEqual({
      store: '1139',
      date: '2026-12-01',
      source: 'WSFT',
      state: 'VOIDED',
    })
  })

  it('a date that is not yyyy-MM-dd reads as today rather than being sent', () => {
    expect(dayQuery({ dayStore: '1139', date: '09/12/2026', source: '', state: '' }, today)?.date).toBe('2026-12-09')
  })
})

describe('the store-day URL state', () => {
  it('round-trips, and writes no blank', () => {
    const q = dayFromParams(params('dayStore=1139&date=2026-12-01&source=WP&state=PUTBACK'))
    expect(q).toEqual({ dayStore: '1139', date: '2026-12-01', source: 'WP', state: 'PUTBACK' })
    expect(dayFromParams(dayToParams(q))).toEqual(q)
    expect(dayToParams({ dayStore: '', date: '', source: '', state: '' }).toString()).toBe('')
  })
})

describe('withAsked (review)', () => {
  it('an unlisted filter typed into the URL is offered upper-cased, as the select shows and the door sends it', () => {
    expect(withAsked(['OMS', 'WSFT'], 'wasl')).toEqual(['OMS', 'WSFT', 'WASL'])
  })

  it('a listed one in any case, or none, adds nothing', () => {
    expect(withAsked(['OMS', 'WSFT'], 'oms')).toEqual(['OMS', 'WSFT'])
    expect(withAsked(['OMS'], '')).toEqual(['OMS'])
  })
})
