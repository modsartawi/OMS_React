/**
 * A week handed to 1003's editor through `duty-store` (oms 1004): from a waiting proposal ("Start a change from
 * this") or from a period draft's part ("Open the draft"). The server's checked days (minutes) become the editor's input
 * shape (`HH:mm`, `closesNextDay`). Pure.
 *
 * A waiting proposal carries no staffing on the wire (`DutyWaitingProposal`), so its draft's staffing is zero and its
 * hint `WAITING` tells the editor to keep the staffing it holds.
 */
import type { DutyDraftWeek, DutyStaffing } from './duty-store'
import type { DutyDay, DutyDayInput, DutyDraftPart, DutyWaitingProposal } from './wire'

const pad = (n: number) => String(n).padStart(2, '0')

/** Minutes past midnight as `HH:mm` (a next-day close is given as its own clock time). */
export const hhmm = (minute: number) => `${pad(Math.floor((minute % 1440) / 60))}:${pad(minute % 60)}`

export function toDayInputs(days: readonly DutyDay[]): DutyDayInput[] {
  return days.map((d) => ({
    dayNo: d.dayNo,
    open24: d.open24,
    stretches: d.open24
      ? []
      : d.stretches.map((s) => ({ open: hhmm(s.openMinute), close: hhmm(s.closeMinute), closesNextDay: s.closesNextDay })),
  }))
}

const NO_STAFFING: DutyStaffing = { pharmacistsDay: 0, hoursPerPharmacistDay: 0, pharmacistsFriday: 0, hoursPerPharmacistFriday: 0, overlapHours: 0 }

export const WAITING_HINT = 'WAITING'
export const PERIOD_DRAFT_HINT = 'PERIOD_DRAFT'

export function draftFromWaiting(p: DutyWaitingProposal): DutyDraftWeek {
  return { days: toDayInputs(p.days), staffing: NO_STAFFING, basedOnRosterId: null, hint: WAITING_HINT }
}

export function draftFromPart(part: DutyDraftPart): DutyDraftWeek {
  return {
    days: toDayInputs(part.days),
    staffing: {
      pharmacistsDay: part.pharmacistsDay,
      hoursPerPharmacistDay: part.hoursPerPharmacistDay,
      pharmacistsFriday: part.pharmacistsFriday,
      hoursPerPharmacistFriday: part.hoursPerPharmacistFriday,
      overlapHours: part.overlapHours,
    },
    basedOnRosterId: part.sourceRosterId || null,
    hint: PERIOD_DRAFT_HINT,
  }
}
