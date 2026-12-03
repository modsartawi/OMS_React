/**
 * What a refused calendar-period or chain write reads as (oms 1005, BackOffice spec 4456). The door's message is ONE
 * `"English / Arabic"` string; a known code takes this side's words (`calendar.refusal.<code>`), anything else keeps
 * the server text through `apiErrorMessage`, falling back to `calendar.refusal.fallback`. Pure: a key or the text.
 */
import { apiErrorCode, apiErrorMessage } from '@/core/api'

/** The codes the Calendar and Administration doors refuse with (`DS/DutyPeriods.cs`, `DS/DutyChainSettings.cs`). */
export const DUTY_PERIOD_CODES = [
  'DutyPeriodKindInvalid',
  'DutyPeriodKindExists',
  'DutyPeriodKindUnknown',
  'DutyPeriodExists',
  'DutyPeriodUnknown',
  'DutyPeriodDatesInvalid',
  'DutyPeriodDatesAlreadySet',
  'DutyPeriodHasNoDates',
  'DutyChainLevelInvalid',
  'DutyKindNotSupported',
  'DutyNotAdministrator',
] as const

export type PeriodRefusal = { key: string } | { text: string }

export function periodRefusal(err: unknown): PeriodRefusal {
  const code = apiErrorCode(err)
  if (code && (DUTY_PERIOD_CODES as readonly string[]).includes(code)) return { key: `calendar.refusal.${code}` }
  const text = apiErrorMessage(err, '')
  return text ? { text } : { key: 'calendar.refusal.fallback' }
}
