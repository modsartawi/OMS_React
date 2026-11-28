/**
 * The Calendar tab's year strip (oms 1005, BackOffice spec 4456). Pure.
 *
 * One line per period; its bar is placed by day of year as logical percentages (`insetInlineStart` / `inlineSize`),
 * so the strip mirrors under Arabic. A period whose dates are typed is solid on those dates; one with only the
 * computed hint is **dashed** on the hint — the server's `dashed` flag, or no `fromDate` when the flag is absent.
 */
import type { DutyYearPeriod } from './wire'

export interface StripBar {
  dashed: boolean
  /** yyyy-MM-dd, the dates the bar is drawn on (typed, else the hint). */
  from: string
  to: string
  /** Inclusive day count of the whole period (not clipped). */
  days: number
  /** Inline-start offset and size, percent of the year, clipped to the year. */
  startPct: number
  sizePct: number
}

const DAY_MS = 86_400_000

/** A wire date as yyyy-MM-dd, or null when absent or the unset `0001-01-01`. */
export function dayOf(value: string | null | undefined): string | null {
  const d = (value ?? '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d.startsWith('0001-')) return null
  return d
}

const utc = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))

/** Inclusive days from `from` to `to`. */
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY_MS) + 1

const daysInYear = (year: number) => daysBetween(`${year}-01-01`, `${year}-12-31`)

export function stripBar(p: DutyYearPeriod, year: number): StripBar | null {
  const typedFrom = dayOf(p.fromDate)
  const typedTo = dayOf(p.toDate)
  const dashed = p.dashed || typedFrom === null
  const from = dashed ? dayOf(p.hintFromDate) : typedFrom
  const to = dashed ? dayOf(p.hintToDate) : (typedTo ?? typedFrom)
  if (from === null || to === null) return null
  const total = daysInYear(year)
  const yearStart = utc(`${year}-01-01`)
  const start = Math.max(0, Math.round((utc(from) - yearStart) / DAY_MS))
  const end = Math.min(total, Math.round((utc(to) - yearStart) / DAY_MS) + 1)
  return {
    dashed,
    from,
    to,
    days: daysBetween(from, to),
    startPct: (start / total) * 100,
    sizePct: (Math.max(0, end - start) / total) * 100,
  }
}

/** The month header: each month's inline-start percent. */
export function monthTicks(year: number): { month: number; startPct: number }[] {
  const total = daysInYear(year)
  return Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    startPct: (Math.round((Date.UTC(year, i, 1) - Date.UTC(year, 0, 1)) / DAY_MS) / total) * 100,
  }))
}
