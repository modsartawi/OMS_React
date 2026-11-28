/**
 * What a refused direct write or end reads as (oms 1003): the door's message is ONE `"English / Arabic"` string, so a
 * known `Duty…` code takes this side's words (`store.refusal.<code>`) and the server text stays the fallback. Pure.
 */
import { apiErrorCode, apiErrorMessage, isBareDenial } from '@/core/api'
import { DUTY_WEEK_CODES } from './week'

/** The direct write / end refusals besides the week checks (`DutyWeek.cs`, `DutyService.cs`). */
export const DUTY_WRITE_CODES = [
  'DutyRequired',
  'DutyNoteRequired',
  'DutyStoreUnknown',
  'DutyKindNotSupported',
  'DutyStaffingInvalid',
  'DutyNormalHasNoEnd',
  'DutyTemporaryNeedsEnd',
  'DutyTemporaryNeedsReason',
  'DutyTemporaryNeedsNormal',
  'DutyPeriodUnknown',
  'DutyPeriodHasNoDates',
  'DutyPeriodRosterOutside',
  'DutyPeriodNeedsNormal',
  'DutyRosterUnknown',
  'DutyEndNotEarlier',
  'DutyNormalWouldLeaveNone',
] as const

const KNOWN = new Set<string>([...DUTY_WEEK_CODES, ...DUTY_WRITE_CODES])

/** Every key this module can produce — for the i18n test. */
export const STORE_REFUSAL_KEYS: readonly string[] = [...KNOWN].map((code) => `store.refusal.${code}`)

export type StoreRefusal =
  | { kind: 'notGranted' }
  | { kind: 'refused'; code: string; labelKey: string | null; message: string }
  | { kind: 'failed'; message: string }

export function storeRefusal(err: unknown): StoreRefusal {
  if (isBareDenial(err)) return { kind: 'notGranted' }
  const message = apiErrorMessage(err, '')
  const code = apiErrorCode(err)
  if (!code) return { kind: 'failed', message }
  return { kind: 'refused', code, labelKey: KNOWN.has(code) ? `store.refusal.${code}` : null, message }
}
