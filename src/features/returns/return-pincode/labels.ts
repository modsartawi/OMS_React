/**
 * The server's return-pincode verdict in the page's own words (BackOffice ticket 4541, spec 4536 D10; codes from the
 * BackOffice 4540 contract, `ReturnPincodeErrorCodes`). The server decides: this module only names what it answered. A
 * code the page does not know reads "refused" with the server's own message, never the raw code alone.
 */
import { ApiError, apiErrorCode, isBareDenial } from '@/core/api'
import type { ReturnPincodeCheck } from '@/core/models/return-pincode'
import type { Severity } from '@/core/ui/severity'

/** Every refusal code the contract lists, in the verdict's own order (the first refusal wins). */
export const RTP_REFUSAL_CODES = [
  'RTP-00001',
  'RTP-00005',
  'RTP-00006',
  'RTP-00007',
  'RTP-00008',
  'RTP-00009',
  'RTP-00010',
  'RTP-00011',
  'RTP-00012',
  'RTP-00013',
  'RTP-00014',
  'RTP-00015',
  'RTP-00016',
] as const

export type RtpRefusalCode = (typeof RTP_REFUSAL_CODES)[number]

/** `RTP-00010`: the selling store cannot be reached now — "try later", never "not allowed". */
const TRY_LATER: RtpRefusalCode = 'RTP-00010'

/** A refusal code's sentence key in the `return-pincode` namespace, or null for a code the page does not know. */
export function refusalKey(code: string | null | undefined): string | null {
  return code && (RTP_REFUSAL_CODES as readonly string[]).includes(code) ? `refusal.${code}` : null
}

export interface VerdictLabel {
  key: string
  sev: Severity
  /** The server's own message, shown beside the page's sentence (null on an allowed verdict). */
  detail: string | null
}

/** The Check answer, shown at once: green "can issue", or the refusal's sentence with the server's message. */
export function verdictLabel(check: ReturnPincodeCheck): VerdictLabel {
  if (check.allowed) return { key: 'verdict.allowed', sev: 'ok', detail: null }
  return {
    key: refusalKey(check.errorCode) ?? 'verdict.refused',
    sev: check.errorCode === TRY_LATER ? 'warn' : 'bad',
    detail: check.message || null,
  }
}

/**
 * A door's failure (Load, Check or Send) as a sentence key and the server's message, shown verbatim as detail: a coded 400
 * is its refusal, a bare 403 is the missing grant (the filter answered before any handler), anything else is "failed".
 */
export function doorRefusal(err: unknown): { key: string; detail: string | null } {
  if (isBareDenial(err)) return { key: 'refusal.noRight', detail: null }
  const code = apiErrorCode(err)
  const message = err instanceof ApiError ? err.message || null : null
  if (code) return { key: refusalKey(code) ?? 'verdict.refused', detail: message }
  return { key: 'refusal.failed', detail: message }
}
