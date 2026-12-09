/**
 * The Wasfaty login pages (oms 1068, BackOffice 5013): a store's and a pharmacist's login share their address shape and
 * their reading of a refusal, so both live here once.
 *
 * - The address carries the code being edited: `?code=<store code | staff id>`, so a link reopens the same login.
 * - A refusal is a `WFL-0000n` code (`@/core/models/wasfaty-login`) the page words itself; anything else is the server's
 *   own words.
 */
import { apiErrorCode } from '@/core/api'
import { isWasfatyLoginErrorCode, type WasfatyLoginErrorCode } from '@/core/models/wasfaty-login'

export interface LoginAddress {
  /** The store code (or EPHP licence) / staff id being edited, trimmed; `''` = none yet. */
  code: string
}

export function loginFromParams(params: URLSearchParams): LoginAddress {
  return { code: (params.get('code') ?? '').trim() }
}

export function loginToParams(address: LoginAddress): URLSearchParams {
  const params = new URLSearchParams()
  if (address.code) params.set('code', address.code)
  return params
}

/** The login door's refusal code, or null when the failure is anything else (network, 403, an unknown code). */
export function loginRefusalCode(err: unknown): WasfatyLoginErrorCode | null {
  const code = apiErrorCode(err)
  return isWasfatyLoginErrorCode(code) ? code : null
}
