import { describe, expect, it } from 'vitest'
import { rejectBody, rejectCheck } from './reject'

describe('Reject_RequiresANote', () => {
  it('a blank note cannot be sent', () => {
    expect(rejectCheck('')).toEqual({ ready: false, problem: 'required' })
  })

  it('a note of spaces only is still blank', () => {
    expect(rejectCheck('   \n ')).toEqual({ ready: false, problem: 'required' })
  })

  it('any written note can be sent', () => {
    expect(rejectCheck('Staffing is short that week')).toEqual({ ready: true, problem: null })
  })

  it('the body carries the proposal and the trimmed note', () => {
    expect(rejectBody('p-1', '  too early  ')).toEqual({ proposalId: 'p-1', note: 'too early' })
  })
})
