/** The promotions pane's height rules (walk 1010). Pure, so the rule is tested without a DOM. */
export const PANE_MIN = 120
/** What the basket above keeps, whatever the pane asks for. */
export const BASKET_MIN = 200
export const PANE_DEFAULT = 300
export const PANE_STEP = 24

/**
 * The height the pane may have: at least `PANE_MIN`, and at most what leaves the basket `BASKET_MIN` of
 * the column. With no column measured (first paint, a test) only the minimum applies. When the column is
 * too short for both, the minimum wins — the promotions never vanish.
 */
export function clampPaneHeight(wanted: number, column: number | null): number {
  const max = column === null ? Number.POSITIVE_INFINITY : Math.max(PANE_MIN, column - BASKET_MIN)
  return Math.min(Math.max(wanted, PANE_MIN), max)
}
