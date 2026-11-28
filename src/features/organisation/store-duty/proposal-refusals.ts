/**
 * What a refused proposal door reads as (oms 1004): the proposal, decision and confirm doors' `Duty…` codes
 * (`DS/DutyProposals.cs:181-195`, plus `DutyMissingNoSeat`) → `propose.refusal.<code>`. The server's message is one
 * `"English / Arabic"` string; a code this side does not know shows it through `apiErrorMessage`. Pure: no React, no `t`.
 */
import { apiErrorCode, apiErrorMessage } from '@/core/api'

export const DUTY_PROPOSAL_CODES = [
  'DutyNotResponsible',
  'DutyModelFault',
  'DutyProposalUnknown',
  'DutyProposalNotWaiting',
  'DutyNotYourStep',
  'DutyStepDecidedByOther',
  'DutyRejectNeedsNote',
  'DutyNotProposer',
  'DutyPeriodEnded',
  'DutyNothingToConfirm',
  'DutyMissingNoSeat',
] as const

/** The codes that mean the screen is behind the server: refetch the lists. */
const STALE = new Set<string>(['DutyProposalUnknown', 'DutyProposalNotWaiting', 'DutyStepDecidedByOther', 'DutyPeriodEnded'])

export interface ProposalRefusal {
  code: string | null
  /** `propose.refusal.<code>` for a known code; null = show `message`. */
  labelKey: string | null
  /** The server's text ('' when there is none: the caller words the fallback). */
  message: string
  stale: boolean
}

export function proposalRefusal(err: unknown): ProposalRefusal {
  const code = apiErrorCode(err)
  const known = code !== null && (DUTY_PROPOSAL_CODES as readonly string[]).includes(code)
  return { code, labelKey: known ? `propose.refusal.${code}` : null, message: apiErrorMessage(err, ''), stale: code !== null && STALE.has(code) }
}
