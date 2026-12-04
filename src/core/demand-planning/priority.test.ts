/**
 * oms 1036 (BackOffice 4739) — the priority line: when stock is short, a warehouse serves the order types in its own order
 * (`DemandPlanning:Release:<wh>:Priority`), urgent, opening, regular, then push by default. The release names the order it
 * used (`priority`, '' at parity); the Pushes page names the default.
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_PRIORITY, priorityTiers } from './priority'

describe('the priority line', () => {
  it('the default: pushes come last', () => {
    expect(DEFAULT_PRIORITY).toEqual(['Urgent', 'Opening', 'Regular', 'Push'])
    expect(DEFAULT_PRIORITY.at(-1)).toBe('Push')
  })

  it('a release’s own order, spaces after a comma allowed', () => {
    expect(priorityTiers('Urgent, Regular,Opening,Push')).toEqual(['Urgent', 'Regular', 'Opening', 'Push'])
  })

  it('none at parity or from a server before 4739: no line', () => {
    expect(priorityTiers('')).toEqual([])
    expect(priorityTiers(undefined)).toEqual([])
  })

  it('a word it does not know is dropped, never shown raw', () => {
    expect(priorityTiers('Urgent,Bogus,Push')).toEqual(['Urgent', 'Push'])
  })
})
