import { describe, expect, it } from 'vitest'
import type { OrgBoard, OrgBoardPosition } from '@/core/organisation/board'
import { patchGroups, storeContext } from './store-list'

const pos = (positionId: string, levelCode: string, parentPositionId: string | null, stores: string[] = [], yours = false): OrgBoardPosition => ({
  positionId,
  parentPositionId,
  levelCode,
  levelRank: 1,
  nameEn: `${positionId} EN`,
  nameAr: `${positionId} AR`,
  holder: null,
  vacant: true,
  acting: null,
  storeCount: stores.length,
  stores: stores.map((storeCode) => ({ storeCode, nameEn: `Pharmacy ${storeCode}`, closed: false, plannedMove: null, yours })),
  deputies: [],
  yours,
})

const board: OrgBoard = {
  day: '2026-11-28T00:00:00',
  readOnly: true,
  positions: [
    pos('DIR', 'OPS_DIRECTOR', null),
    pos('SEN', 'OPS_SENIOR', 'DIR'),
    pos('PA', 'OPS_SUPERVISOR', 'SEN', ['P101', 'P102'], true),
    pos('PB', 'OPS_SUPERVISOR', 'SEN', ['P201']),
    pos('PC', 'OPS_SUPERVISOR', 'SEN', []),
  ],
}

describe('store list grouped by patch', () => {
  it('lists each patch holding stores, in board order, with "yours"', () => {
    const groups = patchGroups(board)
    expect(groups.map((g) => [g.positionId, g.yours, g.stores.map((s) => s.storeCode)])).toEqual([
      ['PA', true, ['P101', 'P102']],
      ['PB', false, ['P201']],
    ])
  })

  it('a search narrows by code or name and drops an emptied patch', () => {
    expect(patchGroups(board, 'p20').map((g) => g.positionId)).toEqual(['PB'])
    expect(patchGroups(board, 'pharmacy p102').flatMap((g) => g.stores.map((s) => s.storeCode))).toEqual(['P102'])
    expect(patchGroups(undefined)).toEqual([])
  })

  it('finds a store, its patch and the chain above, nearest first', () => {
    const ctx = storeContext(board, 'P201')
    expect([ctx?.patch.positionId, ctx?.above.map((p) => p.positionId)]).toEqual(['PB', ['SEN', 'DIR']])
    expect(storeContext(board, 'NOPE')).toBeNull()
  })
})
