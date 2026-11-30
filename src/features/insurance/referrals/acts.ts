/**
 * The three acts' dialogs (ticket 4567; BackOffice 4564 Give back, 4566 Settle by hand and Re-send): what each form must
 * hold before it is sent, the body it sends, and how the answer reads. Pure: the page's words are `t()`, and a form with a
 * problem is never sent. The server checks every one of these again and answers its own sentence.
 *
 * 🔑 No body names the support user: the server takes it off the session.
 */
import {
  ACT_REFERENCE_MAX,
  GIVE_BACK_REASONS,
  RESEND_REASON,
  SETTLE_VERDICTS,
  VERDICT_REASON,
  type GiveBackReason,
  type ReferralCaseInvoice,
  type ReferralMedication,
  type ReferralSettleResult,
  type SettleVerdict,
} from '@/core/models/insurance-referral-support'
import type { Severity } from '@/core/ui/severity'
import { sentenceIn as bilingual } from '@/core/util/bilingual'

export type ActProblem = 'reasonMissing' | 'attemptMissing' | 'verdictMissing' | 'referenceMissing' | 'referenceTooLong'

const tooLong = (reference: string) => reference.trim().length > ACT_REFERENCE_MAX

// ── Give back ─────────────────────────────────────────────────────────────────────────────

export interface GiveBackForm {
  reason: GiveBackReason | ''
  /** Optional: a ticket or call reference. */
  reference: string
}

export const EMPTY_GIVE_BACK: GiveBackForm = Object.freeze({ reason: '', reference: '' })

export function giveBackProblems(form: GiveBackForm): ActProblem[] {
  const problems: ActProblem[] = []
  if (!(GIVE_BACK_REASONS as readonly string[]).includes(form.reason)) problems.push('reasonMissing')
  if (tooLong(form.reference)) problems.push('referenceTooLong')
  return problems
}

/** `{ reason, reference }`, or null — nothing is sent — while the form has a problem. */
export function giveBackBody(form: GiveBackForm): { reason: string; reference: string } | null {
  return giveBackProblems(form).length > 0 ? null : { reason: form.reason, reference: form.reference.trim() }
}

// ── Settle by hand ────────────────────────────────────────────────────────────────────────

export interface SettleForm {
  attemptId: string
  verdict: SettleVerdict | ''
  /** Required: who at Tawuniya confirmed it, and how. */
  reference: string
}

export const emptySettle = (attemptId = ''): SettleForm => ({ attemptId, verdict: '', reference: '' })

export function settleProblems(form: SettleForm): ActProblem[] {
  const problems: ActProblem[] = []
  if (!form.attemptId.trim()) problems.push('attemptMissing')
  if (!(SETTLE_VERDICTS as readonly string[]).includes(form.verdict)) problems.push('verdictMissing')
  if (!form.reference.trim()) problems.push('referenceMissing')
  else if (tooLong(form.reference)) problems.push('referenceTooLong')
  return problems
}

/** `{ verdict, reason, reference }` — the reason follows from the verdict — or null while the form has a problem. */
export function settleBody(form: SettleForm): { verdict: SettleVerdict; reason: string; reference: string } | null {
  if (settleProblems(form).length > 0) return null
  const verdict = form.verdict as SettleVerdict
  return { verdict, reason: VERDICT_REASON[verdict], reference: form.reference.trim() }
}

// ── Re-send ───────────────────────────────────────────────────────────────────────────────

export interface ResendForm {
  /** Optional: a ticket or call reference. */
  reference: string
}

export const resendProblems = (form: ResendForm): ActProblem[] => (tooLong(form.reference) ? ['referenceTooLong'] : [])

export function resendBody(form: ResendForm): { reason: string; reference: string } | null {
  return resendProblems(form).length > 0 ? null : { reason: RESEND_REASON, reference: form.reference.trim() }
}

// ── what the dialogs show ─────────────────────────────────────────────────────────────────

/** The lines an act on this invoice concerns: what Tawuniya still holds, or what we do not know it took. */
export const actLines = (invoice: Pick<ReferralCaseInvoice, 'medications'>): ReferralMedication[] =>
  invoice.medications.filter((m) => m.outstanding > 0 || m.pending > 0)

/** A server sentence (`English · Arabic`) in the page's language: `@/core/util/bilingual`'s, at the Tawuniya doors' ` · `. */
export const sentenceIn = (sentence: string, lang: 'en' | 'ar'): string => bilingual(sentence, lang, '·')

/**
 * What a settle's answer shows (spec 4563 code review). "Took it" while another support act holds the invoice answers
 * `ACT_IN_PROGRESS` with no give-back: the settle STANDS (the hand-over is SENT), only the give-back after it did not run.
 * It reads as settled, with that said beside it — never as a refusal.
 */
export function settleShown(result: Pick<ReferralSettleResult, 'outcome' | 'giveBack'>): { outcome: string; giveBackBlocked: boolean } {
  return result.outcome === 'ACT_IN_PROGRESS' && !result.giveBack
    ? { outcome: 'SETTLED_TOOK', giveBackBlocked: true }
    : { outcome: result.outcome, giveBackBlocked: false }
}

/** The tone of an act's outcome: done, left for support, or nothing done. */
export function outcomeTone(outcome: string): Severity {
  switch (outcome) {
    case 'GIVEN_BACK':
    case 'NEVER_REACHED':
    case 'RESENT':
    case 'SETTLED_TOOK':
      return 'ok'
    case 'UNRESOLVED':
    case 'COMPLETED_RETURN_IT':
    case 'OPEN_ON_TILL':
    case 'STORE_UNREACHABLE':
    case 'NOT_IN_FLEET':
    case 'ACT_IN_PROGRESS':
    case 'CALL_IN_FLIGHT':
      return 'warn'
    default:
      return 'mute'
  }
}
