/**
 * Ticket 1013 (BackOffice spec 4695) — the search's criteria live in the URL (`?q=&store=&from=&to=`): read, written back
 * and turned into the door's query. An empty box does not search; a reversed range is not asked for (the door refuses it).
 */
import { describe, expect, it } from 'vitest'
import { criteriaFromParams, criteriaToParams, isSameSearch, rangeProblem, searchQuery } from './filter'

const read = (qs: string) => criteriaFromParams(new URLSearchParams(qs))

describe('the URL round-trips q, store, from and to', () => {
  it('reads all four and writes them back in the same form', () => {
    const c = read('q=0551234567&store=1208&from=2026-11-01&to=2026-11-30')
    expect(c).toEqual({ q: '0551234567', store: '1208', from: '2026-11-01', to: '2026-11-30' })
    expect(criteriaToParams(c).toString()).toBe('q=0551234567&store=1208&from=2026-11-01&to=2026-11-30')
  })

  it('trims the box and the store, upper-cases the store, and drops blanks from the address', () => {
    const c = read('q=%20%201208-0003-104417%20&store=%20p001%20')
    expect(c).toEqual({ q: '1208-0003-104417', store: 'P001', from: '', to: '' })
    expect(criteriaToParams({ q: '', store: '', from: '', to: '' }).toString()).toBe('')
  })

  it('keeps only a day the calendar has', () => {
    expect(read('q=x&from=2026-02-30&to=26-11-01')).toMatchObject({ from: '', to: '' })
    expect(read('q=x&from=2026-02-28')).toMatchObject({ from: '2026-02-28' })
  })
})

describe('what is asked of the door', () => {
  it('an empty box does not search, whatever else is set', () => {
    expect(searchQuery({ q: '', store: '1208', from: '2026-11-01', to: '' })).toBeNull()
    expect(searchQuery({ q: '   ', store: '', from: '', to: '' })).toBeNull()
  })

  it('a box searches, with the store and the days as set', () => {
    expect(searchQuery({ q: 'INV1208-2026-104417', store: '1208', from: '', to: '2026-12-04' })).toEqual({ q: 'INV1208-2026-104417', store: '1208', from: '', to: '2026-12-04' })
  })

  it('a range that runs backwards is not asked for; a one-sided range is fine', () => {
    expect(rangeProblem({ from: '2026-12-04', to: '2026-12-01' })).toBe('reversed')
    expect(searchQuery({ q: 'x', store: '', from: '2026-12-04', to: '2026-12-01' })).toBeNull()
    expect(rangeProblem({ from: '2026-12-04', to: '' })).toBeNull()
  })

  it('the same search is recognised, so Search asks the door again rather than silently doing nothing', () => {
    const a = { q: 'x', store: '1208', from: '', to: '' }
    expect(isSameSearch(a, { ...a })).toBe(true)
    expect(isSameSearch(a, { ...a, store: '' })).toBe(false)
    expect(isSameSearch(null, a)).toBe(false)
  })
})
