/**
 * The Missing period hours list (oms 1004): stores of a must-confirm period with nothing approved yet, scoped by the
 * server to the user (`GET StoreDutyWeb/Periods/Missing`). Nothing-proposed rows first, then by store code. A row can be
 * ticked for "Confirm last year's hours unchanged" only when nothing is proposed and last year left hours to confirm
 * (a non-empty draft; an empty one would be `DutyNothingToConfirm`). Pure.
 */
import type { DutyMissingStore, DutyYearPeriod } from './wire'

export function sortMissing(rows: readonly DutyMissingStore[]): DutyMissingStore[] {
  const rank = (r: DutyMissingStore) => (r.status === 'NOTHING_PROPOSED' ? 0 : 1)
  return [...rows].sort((a, b) => rank(a) - rank(b) || a.storeCode.localeCompare(b.storeCode))
}

export function canTick(row: DutyMissingStore): boolean {
  return row.status === 'NOTHING_PROPOSED' && row.draft !== null && !row.draft.empty && row.draft.parts.length > 0
}

export function missingCounts(rows: readonly DutyMissingStore[]): { waiting: number; nothing: number } {
  const nothing = rows.filter((r) => r.status === 'NOTHING_PROPOSED').length
  return { waiting: rows.length - nothing, nothing }
}

/** The periods the Missing tab offers: every store must confirm, the dates are set, and the period has not ended. By start. */
export function missingPeriods(periods: readonly DutyYearPeriod[], today: string): DutyYearPeriod[] {
  return periods
    .filter((p) => p.mustConfirm && p.fromDate !== null && p.toDate !== null && p.toDate.slice(0, 10) >= today)
    .sort((a, b) => (a.fromDate ?? '').localeCompare(b.fromDate ?? ''))
}
