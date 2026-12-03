/**
 * Ticket 1012 (BackOffice spec 4649) — the search's criteria live in the URL (`?q=&from=&to=`), so a link reopens the same
 * search; an empty box does not search, and a range that runs backwards is not asked for.
 */
import { describe, expect, it } from 'vitest'
import { criteriaFromParams, criteriaToParams, isSameSearch, NO_CRITERIA, rangeProblem, searchQuery, type Criteria } from './filter'

describe('an empty box does not search', () => {
  it('blank or spaces only: no query', () => {
    expect(searchQuery(NO_CRITERIA)).toBeNull()
    expect(searchQuery({ q: '   ', from: '2026-11-01', to: '2026-11-30' })).toBeNull()
  })

  it('a value searches, trimmed, with the dates as given (blank ones the server’s to fill)', () => {
    expect(searchQuery({ q: ' PA-9 ', from: '', to: '' })).toEqual({ q: 'PA-9', from: '', to: '' })
    expect(searchQuery({ q: 'AUTH-7', from: '2026-11-01', to: '2026-11-30' })).toEqual({ q: 'AUTH-7', from: '2026-11-01', to: '2026-11-30' })
  })

  it('a range that runs backwards is not asked for; a one-sided range is fine', () => {
    const backwards = { q: 'AUTH-7', from: '2026-11-30', to: '2026-11-01' }
    expect(rangeProblem(backwards)).toBe('reversed')
    expect(searchQuery(backwards)).toBeNull()
    expect(rangeProblem({ from: '2026-11-01', to: '' })).toBeNull()
    expect(rangeProblem({ from: '', to: '2026-11-01' })).toBeNull()
  })
})

describe('the URL round-trips q/from/to', () => {
  it('nothing writes nothing, and nothing reads as nothing', () => {
    expect(criteriaToParams(NO_CRITERIA).toString()).toBe('')
    expect(criteriaFromParams(new URLSearchParams())).toEqual(NO_CRITERIA)
  })

  it('round-trips every criterion', () => {
    const c: Criteria = { q: '1012345678', from: '2026-09-01', to: '2026-11-30' }
    expect(criteriaToParams(c).toString()).toBe('q=1012345678&from=2026-09-01&to=2026-11-30')
    expect(criteriaFromParams(criteriaToParams(c))).toEqual(c)
  })

  it('a pasted link: the value is trimmed, a day the calendar does not have is dropped', () => {
    expect(criteriaFromParams(new URLSearchParams('q=%20PA-9%20&from=2026-02-30&to=nope'))).toEqual({ q: 'PA-9', from: '', to: '' })
  })
})

describe('Search with the same criteria searches again', () => {
  it('the same query (trimmed) is the same search; any change, or nothing, is not', () => {
    const asked = { q: 'AUTH-7', from: '2026-11-01', to: '' }
    expect(isSameSearch(searchQuery({ q: ' AUTH-7 ', from: '2026-11-01', to: '' }), asked)).toBe(true)
    expect(isSameSearch(searchQuery({ q: 'AUTH-7', from: '2026-11-02', to: '' }), asked)).toBe(false)
    expect(isSameSearch(searchQuery({ q: 'AUTH-8', from: '2026-11-01', to: '' }), asked)).toBe(false)
    expect(isSameSearch(null, asked)).toBe(false)
    expect(isSameSearch(searchQuery({ q: 'AUTH-7', from: '', to: '' }), null)).toBe(false)
  })
})
