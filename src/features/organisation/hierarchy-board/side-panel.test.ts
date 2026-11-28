import { describe, expect, it } from 'vitest'
import { boardQueryFromParams, boardQueryToParams } from './board-url'
import { lineChoices, lineRows, marksByOpsPosition } from './line-view'
import { openSideTab, sideTabsFor } from './side-tabs'
import type { OrgLineBoard, OrgLinePosition } from './wire'

// Ticket 1001: the side panel's tabs by mode, and the line switcher's model (OPX / Pro, BackOffice 4471).

describe('the side panel shows the editor five tabs and a manager two', () => {
  it('editor: Unplaced, Holder has left, Seated without a login, Planned, People — in that order', () => {
    expect(sideTabsFor(false)).toEqual(['unplaced', 'holderLeft', 'noLogin', 'planned', 'people'])
  })
  it('manager or viewer: Planned and People only', () => {
    expect(sideTabsFor(true)).toEqual(['planned', 'people'])
  })
  it('a tab not visible to the viewer falls back to the first visible one', () => {
    expect(openSideTab('unplaced', sideTabsFor(true))).toBe('planned')
    expect(openSideTab('people', sideTabsFor(true))).toBe('people')
    expect(openSideTab(null, sideTabsFor(false))).toBe('unplaced')
  })
})

const lp = (positionId: string, parentPositionId: string | null, levelRank: number, nameEn: string): OrgLinePosition => ({
  positionId, parentPositionId, levelCode: 'OPX', levelRank, nameEn, nameAr: '', holder: null, vacant: true, acting: null, attachments: [], reachCount: 0,
})

const board: OrgLineBoard = {
  day: '2026-11-28',
  lines: [
    { lineCode: 'OPX', positions: [lp('x2', 'x1', 2, 'OPX West'), lp('x1', null, 1, 'OPX Head'), lp('x3', 'x1', 2, 'OPX East')] },
    { lineCode: 'PRO', positions: [] },
  ],
  marks: [
    { opsPositionId: 'p-olaya', lineCode: 'OPX', positionId: 'x2', positionNameEn: 'OPX West' },
    { opsPositionId: 'p-olaya', lineCode: 'OPX', positionId: 'x3', positionNameEn: 'OPX East' },
    { opsPositionId: 'p-olaya', lineCode: 'PRO', positionId: 'r1', positionNameEn: 'Pro 1' },
  ],
}

describe('the line switcher', () => {
  it('offers Operations, then each line the server lists', () => {
    expect(lineChoices(board)).toEqual(['OPS', 'OPX', 'PRO'])
    expect(lineChoices(undefined)).toEqual(['OPS'])
  })
  it("draws a line's positions top-down with their depth", () => {
    expect(lineRows(board.lines[0]).map((r) => [r.position.positionId, r.depth])).toEqual([['x1', 0], ['x3', 1], ['x2', 1]])
  })
  it('marks an OPS position once per line that reaches it', () => {
    expect(marksByOpsPosition(board).get('p-olaya')).toEqual(['OPX', 'PRO'])
  })
})

describe('the board URL', () => {
  it('reads day, focus and line, dropping a malformed day, and writes back only what differs from the default', () => {
    expect(boardQueryFromParams(new URLSearchParams('day=2026-12-01&focus=p-olaya&line=OPX'))).toEqual({ day: '2026-12-01', focus: 'p-olaya', line: 'OPX' })
    expect(boardQueryFromParams(new URLSearchParams('day=tomorrow'))).toEqual({ day: null, focus: null, line: 'OPS' })
    expect(boardQueryToParams({ day: null, focus: 'p-olaya', line: 'OPS' }).toString()).toBe('focus=p-olaya')
  })
})
