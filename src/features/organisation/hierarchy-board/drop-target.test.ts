import { describe, expect, it } from 'vitest'
import { buildTree, findNode } from './board-tree'
import { canDrop, dropAction } from './drop-target'
import { FIXTURE } from './test-render'

// Ticket 1002 Proof: a store drag is accepted only on a patch; a person drag only on a seat slot (vacant → Seat,
// filled → Replace); the two never cross; a read-only board accepts nothing.

const roots = buildTree(FIXTURE)
const node = (id: string) => ({ kind: 'node' as const, node: findNode(roots, id)! })
const seat = (id: string) => ({ kind: 'seat' as const, position: findNode(roots, id)!.position })
const stores = (...storeCodes: string[]) => ({ kind: 'stores' as const, storeCodes })
const person = (personId: string) => ({ kind: 'person' as const, personId })

describe('DropTarget_OnlyAPatch', () => {
  it('stores drop on a patch node, and nowhere above patch level', () => {
    expect(dropAction(stores('P101'), node('p-malaz'), false)).toBe('move')
    for (const id of ['p-senior', 'p-district', 'p-director']) expect([id, canDrop(stores('P101'), node(id), false)]).toEqual([id, false])
  })

  it('a patch that already holds every dragged store is not a target; one that holds some is', () => {
    expect(canDrop(stores('P101', 'P102'), node('p-olaya'), false)).toBe(false)
    expect(canDrop(stores('P101', 'P201'), node('p-olaya'), false)).toBe(true)
  })

  it('an empty drag is accepted nowhere', () => {
    expect(canDrop(stores(), node('p-malaz'), false)).toBe(false)
  })

  it('a person drops on a seat slot: a vacant seat seats, a filled one replaces', () => {
    expect(dropAction(person('9'), seat('p-malaz'), false)).toBe('seat')
    expect(dropAction(person('9'), seat('p-olaya'), false)).toBe('replace')
  })

  it('the holder dropped on their own seat is no change', () => {
    expect(canDrop(person('4'), seat('p-olaya'), false)).toBe(false)
  })

  it('store drags and person drags never cross', () => {
    expect(canDrop(person('9'), node('p-malaz'), false)).toBe(false)
    expect(canDrop(stores('P101'), seat('p-malaz'), false)).toBe(false)
  })

  it('a read-only board (manager or viewer) accepts no drop at all', () => {
    expect(canDrop(stores('P101'), node('p-malaz'), true)).toBe(false)
    expect(canDrop(person('9'), seat('p-malaz'), true)).toBe(false)
  })
})
