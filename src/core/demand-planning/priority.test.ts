/**
 * oms 1036 (BackOffice 4739) — the priority line: when stock is short, a warehouse serves the order types in its own order
 * (`DemandPlanning:Release:<wh>:Priority`), urgent, opening, regular, then push by default. The release names the order it
 * used (`priority`, '' at parity); a push's preview and plan name the warehouse's order (`priority: string[]`), the default
 * when the server sends none.
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_PRIORITY, warehousePriority, priorityTiers } from './priority'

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

  it('🚩 a push names the warehouse’s own order (the server’s list), not the default', () => {
    expect(warehousePriority({ priority: ['Urgent', 'Push', 'Opening', 'Regular'] })).toBe('Urgent,Push,Opening,Regular')
  })

  it('a server that sends no order (before the field): the default', () => {
    expect(warehousePriority({})).toBe('Urgent,Opening,Regular,Push')
    expect(warehousePriority({ priority: null })).toBe('Urgent,Opening,Regular,Push')
  })

  it('an empty list is parity: no line', () => {
    expect(priorityTiers(warehousePriority({ priority: [] }))).toEqual([])
  })
})
