/**
 * What a refused organisation command reads as (ticket 1002). Pure: no React, no `t`.
 *
 * - A bare 403 is the grant not held (`Organisation:02`, or the manager door's `Organisation:03`).
 * - A coded refusal (`DomainException` → HTTP 400) keeps its code; a known `Org…` code takes this side's words
 *   (`dialog.refusal.<code>`, EN and AR), and the server's one-string `"English / Arabic"` message is kept as the
 *   fallback, cut to the reader's side by `serverSide`.
 * - A stale code (the board moved under the dialog) asks the caller to refetch the board.
 * - Anything without a code is the taxonomy's network / server line.
 */
import { apiErrorCode, apiErrorMessage, isBareDenial } from '@/core/api'

/** Every refusal code the organisation doors send that the board words (`S/OrganisationCommands.cs:196-253`, covers, manager acts). */
export const ORG_REFUSAL_CODES = [
  'OrgRequired',
  'OrgPastDateNeedsNote',
  'OrgPastDateBeforeCutOver',
  'OrgPatchNotSupervisor',
  'OrgStoreKeptOff',
  'OrgTwoPositionsAtOneLevel',
  'OrgStoreInTwoPatches',
  'OrgPositionHeld',
  'OrgPositionVacant',
  'OrgPositionNotOpen',
  'OrgPersonUnknown',
  'OrgPersonAlreadySeated',
  'OrgNotAUaEmployee',
  'OrgEmployeeNumberTaken',
  'OrgNameNotLatin',
  'OrgNameTaken',
  'OrgLevelUnknown',
  'OrgParentInvalid',
  'OrgPositionHasStores',
  'OrgPositionHasChildren',
  'OrgMergeIntoItself',
  'OrgParentChangePlanned',
  'OrgAttachNotOtherLine',
  'OrgAttachTargetInvalid',
  'OrgNotAttached',
  'OrgStoreClassUnknown',
  'OrgStoreClassUnchanged',
  'OrgCoverNeedsEnd',
  'OrgCoverEndBeforeStart',
  'OrgCoverOverlaps',
  'OrgDeputyIsHolder',
  'OrgCoverStoreNotUnder',
  'OrgCoverDatesInvalid',
  'OrgCoverUnknown',
  'OrgManagerNoSeat',
  'OrgCoverOnOwnPosition',
  'OrgStoreOutsideReach',
  'OrgManagerModelFault',
] as const

/** The refusals that mean the board is behind the server: refetch it. */
const STALE = new Set<string>(['OrgPositionHeld', 'OrgPositionVacant', 'OrgPositionNotOpen', 'OrgPersonAlreadySeated', 'OrgCoverUnknown', 'OrgPersonUnknown'])

/** The warnings a preview or a result carries that the board words (`dialog.warning.<code>`). */
export const ORG_WARNING_CODES = ['OrgOldSeatFallsVacant', 'OrgActingPerson', 'OrgHolderLeftWithoutSeat', 'OrgEnglishNameShared'] as const

export type OrgRefusal =
  | { kind: 'notGranted' }
  | { kind: 'refused'; code: string; labelKey: string | null; message: string; stale: boolean }
  | { kind: 'failed'; message: string }

const known = (codes: readonly string[], code: string) => codes.includes(code)

export function orgRefusal(err: unknown): OrgRefusal {
  if (isBareDenial(err)) return { kind: 'notGranted' }
  const message = apiErrorMessage(err, '')
  const code = apiErrorCode(err)
  if (!code) return { kind: 'failed', message }
  return { kind: 'refused', code, labelKey: known(ORG_REFUSAL_CODES, code) ? `dialog.refusal.${code}` : null, message, stale: STALE.has(code) }
}

export const warningKey = (code: string): string | null => (known(ORG_WARNING_CODES, code) ? `dialog.warning.${code}` : null)

/**
 * The reader's side of the server's `"English sentence / Arabic sentence"` (`ModelText.cs:12`): split at the last
 * `" / "` before the first Arabic letter, i.e. where the Arabic side begins, so a slash inside either sentence (a date
 * range) survives. A message with no Arabic side is returned whole.
 */
export function serverSide(message: string, lang: string | null | undefined): string {
  const arabic = message.search(/[؀-ۿ]/)
  if (arabic < 0) return message
  const at = message.lastIndexOf(' / ', arabic - 3)
  if (at < 0) return message
  const en = message.slice(0, at).trim()
  const ar = message.slice(at + 3).trim()
  return lang?.startsWith('ar') ? ar : en
}
