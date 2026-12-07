import { describe, expect, it } from 'vitest'
import { VIEW } from './folders-fixtures'
import { adminTree, moveTargets, refileTargets } from './folders-model'

// Ticket 4835: the admin's two-level tree (empty folders too) and what a folder may move under.

describe('the folders admin model', () => {
  it('draws every folder, empty ones included, two levels deep and sorted by name', () => {
    const tree = adminTree(VIEW)
    expect(tree.map((n) => n.folder.folderId)).toEqual(['F-AUDIT', 'F-OLD', 'F-FIN'])
    expect(tree[0].children.map((n) => n.folder.folderId)).toEqual(['F-CASH'])
    expect(tree[0].children[0].reports.map((r) => r.key)).toEqual(['AuditCashAndBank'])
  })

  it('🚩 a folder moves only to the top or under ANOTHER top folder, and one with subfolders only to the top', () => {
    expect(moveTargets(VIEW, 'F-CASH').map((f) => f.folderId)).toEqual(['F-AUDIT', 'F-OLD', 'F-FIN'])
    expect(moveTargets(VIEW, 'F-FIN').map((f) => f.folderId)).toEqual(['F-AUDIT', 'F-OLD'])
    expect(moveTargets(VIEW, 'F-AUDIT')).toEqual([])
  })

  it('a report may be filed in any folder, listed by path', () => {
    expect(refileTargets(VIEW).map((f) => f.path)).toEqual(['Audit', 'Audit/Cash & payments', 'Emptied', 'Finance'])
  })
})
