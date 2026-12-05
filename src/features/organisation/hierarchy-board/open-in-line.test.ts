import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import EmptyTreeStart from './EmptyTreeStart'
import LineView from './LineView'
import { BoardActionsContext, type BoardActions, type BoardDialog } from './board-actions'
import { buildTree } from './board-tree'
import { lineChildLevel, lineTopLevel, openInLineBody, seedStillPossible } from './dialog-ctx'
import { drawBoard, FIXTURE } from './test-render'
import type { OrgLinePosition, OrgLineView } from './wire'

// Ticket 1041: an editor opens a line's top position (an empty Operations tree, OPX, Pro) and positions under the OPX
// rows. The server opens a rank-1 level with no parent and needs a parent one level above below that.

const actions = (readOnly: boolean, opened: BoardDialog[] = []): BoardActions => ({
  readOnly,
  selection: { storeCodes: [] } as unknown as BoardActions['selection'],
  select: () => {},
  drag: null,
  setDrag: () => {},
  open: (d) => opened.push(d),
})

const withActions = (a: BoardActions | null, el: ReturnType<typeof createElement>) =>
  drawBoard(createElement(BoardActionsContext.Provider, { value: a }, el))

const linePosition = (p: Partial<OrgLinePosition> & Pick<OrgLinePosition, 'positionId' | 'levelCode' | 'levelRank' | 'nameEn'>): OrgLinePosition => ({
  parentPositionId: null,
  nameAr: `${p.nameEn} AR`,
  holder: null,
  vacant: true,
  acting: null,
  attachments: [],
  reachCount: 0,
  ...p,
})

const OPX: OrgLineView = {
  lineCode: 'OPX',
  positions: [
    linePosition({ positionId: 'x-reg', levelCode: 'OPX_REGIONAL', levelRank: 1, nameEn: 'Central' }),
    linePosition({ positionId: 'x-sen', parentPositionId: 'x-reg', levelCode: 'OPX_SENIOR', levelRank: 2, nameEn: 'Riyadh' }),
    linePosition({ positionId: 'x-sup', parentPositionId: 'x-sen', levelCode: 'OPX_SUPERVISOR', levelRank: 3, nameEn: 'Olaya' }),
  ],
}
const PRO: OrgLineView = { lineCode: 'PRO', positions: [linePosition({ positionId: 'p-1', levelCode: 'PRO_SUPERVISOR', levelRank: 1, nameEn: 'Projects' })] }

const tag = (html: string, attr: string) => html.match(new RegExp(`<button[^>]*${attr}[^>]*>`))?.[0]

describe('LineLevels_TopAndChild', () => {
  it('each line opens its rank-1 level at the top', () => {
    expect([lineTopLevel('OPS'), lineTopLevel('OPX'), lineTopLevel('PRO'), lineTopLevel('XYZ')]).toEqual(['OPS_DIRECTOR', 'OPX_REGIONAL', 'PRO_SUPERVISOR', null])
  })

  it('the level under each, none under a patch, an OPX supervisor or a Pro supervisor', () => {
    expect(lineChildLevel('OPS_SENIOR')).toBe('OPS_SUPERVISOR')
    expect(lineChildLevel('OPX_REGIONAL')).toBe('OPX_SENIOR')
    expect(lineChildLevel('OPX_SENIOR')).toBe('OPX_SUPERVISOR')
    for (const last of ['OPS_SUPERVISOR', 'OPX_SUPERVISOR', 'PRO_SUPERVISOR', 'UNKNOWN']) expect([last, lineChildLevel(last)]).toEqual([last, null])
  })
})

describe('EmptyOpsTree_EditorGetsOpenTop_ViewerDoesNot', () => {
  it('an editor gets the button, and it opens the Operations top dialog', () => {
    const html = withActions(actions(false), createElement(EmptyTreeStart))
    expect(tag(html, 'data-open-top="OPS"')).toBeDefined()
    expect(html).toContain('Open the top position')
  })

  it('a read-only board and a board without actions draw nothing', () => {
    expect(withActions(actions(true), createElement(EmptyTreeStart))).not.toContain('data-open-top')
    expect(withActions(null, createElement(EmptyTreeStart))).not.toContain('data-open-top')
  })

  it('draws in Arabic too', () => {
    const html = drawBoard(createElement(BoardActionsContext.Provider, { value: actions(false) }, createElement(EmptyTreeStart)), 'ar')
    expect(tag(html, 'data-open-top="OPS"')).toBeDefined()
    expect(html).not.toContain('Open the top position')
  })
})

describe('LineView_OpenTopAndUnder_ForAnEditor_DisabledReadOnly', () => {
  it('an editor may open a top OPX position and under the regional and the senior, not under a supervisor', () => {
    const html = withActions(actions(false), createElement(LineView, { line: OPX }))
    expect(tag(html, 'data-open-top="OPX"')).not.toMatch(/ disabled=""/)
    expect(tag(html, 'data-line-open="x-reg"')).not.toMatch(/ disabled=""/)
    expect(tag(html, 'data-line-open="x-sen"')).not.toMatch(/ disabled=""/)
    expect(tag(html, 'data-line-open="x-sup"')).toBeUndefined()
  })

  it('Pro opens at the top only; an empty line still offers its top', () => {
    const html = withActions(actions(false), createElement(LineView, { line: PRO }))
    expect(tag(html, 'data-open-top="PRO"')).toBeDefined()
    expect(tag(html, 'data-line-open="p-1"')).toBeUndefined()
    const empty = withActions(actions(false), createElement(LineView, { line: { lineCode: 'PRO', positions: [] } }))
    expect(tag(empty, 'data-open-top="PRO"')).toBeDefined()
  })

  it('a read-only board shows them disabled, as Attach', () => {
    const html = withActions(actions(true), createElement(LineView, { line: OPX }))
    expect(tag(html, 'data-open-top="OPX"')).toMatch(/ disabled=""/)
    expect(tag(html, 'data-line-open="x-reg"')).toMatch(/ disabled=""/)
  })

  it('names the OPX and Pro levels in words', () => {
    expect(withActions(actions(false), createElement(LineView, { line: OPX }))).toContain('Regional Operation Manager')
    expect(withActions(actions(false), createElement(LineView, { line: PRO }), )).toContain('Project Supervisor')
  })
})

describe('OpenInLine_SendsNoParentAtTheTop_AndTheParentBelow', () => {
  const names = { nameEn: ' Central ', nameAr: ' الوسطى ' }
  const dated = { effectiveDate: '2026-12-05', reasonCode: 'R', note: '' }

  it('at the top: the line top level and no parent', () => {
    expect(openInLineBody('OPS', null, names, '', dated)).toEqual({
      levelCode: 'OPS_DIRECTOR', parentPositionId: null, nameEn: 'Central', nameAr: 'الوسطى', personId: null, ...dated,
    })
  })

  it('under a parent: the level below it and its id, with the person', () => {
    expect(openInLineBody('OPX', { positionId: 'x-reg', levelCode: 'OPX_REGIONAL' }, names, 'per-1', dated)).toMatchObject({
      levelCode: 'OPX_SENIOR', parentPositionId: 'x-reg', personId: 'per-1',
    })
  })

  it('nothing to send under a last level', () => {
    expect(openInLineBody('PRO', { positionId: 'p-1', levelCode: 'PRO_SUPERVISOR' }, names, '', dated)).toBeNull()
  })

  it('the seed is still possible only while the Operations tree is empty', () => {
    expect(seedStillPossible([])).toBe(true)
    expect(seedStillPossible(buildTree(FIXTURE))).toBe(false)
  })
})
