import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { lookupState } from './lookup'

const down = new ApiError('business', 'down', 400, [{ errorCode: 'WSF-INQ-02', errorMessage: 'down', internalErrorCode: '' }])

describe('lookupState', () => {
  // Review O8: a Search after a failure re-asks; while it is on its way the page says "reading", not the old failure.
  it('a refetch after an error reads as reading', () => {
    expect(lookupState('R1', { status: 'error', error: down, isFetching: false })).toEqual({ kind: 'serviceDown' })
    expect(lookupState('R1', { status: 'error', error: down, isFetching: true })).toEqual({ kind: 'reading' })
  })
})
