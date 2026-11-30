/**
 * Ticket 4567 — a hand-over's age reads in its largest whole unit, and the case's read time is a local wall-clock string.
 */
import { describe, expect, it } from 'vitest'
import { ageParts, localStamp } from './words'

describe('the age', () => {
  it('minutes under an hour, hours under two days, then days', () => {
    expect([0, 59, 60, 125, 47 * 60 + 59, 48 * 60, 6 * 24 * 60 + 5].map(ageParts)).toEqual([
      { unit: 'minutes', count: 0 },
      { unit: 'minutes', count: 59 },
      { unit: 'hours', count: 1 },
      { unit: 'hours', count: 2 },
      { unit: 'hours', count: 47 },
      { unit: 'days', count: 2 },
      { unit: 'days', count: 6 },
    ])
  })

  it('a negative or missing age reads 0 minutes', () => {
    expect(ageParts(-5)).toEqual({ unit: 'minutes', count: 0 })
    expect(ageParts(Number.NaN)).toEqual({ unit: 'minutes', count: 0 })
  })
})

describe('the read time', () => {
  it('is the local wall clock, never UTC', () => {
    const d = new Date(2026, 10, 30, 0, 55, 7)
    expect(localStamp(d.getTime())).toBe('2026-11-30T00:55:07')
  })

  it('no instant reads blank', () => {
    expect(localStamp(0)).toBe('')
  })
})
