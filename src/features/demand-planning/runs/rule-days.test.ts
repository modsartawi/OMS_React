import { describe, expect, it } from 'vitest'
import { OPEN_END, SINCE_ALWAYS, sinceDay, untilDay } from './rule-days'

// The rules' two sentinel days (BackOffice 4726 `DpRule`): an imported rule starts `1900-01-01` ("since always") and a rule
// with no end ends `9999-12-31`. Every masters page reads them through these two, so none spells them itself.
describe('sinceDay / untilDay — a rule period with its sentinels read as "since always" and "no end"', () => {
  it('the sentinels are the server\'s', () => {
    expect(SINCE_ALWAYS).toBe('1900-01-01')
    expect(OPEN_END).toBe('9999-12-31')
  })

  it('a real day is its yyyy-MM-dd', () => {
    expect(sinceDay('2026-12-01T00:00:00')).toBe('2026-12-01')
    expect(untilDay('2026-12-31T00:00:00')).toBe('2026-12-31')
    expect(untilDay('2026-12-31')).toBe('2026-12-31')
  })

  it('since always is blank, and so is any day at or before it', () => {
    expect(sinceDay('1900-01-01T00:00:00')).toBe('')
    expect(sinceDay('1753-01-01T00:00:00')).toBe('')
    expect(sinceDay('')).toBe('')
    expect(sinceDay('0001-01-01T00:00:00')).toBe('')
  })

  it('no end is blank, whatever the time on it', () => {
    expect(untilDay('9999-12-31T00:00:00')).toBe('')
    expect(untilDay('9999-12-31T23:59:59.997')).toBe('')
    expect(untilDay('')).toBe('')
  })
})
