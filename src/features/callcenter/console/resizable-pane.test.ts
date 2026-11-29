import { describe, expect, it } from 'vitest'
import { BASKET_MIN, clampPaneHeight, PANE_MIN } from './resizable-pane'

// Walk 1010 (2026-11-28): the promotions grew until the basket could not be seen.
describe('thePromotionsPaneNeverHidesTheBasket', () => {
  it('keeps the minimum', () => {
    expect(clampPaneHeight(10, 800)).toBe(PANE_MIN)
  })
  it('leaves the basket its share of the column', () => {
    expect(clampPaneHeight(5000, 800)).toBe(800 - BASKET_MIN)
  })
  it('takes what is asked in between', () => {
    expect(clampPaneHeight(300, 800)).toBe(300)
  })
  it('keeps the minimum on a column too short for both', () => {
    expect(clampPaneHeight(300, 250)).toBe(PANE_MIN)
  })
  it('applies only the minimum before the column is measured', () => {
    expect(clampPaneHeight(900, null)).toBe(900)
  })
})
