/** The Serial conflicts tab's URL state and door params (spec 5019, BackOffice 5027; oms 1080). */
import { describe, expect, it } from 'vitest'
import { conflictsFromParams, conflictsQuery, conflictsToParams } from './conflicts-view'
import { pageFromParams, pageToParams } from './census-view'

describe('conflictsQuery', () => {
  it('a blank window asks for every waiver', () => {
    expect(conflictsQuery({ from: '', to: '' })).toEqual({ kind: 'ok', params: {} })
  })

  it('sends the days as typed, trimmed, and drops a malformed one rather than sending it', () => {
    expect(conflictsQuery({ from: ' 2026-12-01 ', to: '2026-12-07' })).toEqual({ kind: 'ok', params: { from: '2026-12-01', to: '2026-12-07' } })
    expect(conflictsQuery({ from: '01/12/2026', to: '2026-12-07' })).toEqual({ kind: 'ok', params: { to: '2026-12-07' } })
  })

  it('a window that ends before it starts is not asked (the server would refuse it PICK-00003)', () => {
    expect(conflictsQuery({ from: '2026-12-08', to: '2026-12-01' })).toEqual({ kind: 'reversed' })
  })
})

describe('the conflicts URL state', () => {
  it('round-trips, writes no blank, and lives in the page reading beside the other tabs', () => {
    const q = conflictsFromParams(new URLSearchParams('from=2026-12-01&to=2026-12-07'))
    expect(q).toEqual({ from: '2026-12-01', to: '2026-12-07' })
    expect(conflictsToParams({ from: '', to: '' }).toString()).toBe('')
    const page = pageFromParams(new URLSearchParams('tab=conflicts&from=2026-12-01&dayStore=1139'))
    expect(page).toMatchObject({ tab: 'conflicts', from: '2026-12-01', to: '', dayStore: '1139' })
    expect(pageToParams(page).toString()).toBe('tab=conflicts&dayStore=1139&from=2026-12-01')
  })
})
