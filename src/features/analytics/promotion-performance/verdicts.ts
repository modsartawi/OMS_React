/**
 * A person's verdict on a promotion (oms 1056; BackOffice spec 4922 "A verdict on a promotion", ticket 4931): keep, drop or
 * review, with a reason from the server's list and a note. A verdict is a record only: it changes no promotion. This
 * module is the pure half - who may give one, what may be sent (the server's BD-NOTE rule checked before sending), the
 * body, and the list after a new one is given. The section is `./PeopleVerdict`.
 */
import { ApiError, apiErrorCode } from '@/core/api'
import type {
  PromotionFound,
  PromotionPersonVerdict,
  PromotionVerdictBody,
  PromotionVerdictCode,
  PromotionVerdictReason,
} from '@/core/models/promotion-performance'
import type { Permissions } from '@/core/permissions'
import type { PpState } from '@/core/promotion-performance-routes'

/** BO `BusinessDecisionGrants.PromotionVerdict`: give a verdict (seed role BUSINESS_DECISIONS_PROMOTION_VERDICT). */
export const VERDICT_GRANT = 'BusinessDecisions:02'

/** The verdicts, in the control's order (BO `PromotionVerdictCodes`). */
export const VERDICT_CODES: readonly PromotionVerdictCode[] = ['keep', 'drop', 'review']

/** BO `BdPromotionVerdict.Widths.Note`. */
export const VERDICT_NOTE_MAX = 500

/** The control shows for the verdict grant only. Not the security boundary: the server refuses with BD-GRANT. */
export const canGiveVerdict = (p: Permissions): boolean => p.has(VERDICT_GRANT)

/** The verdict routes are absent (the server's switches are off): a bare 404 with no code. */
export const isVerdictSwitchedOff = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)

export interface VerdictForm {
  verdict: string
  reason: string
  note: string
}

export type VerdictProblem = 'verdict' | 'reason' | 'note' | 'noteTooLong'

/** Why the form cannot be sent yet; null when it can. */
export function verdictProblem(form: VerdictForm, reasons: readonly PromotionVerdictReason[]): VerdictProblem | null {
  if (!VERDICT_CODES.includes(form.verdict as PromotionVerdictCode)) return 'verdict'
  const reason = reasons.find((r) => r.code === form.reason)
  if (!reason) return 'reason'
  const note = form.note.trim()
  if (reason.needsNote && note.length === 0) return 'note'
  if (note.length > VERDICT_NOTE_MAX) return 'noteTooLong'
  return null
}

/** The body: the promotion as the page reads it (its days and the page's baseline, so the server freezes the figures the
 * person saw), and the verdict. */
export const verdictBodyOf = (found: PromotionFound, state: PpState, form: VerdictForm): PromotionVerdictBody => ({
  kind: found.kind,
  key: found.key,
  scope: found.scope,
  from: found.validFrom,
  to: found.validTo,
  ...(state.baseline && state.baseline !== 'days_before' ? { baseline: state.baseline } : {}),
  ...(state.baseline === 'custom' ? { baselineFrom: state.baselineFrom, baselineTo: state.baselineTo } : {}),
  verdict: form.verdict as PromotionVerdictCode,
  reason: form.reason,
  note: form.note.trim(),
})

/** The list after a verdict is given: the new one first and current, every earlier one kept below it, no longer current. */
export const withGiven = (list: readonly PromotionPersonVerdict[] | undefined, given: PromotionPersonVerdict): PromotionPersonVerdict[] => [
  { ...given, current: true },
  ...(list ?? []).filter((v) => v.verdictId !== given.verdictId).map((v) => ({ ...v, current: false })),
]
