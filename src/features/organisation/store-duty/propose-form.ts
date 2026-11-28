/**
 * The propose dialog's form (oms 1004): its checks before sending and the `DutyPropose` body. Mirrors the server's
 * roster-shape rules (`DS/DutyService.cs`): NORMAL has no end; TEMPORARY needs an end and a reason; PERIOD needs a
 * period and lies inside it. Pure.
 */
import type { DutyDraftWeek } from './duty-store'
import { OPEN_END, type DutyKind, type DutyPropose } from './wire'

/** The client's temporary-roster reason catalogue (the server takes free text; owner to confirm, wire-duty §4). */
export const REASON_CODES = ['STAFFING', 'BUSINESS_NEED', 'NEW_STORE', 'SALES', 'HOST_SITE', 'OTHER'] as const

export interface ProposeForm {
  kind: DutyKind
  /** yyyy-MM-dd; '' = not chosen. */
  from: string
  to: string
  reasonCode: string
  note: string
  periodId: string
}

export type ProposeProblem = 'fromRequired' | 'toRequired' | 'toBeforeFrom' | 'reasonRequired' | 'periodRequired' | 'outsidePeriod'

export interface PeriodDates {
  fromDate: string
  toDate: string
}

const d10 = (s: string) => s.slice(0, 10)

export function proposeProblems(form: ProposeForm, period: PeriodDates | null): ProposeProblem[] {
  const out: ProposeProblem[] = []
  if (form.kind === 'PERIOD' && form.periodId === '') out.push('periodRequired')
  if (form.from === '') out.push('fromRequired')
  if (form.kind !== 'NORMAL') {
    if (form.to === '') out.push('toRequired')
    else if (form.from !== '' && form.to < form.from) out.push('toBeforeFrom')
  }
  if (form.kind === 'TEMPORARY' && form.reasonCode === '') out.push('reasonRequired')
  if (form.kind === 'PERIOD' && period && form.from !== '' && form.to !== '' && (form.from < d10(period.fromDate) || form.to > d10(period.toDate)))
    out.push('outsidePeriod')
  return out
}

/** A start on or before today: hours already sent to OMS for past days are not rewritten. */
export const startsInPast = (from: string, today: string) => from !== '' && from <= today

/**
 * Whether the proposed span meets a proposal already waiting for the store (the server warns `DutyOverlapsWaiting`
 * after sending; this says it before). A normal roster runs to the open end.
 */
export function overlapsWaiting(form: ProposeForm, waiting: readonly { fromDate: string; toDate: string }[]): boolean {
  if (form.from === '') return false
  const to = form.kind === 'NORMAL' || form.to === '' ? OPEN_END : form.to
  return waiting.some((w) => d10(w.fromDate) <= to && d10(w.toDate) >= form.from)
}

export function proposeBody(form: ProposeForm, storeCode: string, draft: DutyDraftWeek, alsoForStores: readonly string[]): DutyPropose {
  const note = form.note.trim()
  return {
    storeCode,
    kindCode: form.kind,
    fromDate: form.from || null,
    toDate: form.kind === 'NORMAL' ? null : form.to || null,
    reasonCode: form.kind === 'TEMPORARY' ? form.reasonCode : null,
    reasonNote: null,
    periodId: form.kind === 'PERIOD' ? form.periodId : null,
    ...draft.staffing,
    days: draft.days,
    alsoForStores: [...alsoForStores],
    note: note === '' ? null : note,
  }
}
