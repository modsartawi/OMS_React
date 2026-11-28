import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import BoardTree from './BoardTree'
import StoreCards from './StoreCards'
import { buildTree, defaultFocus, findNode, flatten, placeOf, storesUnder } from './board-tree'
import { drawBoard, FIXTURE } from './test-render'

// Ticket 1001 Proof: the Operations tree with store cards — holder, store count, vacancy, acting person, deputies and
// "move planned".

const roots = buildTree(FIXTURE)
const DAY = '2026-11-28'

describe('BoardTree_RendersPositionsAndCards', () => {
  it('builds one tree from the wire list whatever its order, with depth and the patches marked', () => {
    expect(roots.map((n) => n.position.positionId)).toEqual(['p-director'])
    expect(flatten(roots).map((n) => [n.position.positionId, n.depth, n.isPatch])).toEqual([
      ['p-director', 0, false],
      ['p-district', 1, false],
      ['p-senior', 2, false],
      ['p-malaz', 3, true],
      ['p-olaya', 3, true],
    ])
  })

  it('a position whose parent is not on the board becomes a root rather than vanishing', () => {
    const orphan = { ...FIXTURE[0], positionId: 'p-x', parentPositionId: 'p-gone' }
    expect(buildTree([orphan]).map((n) => n.position.positionId)).toEqual(['p-x'])
  })

  it('focusing a node shows every store under it, recursively', () => {
    expect(storesUnder(findNode(roots, 'p-senior')!).map((s) => s.storeCode)).toEqual(['P201', 'P101', 'P102'])
    expect(storesUnder(findNode(roots, 'p-olaya')!).map((s) => s.storeCode)).toEqual(['P101', 'P102'])
  })

  it('the default focus is a patch, the viewer\'s own first', () => {
    expect(defaultFocus(roots)).toBe('p-malaz')
    const mine = buildTree(FIXTURE.map((p) => (p.positionId === 'p-olaya' ? { ...p, yours: true } : p)))
    expect(defaultFocus(mine)).toBe('p-olaya')
  })

  it("a store's place is the path from the top to its patch", () => {
    expect(placeOf(roots, 'P102').map((n) => n.position.positionId)).toEqual(['p-director', 'p-district', 'p-senior', 'p-olaya'])
    expect(placeOf(roots, 'NOPE')).toEqual([])
  })

  it('the tree draws names, store counts, holders, vacancy with the acting person, and deputies', () => {
    const html = drawBoard(createElement(BoardTree, { roots, focusId: 'p-olaya', day: DAY, onFocus: () => {} }))
    for (const name of ['Operations', 'Riyadh East', 'Olaya', 'Malaz', 'Huda Karim']) expect(html).toContain(name)
    expect(html).toContain('<bdi dir="ltr">3</bdi>')
    expect(html).toMatch(/data-vacant="p-malaz"[^>]*>[^<]*Vacant/)
    expect(html).toContain('Acting: <bdi>Lina Saleh</bdi>')
    // A partial cover names the deputy's first name and how many stores it covers.
    expect(html).toMatch(/data-deputy="c1"[^>]*>.*Deputy.*Sami.*<bdi dir="ltr">1<\/bdi>/)
    expect(html).toMatch(/data-focused="true"[^>]*data-node="p-olaya"|data-node="p-olaya"[^>]*data-focused="true"/)
  })

  it('in Arabic the tree draws the Arabic names', () => {
    const html = drawBoard(createElement(BoardTree, { roots, focusId: null, day: DAY, onFocus: () => {} }), 'ar')
    expect(html).toContain('هدى كريم')
    expect(html).toContain('Olaya AR')
  })

  it('the cards draw each store code and name, and "move planned" on a store that is moving', () => {
    const stores = storesUnder(findNode(roots, 'p-olaya')!)
    const html = drawBoard(createElement(StoreCards, { stores, deputies: findNode(roots, 'p-olaya')!.position.deputies, day: DAY, onOpen: () => {} }))
    expect(html).toContain('<bdi dir="ltr">P101</bdi>')
    expect(html).toContain('<bdi>Olaya Main</bdi>')
    expect(html).toMatch(/data-card="P102".*Move planned/)
    expect(html).not.toMatch(/data-card="P101"(?:(?!data-card=).)*Move planned/)
    // P101 is covered by the deputy.
    expect(html).toMatch(/data-card="P101"(?:(?!data-card=).)*Deputy/)
  })
})
