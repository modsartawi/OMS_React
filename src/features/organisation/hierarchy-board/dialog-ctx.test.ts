import { describe, expect, it } from 'vitest'
import { buildTree, findNode } from './board-tree'
import { childLevel, holderAbove, parentChoices } from './dialog-ctx'
import { FIXTURE } from './test-render'

// Ticket 1002: the dialogs' lookups — the level a new position takes, who acts when a seat falls vacant, and where a
// position may move.

const roots = buildTree(FIXTURE)

describe('dialog lookups', () => {
  it('a position opens one level under its parent; nothing opens under a patch', () => {
    expect(childLevel('OPS_DIRECTOR')).toBe('OPS_DISTRICT')
    expect(childLevel('OPS_SENIOR')).toBe('OPS_SUPERVISOR')
    expect(childLevel('OPS_SUPERVISOR')).toBeNull()
    expect(childLevel('PRO_HEAD')).toBeNull()
  })

  it('the first holder up the chain acts; none above the top', () => {
    expect(holderAbove(roots, 'p-olaya')?.nameEn).toBe('Lina Saleh')
    expect(holderAbove(roots, 'p-director')).toBeNull()
  })

  it('a patch may move under another senior area, never its own parent', () => {
    expect(parentChoices(roots, findNode(roots, 'p-olaya')!)).toEqual([])
    expect(parentChoices(roots, findNode(roots, 'p-district')!)).toEqual([])
  })
})
