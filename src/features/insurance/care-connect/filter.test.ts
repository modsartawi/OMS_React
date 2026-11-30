/**
 * Ticket 4569 (BackOffice spec 4563) — the Care Connect list opens on the orders that need attention, its reason tiles
 * carry the server's counts, and its filters live in the URL and reach the door as 4568's query.
 */
import { describe, expect, it } from 'vitest'
import { activeTile, changeFilter, filtersFromParams, filtersToParams, listQuery, NO_FILTERS, PAGE_SIZE, periodProblem, fromMax, selectTile, tiles } from './filter'

const COUNTS = { needsAttention: 3, refuseGuard: 1, lineDiffers: 4, returnInProgress: 1, notInvoiced: 1, all: 212 }

describe('the tiles', () => {
  it('open on needs attention, in the prototype’s order, each with the server’s count', () => {
    expect(tiles(COUNTS, NO_FILTERS).map((t) => [t.id, t.count, t.on])).toEqual([
      ['attention', 3, true],
      ['REFUSE_GUARD', 1, false],
      ['NOT_INVOICED', 1, false],
      ['LINE_DIFFERS', 4, false],
      ['RETURN_IN_PROGRESS', 1, false],
      ['all', 212, false],
    ])
  })

  it('a count the server left out reads 0; a missing answer counts nothing', () => {
    expect(tiles({ needsAttention: 2 }, NO_FILTERS).map((t) => t.count)).toEqual([2, 0, 0, 0, 0, 0])
    expect(tiles(null, NO_FILTERS).every((t) => t.count === 0)).toBe(true)
  })

  it('a reason tile narrows the attention view to that reason; All lists every order; picking one starts at page 1', () => {
    const paged = { ...NO_FILTERS, page: 4, store: 'P077' }
    expect(selectTile(paged, 'REFUSE_GUARD')).toEqual({ ...NO_FILTERS, store: 'P077', reason: 'REFUSE_GUARD' })
    expect(selectTile(paged, 'all')).toEqual({ ...NO_FILTERS, store: 'P077', view: 'all' })
    expect(selectTile({ ...paged, reason: 'LINE_DIFFERS' }, 'attention')).toEqual({ ...NO_FILTERS, store: 'P077' })
  })

  it('exactly one tile is on', () => {
    for (const f of [NO_FILTERS, { ...NO_FILTERS, view: 'all' as const }, { ...NO_FILTERS, reason: 'NOT_INVOICED' as const }]) {
      expect(tiles(COUNTS, f).filter((t) => t.on).map((t) => t.id)).toEqual([activeTile(f)])
    }
  })
})

describe('the URL', () => {
  it('the default writes nothing', () => {
    expect(filtersToParams(NO_FILTERS).toString()).toBe('')
    expect(filtersFromParams(new URLSearchParams())).toEqual(NO_FILTERS)
  })

  it('round-trips every filter', () => {
    const f = { view: 'all' as const, reason: 'LINE_DIFFERS' as const, from: '2026-11-01', to: '2026-11-30', store: 'P077', status: 'HELD' as const, q: 'ERX-220931', page: 2 }
    expect(filtersFromParams(filtersToParams(f))).toEqual(f)
  })

  it('anything unknown reads as its default; a store is upper-cased', () => {
    const f = filtersFromParams(new URLSearchParams('view=x&reason=NOPE&from=2026-02-30&status=open&page=-1&store=p077'))
    expect(f).toEqual({ ...NO_FILTERS, store: 'P077' })
  })

  it('a filter change starts again at page 1', () => {
    expect(changeFilter({ ...NO_FILTERS, page: 3 }, { status: 'LANDED' })).toEqual({ ...NO_FILTERS, status: 'LANDED' })
  })
})

describe('the door’s query', () => {
  it('names 4568’s fields: the search as `search`, with the page size', () => {
    expect(listQuery({ ...NO_FILTERS, q: '0551234567', reason: 'REFUSE_GUARD', page: 2 })).toEqual({
      view: 'attention',
      reason: 'REFUSE_GUARD',
      from: '',
      to: '',
      store: '',
      status: '',
      search: '0551234567',
      page: 2,
      pageSize: PAGE_SIZE,
    })
  })

  it('dates that run backwards, or longer than 92 days, are not asked for', () => {
    expect(periodProblem({ from: '2026-11-30', to: '2026-11-01' })).toBe('reversed')
    expect(periodProblem({ from: '2026-08-01', to: '2026-11-30' })).toBe('tooLong')
    expect(periodProblem({ from: '2026-09-01', to: '2026-11-30' })).toBeNull()
    expect(periodProblem({ from: '', to: '2026-11-30' })).toBeNull()
  })

  it('a From with no To is checked against today, as the server reads a blank To (code review)', () => {
    const today = '2026-11-30'
    expect(periodProblem({ from: '2026-12-05', to: '' }, today)).toBe('reversed')
    expect(periodProblem({ from: '2026-08-01', to: '' }, today)).toBe('tooLong')
    expect(periodProblem({ from: '2026-09-01', to: '' }, today)).toBeNull()
    expect(periodProblem({ from: '', to: '' }, today)).toBeNull()
  })

  it('the From input reaches no later than the To, or today when To is blank', () => {
    expect(fromMax({ to: '2026-11-20' }, '2026-11-30')).toBe('2026-11-20')
    expect(fromMax({ to: '' }, '2026-11-30')).toBe('2026-11-30')
  })
})
