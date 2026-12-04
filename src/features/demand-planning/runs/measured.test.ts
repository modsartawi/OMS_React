// oms 1039 (BackOffice 4753): the Proposals page's measured tab, and the dead-stock switch. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { deadStockOff, measureProblem, percent, soldBeyond } from './measured'

describe('the dead-stock tab says switched off', () => {
  it('when the day says the case is off, or the read is absent (404)', () => {
    expect(deadStockOff({ deadStock: false }, null)).toBe(true)
    expect(deadStockOff(undefined, new ApiError('unknown', 'Not Found', 404))).toBe(true)
  })

  it('not when the case is on with no trips, nor from a server that does not say (an older build)', () => {
    expect(deadStockOff({ deadStock: true }, null)).toBe(false)
    expect(deadStockOff({}, null)).toBe(false)
    expect(deadStockOff(undefined, null)).toBe(false)
    expect(deadStockOff(undefined, new ApiError('server', 'boom', 500))).toBe(false)
  })
})

describe('a share', () => {
  it('is a whole percentage', () => {
    // Finding 9: the sign is part of the value, so the whole of it sits in one isolate.
    expect(percent(0.6)).toBe('60%')
    expect(percent(0.2549)).toBe('25%')
    expect(percent(1)).toBe('100%')
    expect(percent(0)).toBe('0%')
  })
})

describe("the measure week's problem", () => {
  it('is said when the week failed, or waits with an error (the analytics could not be read)', () => {
    expect(measureProblem({ status: 'failed', error: 'boom' })).toBe('boom')
    expect(measureProblem({ status: 'failed', error: '' })).toBe('failed')
    expect(measureProblem({ status: 'waiting', error: 'The analytics sales of T47R could not be read' })).toBe(
      'The analytics sales of T47R could not be read',
    )
  })

  it('is nothing while it runs, is done, or waits cleanly', () => {
    expect(measureProblem({ status: 'done', error: '' })).toBe('')
    expect(measureProblem({ status: 'running', error: '' })).toBe('')
    expect(measureProblem({ status: 'waiting', error: '' })).toBe('')
  })
})

describe('a line that sold more than it received', () => {
  it('is marked, since its share is capped at the whole line', () => {
    expect(soldBeyond({ receivedQty: 5, soldQty: 9 })).toBe(true)
    expect(soldBeyond({ receivedQty: 5, soldQty: 5 })).toBe(false)
    expect(soldBeyond({ receivedQty: 0, soldQty: 0 })).toBe(false)
  })
})
