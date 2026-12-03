/**
 * The one form every board action dialog shares (ticket 1002): the effective date (default the as-of day), the reason,
 * the note — required on a past date — and the "when" line; plus the English-name rule and the cover's end. Pure;
 * the server's own checks (`OrgPastDateNeedsNote`, `OrgNameNotLatin`, `OrgCoverNeedsEnd`, …) stay authoritative.
 */
import type { LocalDate } from '@/core/util/date-window'
import type { OrgDated, OrgEmployeeMatch } from './wire'

/** In force today, planned (a later day), or past-dated (an earlier day). */
export type When = 'today' | 'planned' | 'past'

export interface DatedForm {
  /** yyyy-MM-dd; blank = today. */
  date: string
  /** A code from the client catalogue (`./reasons`), or blank. */
  reasonCode: string
  note: string
}

/** `D/OrgChangeLogLine.cs:34-35`: the reason is at most 30 characters, the note is clamped to 500. */
export const REASON_MAX = 30
export const NOTE_MAX = 500
/** `S/OrganisationService.cs:113`: an English name lands in OMS's `StoreArea`, 30 characters wide. */
export const NAME_EN_MAX = 30
const LATIN = /^[A-Za-z0-9 .,'&()/_-]+$/

export function whenLine(date: string, today: LocalDate): When {
  if (!date || date === today) return 'today'
  return date > today ? 'planned' : 'past'
}

export interface DatedProblems {
  note: 'required' | null
}

export function datedProblems(form: DatedForm, today: LocalDate): DatedProblems {
  return { note: whenLine(form.date, today) === 'past' && !form.note.trim() ? 'required' : null }
}

export type NameProblem = 'required' | 'tooLong' | 'notLatin'

/** The English-name rule, mirrored (uniqueness among the line's open positions is the server's: `OrgNameTaken`). */
export function latinNameProblem(name: string): NameProblem | null {
  const v = name.trim()
  if (!v) return 'required'
  if (v.length > NAME_EN_MAX) return 'tooLong'
  return LATIN.test(v) ? null : 'notLatin'
}

export type CoverEndProblem = 'endRequired' | 'endBeforeStart'

/** A cover's last day is required and not before its first (blank first = today). */
export function coverEndProblem(from: string, to: string, today: LocalDate = from): CoverEndProblem | null {
  if (!to) return 'endRequired'
  return to < (from || today) ? 'endBeforeStart' : null
}

const orNull = (v: string) => v.trim() || null

/** The `OrgDatedCommand` part of a body. */
export function datedBody(form: DatedForm): Required<OrgDated> {
  return { effectiveDate: form.date || null, reasonCode: orNull(form.reasonCode), note: orNull(form.note) }
}

/** An edit's email and mobile as typed; null = the user has not touched the field. */
export interface TypedContacts {
  email: string | null
  mobile: string | null
}

/**
 * The email and mobile an edit sends (`People/Edit` overwrites both; null and blank both clear). What the user typed
 * wins, even blank. An untouched field resends the best stored value known: the email the board carries for the person
 * (`OrgPersonView.email`), else the Ua employee's; the mobile, which no read carries, the Ua phone.
 */
export function editContacts(
  typed: TypedContacts,
  storedEmail: string | null,
  ua: Pick<OrgEmployeeMatch, 'email' | 'phone'> | null,
): { email: string; mobile: string } {
  return {
    email: (typed.email ?? storedEmail ?? ua?.email ?? '').trim(),
    mobile: (typed.mobile ?? ua?.phone ?? '').trim(),
  }
}
