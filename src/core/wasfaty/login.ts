/**
 * The Wasfaty login pages (oms 1068, BackOffice 5013): a store's and a pharmacist's login share their address shape and
 * their reading of a refusal, so both live here once.
 *
 * - The address carries the code being edited: `?code=<store code | staff id>`, so a link reopens the same login; and
 *   (oms 1084) the list's filter and page (`?q=&page=`) and New (`?new=1`).
 * - A refusal is a `WFL-0000n` code (`@/core/models/wasfaty-login`) the page words itself; anything else is the server's
 *   own words.
 */
import { apiErrorCode } from '@/core/api'
import { clampToLastPageWhenCurrentPageEmpties } from '@/core/ui/pager'
import { isWasfatyLoginErrorCode, type WasfatyLoginErrorCode } from '@/core/models/wasfaty-login'

export interface LoginAddress {
  /** The store code (or EPHP licence) / staff id being edited, trimmed; `''` = none yet. */
  code: string
  /** `?new=1` (oms 1084): New was pressed — the code box with Check, then the form. */
  isNew: boolean
  /** The list's filter (`?q=`), trimmed; kept while a login is open, so the way back returns to the same list. */
  filter: string
  /** The list's page (`?page=`), 1-based; a missing, zero, negative or unreadable page is 1. */
  page: number
}

/**
 * What the page shows (oms 1084): a code = that login's form; New without a code yet = the code box; otherwise the list.
 */
export type LoginView = 'list' | 'new' | 'form'

export const loginView = (address: LoginAddress): LoginView => (address.code !== '' ? 'form' : address.isNew ? 'new' : 'list')

export function loginFromParams(params: URLSearchParams): LoginAddress {
  const page = Math.floor(Number(params.get('page') ?? '1'))
  return {
    code: (params.get('code') ?? '').trim(),
    isNew: params.get('new') === '1',
    filter: (params.get('q') ?? '').trim(),
    page: Number.isFinite(page) && page > 1 ? page : 1,
  }
}

export function loginToParams(address: LoginAddress): URLSearchParams {
  const params = new URLSearchParams()
  if (address.code) params.set('code', address.code)
  if (address.isNew) params.set('new', '1')
  if (address.filter) params.set('q', address.filter)
  if (address.page > 1) params.set('page', String(address.page))
  return params
}

/** The relative link to an address (`?code=…&q=…`), for a row or the way back. */
export const loginHref = (address: LoginAddress): string => `?${loginToParams(address).toString()}`

/**
 * Oms 1085 (door 5063): Delete is enabled only once the code is typed again — compared trimmed and case-blind, exactly as
 * the door compares its `confirm`, so the button and the door never disagree. Nothing typed never matches.
 */
export function deleteConfirmed(code: string, typed: string): boolean {
  const want = code.trim().toUpperCase()
  return want !== '' && typed.trim().toUpperCase() === want
}

/** The login door's refusal code, or null when the failure is anything else (network, 403, an unknown code). */
export function loginRefusalCode(err: unknown): WasfatyLoginErrorCode | null {
  const code = apiErrorCode(err)
  return isWasfatyLoginErrorCode(code) ? code : null
}

/**
 * Review of spec 5059: a delete refused with `WFL-00006` found no login to delete — someone else deleted it a moment
 * before. The login is gone either way, so the page treats it as gone (back to the list), not as a refusal to retry.
 */
export const deleteFoundNothing = (err: unknown): boolean => loginRefusalCode(err) === 'WFL-00006'

/**
 * Review of spec 5059: the page a list should move to when the one it shows came back empty while logins remain (the
 * last row of the last page was deleted, or an upload/another user shrank the list) — else null (stay). Ticket 149's clamp.
 */
export function emptiedPageTarget(data: { page: number; rows: readonly unknown[]; pageSize: number; totalCount: number }): number | null {
  if (data.rows.length > 0 || data.page <= 1 || data.totalCount <= 0) return null
  const to = clampToLastPageWhenCurrentPageEmpties({ page: data.page, rowCount: 0, totalMatches: data.totalCount, pageSize: data.pageSize })
  return to !== data.page ? to : null
}
