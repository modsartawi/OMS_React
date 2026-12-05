// A rule's period and its two sentinel days (BackOffice 4726 `DpRule`). Pure: no React, no `t`.
//
// An imported rule starts `1900-01-01` ("since always"), and a rule with no end ends `9999-12-31`. Every masters page —
// Blocks and uplifts, Change requests, Why this quantity, Item lists, Cover settings — reads a period through these two, so
// none spells the sentinels itself.

import { dayOf } from './supply'

/** The first day of a rule in force since always (an imported rule). */
export const SINCE_ALWAYS = '1900-01-01'
/** The last day of a rule with no end. */
export const OPEN_END = '9999-12-31'

/** A rule's first day, `yyyy-MM-dd`; `''` for since always (any day at or before `SINCE_ALWAYS`) or none. */
export function sinceDay(stamp: string): string {
  const day = dayOf(stamp)
  return day === '' || day <= SINCE_ALWAYS ? '' : day
}

/** A rule's last day, `yyyy-MM-dd`; `''` for no end (`OPEN_END`, at any time of that day) or none. */
export function untilDay(stamp: string): string {
  const day = dayOf(stamp)
  return day === OPEN_END ? '' : day
}
