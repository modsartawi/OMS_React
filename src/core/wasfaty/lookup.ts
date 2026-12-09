/**
 * The Wasfaty look-ups by reference (oms 1066, BackOffice 5011): what the page shows for one reference, as a pure reading
 * of the query. Both look-ups (erxs, approvals) share it, so "nothing found" and "the service did not answer" are told
 * apart in ONE place:
 *
 * - a 200 with `[]` is **nothing found** — the service answered, it has nothing under that reference;
 * - `WSF-INQ-02` is **the Wasfaty service did not answer** (timeout, refused, non-2xx, unreadable) — a retry, not an
 *   empty answer;
 * - `WSF-INQ-03` is **not configured** (`Wasfaty:BaseUrl` empty on the host) — an administrator, not a retry;
 * - anything else (a blank reference's `WSF-INQ-01`, a network failure, a 403) is a plain failure with the server's words.
 *
 * The address carries the look-up: `?ref=<reference>&open=<row id>`, so a link reopens the same reference and drill-down.
 */
import { apiErrorCode } from '@/core/api'

export const WASFATY_INQUIRY_ERRORS = {
  blankReference: 'WSF-INQ-01',
  serviceDown: 'WSF-INQ-02',
  notConfigured: 'WSF-INQ-03',
} as const

export type LookupState<T> =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'found'; rows: T[] }
  | { kind: 'nothingFound' }
  | { kind: 'serviceDown' }
  | { kind: 'notConfigured' }
  | { kind: 'failed'; error: unknown }

/** The slice of a react-query result the reading needs. */
export interface LookupQuery<T> {
  status: 'pending' | 'error' | 'success'
  data?: T[]
  error?: unknown
  /** True while a (re)read is on its way — a Search after a failure shows "reading", not the old failure (review O8). */
  isFetching?: boolean
}

export function lookupState<T>(reference: string, query: LookupQuery<T>): LookupState<T> {
  if (!reference.trim()) return { kind: 'idle' }
  if (query.status === 'error') {
    if (query.isFetching) return { kind: 'reading' }
    const code = apiErrorCode(query.error)
    if (code === WASFATY_INQUIRY_ERRORS.serviceDown) return { kind: 'serviceDown' }
    if (code === WASFATY_INQUIRY_ERRORS.notConfigured) return { kind: 'notConfigured' }
    return { kind: 'failed', error: query.error }
  }
  if (query.status === 'pending' || !query.data) return { kind: 'reading' }
  return query.data.length === 0 ? { kind: 'nothingFound' } : { kind: 'found', rows: query.data }
}

/** The look-up as the address holds it. */
export interface LookupAddress {
  ref: string
  /** The row whose drill-down is open, or null. */
  open: number | null
}

export function lookupFromParams(params: URLSearchParams): LookupAddress {
  const open = Number(params.get('open'))
  return { ref: (params.get('ref') ?? '').trim(), open: Number.isInteger(open) && open > 0 ? open : null }
}

export function lookupToParams(address: LookupAddress): URLSearchParams {
  const params = new URLSearchParams()
  if (address.ref) params.set('ref', address.ref)
  if (address.ref && address.open !== null) params.set('open', String(address.open))
  return params
}

/** The address of `path` with a reference (and a row) open — the drill-down link a grid row carries. */
export const lookupHref = (path: string, address: LookupAddress): string => {
  const query = lookupToParams(address).toString()
  return query ? `${path}?${query}` : path
}
