import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import BoardTree from './BoardTree'
import PositionBar from './PositionBar'
import StoreCards from './StoreCards'
import { buildTree, findNode, indentClass, storesUnder } from './board-tree'
import { drawBoard, FIXTURE } from './test-render'

// Ticket 1001 Proof: under Arabic the tree indents from the right. The indent is a logical `ps-*` class (padding on
// the inline start), so the same markup mirrors with `<html dir="rtl">`; nothing physical is used.

const roots = buildTree(FIXTURE)
const PHYSICAL = /\b(?:pl|pr|ml|mr|left|right|text-left|text-right|rounded-l|rounded-r|border-l|border-r)-|\bleft:|\bright:/

describe('Rtl_TreeIndentsFromTheRight', () => {
  it('each depth indents further on the inline start, and a deep tree stops at the last step', () => {
    const steps = [0, 1, 2, 3, 4, 5].map(indentClass)
    expect(steps).toEqual(['ps-0', 'ps-4', 'ps-8', 'ps-12', 'ps-16', 'ps-20'])
    expect(indentClass(9)).toBe('ps-20')
    expect(indentClass(-1)).toBe('ps-0')
  })

  it('the Arabic tree carries the logical indent per depth and no physical left/right utility', () => {
    const html = drawBoard(createElement(BoardTree, { roots, focusId: 'p-olaya', day: '2026-11-28', onFocus: () => {} }), 'ar')
    // Director at depth 0 … the patches at depth 3.
    expect(html).toMatch(/<div class="ps-0"><div[^>]*data-node="p-director"/)
    expect(html).toMatch(/<div class="ps-12"><div[^>]*data-node="p-olaya"/)
    // The search-hit bar is on the start edge too.
    expect(html).toContain('border-s-[3px]')
    expect(html).not.toMatch(PHYSICAL)
  })

  it('the position bar and the cards use no physical utility either', () => {
    const olaya = findNode(roots, 'p-olaya')!
    const bar = drawBoard(createElement(PositionBar, { node: olaya, readOnly: true, day: '2026-11-28', handlers: {} }), 'ar')
    const cards = drawBoard(createElement(StoreCards, { stores: storesUnder(olaya), deputies: [], day: '2026-11-28', onOpen: () => {} }), 'ar')
    expect(bar).not.toMatch(PHYSICAL)
    expect(cards).not.toMatch(PHYSICAL)
  })
})
