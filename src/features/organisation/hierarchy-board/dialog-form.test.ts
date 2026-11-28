import { describe, expect, it } from 'vitest'
import { coverEndProblem, datedBody, datedProblems, latinNameProblem, whenLine } from './dialog-form'

// Ticket 1002 Proof: every action dialog shares one form. A past date needs a note (`OrgPastDateNeedsNote`); an English
// name is Latin and at most 30 characters (`S/OrganisationService.cs:113,559-567`); a cover's end is required and not
// before its start. The "when" line says in force / planned / past-dated.

const TODAY = '2026-11-28'

describe('Dialog_PastDateNeedsANote_LatinAnd30', () => {
  it('the when line: today is in force, a later day is planned, an earlier day is past-dated; blank means today', () => {
    expect(whenLine('2026-11-28', TODAY)).toBe('today')
    expect(whenLine('2026-12-01', TODAY)).toBe('planned')
    expect(whenLine('2026-11-27', TODAY)).toBe('past')
    expect(whenLine('', TODAY)).toBe('today')
  })

  it('a past date needs a note; today and a planned day do not; blanks do not count as a note', () => {
    expect(datedProblems({ date: '2026-11-01', reasonCode: '', note: '' }, TODAY).note).toBe('required')
    expect(datedProblems({ date: '2026-11-01', reasonCode: '', note: '   ' }, TODAY).note).toBe('required')
    expect(datedProblems({ date: '2026-11-01', reasonCode: '', note: 'Typed late' }, TODAY).note).toBeNull()
    expect(datedProblems({ date: TODAY, reasonCode: '', note: '' }, TODAY).note).toBeNull()
    expect(datedProblems({ date: '2027-01-01', reasonCode: '', note: '' }, TODAY).note).toBeNull()
  })

  it('an English name is required, Latin, and at most 30 characters', () => {
    expect(latinNameProblem('')).toBe('required')
    expect(latinNameProblem('   ')).toBe('required')
    expect(latinNameProblem('Olaya North')).toBeNull()
    expect(latinNameProblem("O'Neil & Sons (East) 2/3_a-b.")).toBeNull()
    expect(latinNameProblem('العليا')).toBe('notLatin')
    expect(latinNameProblem('Café')).toBe('notLatin')
    expect(latinNameProblem('A'.repeat(30))).toBeNull()
    expect(latinNameProblem('A'.repeat(31))).toBe('tooLong')
    // Surrounding blanks are not counted (the server trims).
    expect(latinNameProblem(` ${'A'.repeat(30)} `)).toBeNull()
  })

  it('a cover needs an end, not before its start (both days included)', () => {
    expect(coverEndProblem('2026-11-28', '')).toBe('endRequired')
    expect(coverEndProblem('2026-11-28', '2026-11-27')).toBe('endBeforeStart')
    expect(coverEndProblem('2026-11-28', '2026-11-28')).toBeNull()
    // A blank start is today.
    expect(coverEndProblem('', '2026-11-27', TODAY)).toBe('endBeforeStart')
  })

  it('the dated body: the date as yyyy-MM-dd (null for blank = today), a trimmed note and reason, blanks as null', () => {
    expect(datedBody({ date: '2026-12-01', reasonCode: 'REORG', note: '  moving east ' })).toEqual({
      effectiveDate: '2026-12-01',
      reasonCode: 'REORG',
      note: 'moving east',
    })
    expect(datedBody({ date: '', reasonCode: '', note: '' })).toEqual({ effectiveDate: null, reasonCode: null, note: null })
  })
})
