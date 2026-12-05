// "Why this quantity" — what spec 4791 adds (oms 1049; BackOffice 4793, 4794, 4796). Pure: no React, no `t`.
//
// The server sends `lastLine.average` only for a run whose average mode was Shadow or On, `lastLine.shelfMinimum` only for a
// slow or rare line of a run with slow items Shadow or On, and `speedClass` only where a night classed the store and item.
// Absent or null = the mode is Off (or the server predates it): the page then shows nothing new.

import { SPEED_CLASSES, type LineAverage, type LineShelfMinimum, type SpeedClass, type SpeedClassLine } from '@/core/models/demand-planning-forecast'

/** The line's speed class code, or null when none is held or it is a code the page does not know. */
export function speedClassOf(view: { speedClass?: SpeedClassLine | null }): SpeedClass | null {
  const code = view.speedClass?.speedClass ?? ''
  return (SPEED_CLASSES as readonly string[]).includes(code) ? (code as SpeedClass) : null
}

export interface AverageNote {
  mode: string
  /** `desktop` | `in-stock` | `fell-back`: which average ordered. */
  used: string
  /** The average that ordered. */
  average: number
  /** Out-of-stock days left out of the in-stock average, and their units. */
  daysLeftOut: number
  unitsLeftOut: number
  /**
   * How the days left out are said: `leftOut` when the in-stock average ordered (it left them out), `wouldLeaveOut` when the
   * desktop's ordered or the in-stock one fell back (it would have); null when none were left out.
   */
  leftOut: 'leftOut' | 'wouldLeaveOut' | null
  /** The days the average that ordered is over. */
  days: number
  /** The other average and what it orders; null when the in-stock one fell back (they are the same). */
  other: { used: 'desktop' | 'in-stock'; average: number; qty: number } | null
}

/** Which average ordered the line and what was left out; null when the run's average mode was Off. */
export function averageNote(line: { average?: LineAverage | null }): AverageNote | null {
  const a = line.average
  if (!a) return null
  const inStock = a.used === 'in-stock'
  const fellBack = a.used === 'fell-back'
  return {
    mode: a.mode,
    used: a.used,
    average: a.avgUsed,
    daysLeftOut: a.daysLeftOut,
    unitsLeftOut: a.unitsLeftOut,
    leftOut: a.daysLeftOut > 0 ? (inStock ? 'leftOut' : 'wouldLeaveOut') : null,
    days: inStock ? a.inStockDays : a.desktopDays,
    other: fellBack
      ? null
      : inStock
        ? { used: 'desktop', average: a.avgDesktop, qty: a.qtyDesktop }
        : { used: 'in-stock', average: a.avgInStock, qty: a.qtyInStock },
  }
}

export interface ShelfNote {
  /** `ordered`: the shelf minimum ordered the line (On); `shadow`: the average ordered, the minimum is shown beside it. */
  state: 'ordered' | 'shadow'
  speedClass: string
  shelfMinimum: number
  /** `''` = no rule: one pack. */
  ruleId: string
  qtyAverage: number
  qtyShelfMinimum: number
}

/** The shelf minimum of a slow or rare line; null where it does not apply or slow items were Off. */
export function shelfNote(line: { shelfMinimum?: LineShelfMinimum | null }): ShelfNote | null {
  const s = line.shelfMinimum
  if (!s) return null
  return {
    state: s.orderedToShelfMinimum ? 'ordered' : 'shadow',
    speedClass: s.speedClass,
    shelfMinimum: s.shelfMinimum,
    ruleId: s.ruleId,
    qtyAverage: s.qtyAverage,
    qtyShelfMinimum: s.qtyShelfMinimum,
  }
}
