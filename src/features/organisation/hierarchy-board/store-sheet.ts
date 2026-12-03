/**
 * The store side sheet's derived lines (ticket 1001), pure.
 *
 * - **Class.** `OrgBoardStore` carries no class (a BackOffice gap, wire-organisation §5), so the sheet derives it from
 *   the store's own change log: the latest `SET_STORE_CLASS` line's `toValue`. A store never classed through the
 *   organisation record shows "not known". Weak by construction — replace with `classCode` once the board sends it.
 * - **Today's hours.** From `StoreDutyWeb/Hours`: the stretches of the board day's weekday (1 = Sunday … 7 = Saturday).
 */
import type { StoreHoursToday } from './api'
import type { OrgChangeLogLine } from './wire'

export const STORE_CLASS_KIND = 'SET_STORE_CLASS'

/** The store's class from its log (newest first, as the server sends it; sorted again to be safe), or null. */
export function classFromLog(lines: readonly OrgChangeLogLine[]): { classCode: string; since: string } | null {
  const latest = lines
    .filter((l) => l.kind === STORE_CLASS_KIND && (l.toValue ?? '').trim() !== '')
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.enteredAt.localeCompare(a.enteredAt))[0]
  return latest ? { classCode: latest.toValue.trim(), since: latest.effectiveDate.slice(0, 10) } : null
}

/** StoreDuty numbering of a yyyy-MM-dd day: 1 = Sunday … 7 = Saturday. */
export function dutyDayNo(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).getDay() + 1
}

const hhmm = (minute: number) => {
  const m = ((minute % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export type DayHours = { kind: 'none' } | { kind: 'closed' } | { kind: 'open24' } | { kind: 'open'; stretches: { open: string; close: string; nextDay: boolean }[] }

/** The day's hours: no roster in force, closed (weekday absent), open 24 hours, or its opening stretches. */
export function hoursOn(hours: StoreHoursToday | null | undefined, day: string): DayHours {
  if (!hours) return { kind: 'none' }
  const today = hours.days.find((d) => d.dayNo === dutyDayNo(day))
  if (!today) return { kind: 'closed' }
  if (today.open24) return { kind: 'open24' }
  if (today.stretches.length === 0) return { kind: 'closed' }
  return {
    kind: 'open',
    stretches: today.stretches.map((s) => ({ open: hhmm(s.openMinute), close: hhmm(s.closeMinute), nextDay: s.closesNextDay })),
  }
}
