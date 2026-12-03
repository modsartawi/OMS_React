/**
 * The insurance invoices search's criteria (ticket 1012; BackOffice 4650 `GET InsuranceInvoiceLookup?q=&from=&to=`): read
 * from the URL, written back to it, and turned into the query the door is asked. Pure.
 *
 * - `q` is one value — an approval number, an authorization ID or a patient ID — matched exactly against all three by the
 *   server. It is required: an empty box does not search.
 * - Days are local `yyyy-MM-dd`, inclusive (`no-utc-time`). Both blank: approvals and authorizations are unbounded, a
 *   patient covers the last 90 days. A given side (even one) applies to all three keys. A range that runs backwards is the
 *   server's `RANGE_REVERSED`, so it is not asked for.
 */
import { windowProblem } from '@/core/util/date-window'

export interface Criteria {
  q: string
  /** `yyyy-MM-dd`, local, inclusive; '' = the server's default. */
  from: string
  to: string
}

export type SearchQuery = Criteria

export const NO_CRITERIA: Criteria = Object.freeze({ q: '', from: '', to: '' })

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
/** A day the address names, kept only when the calendar has it. */
const day = (v: string | null) => (v && DAY.test(v) && windowProblem(v, v, { maxDays: 1 }) === null ? v : '')

export function criteriaFromParams(params: URLSearchParams): Criteria {
  return { q: (params.get('q') ?? '').trim(), from: day(params.get('from')), to: day(params.get('to')) }
}

export function criteriaToParams(c: Criteria): URLSearchParams {
  const p = new URLSearchParams()
  if (c.q.trim()) p.set('q', c.q.trim())
  if (c.from) p.set('from', c.from)
  if (c.to) p.set('to', c.to)
  return p
}

/** Why the dates are not asked for: the To is before the From. A one-sided range is never a problem. */
export function rangeProblem(c: Pick<Criteria, 'from' | 'to'>): 'reversed' | null {
  return c.from && c.to && c.from > c.to ? 'reversed' : null
}

/** The door's query, or null when there is nothing to ask: an empty box, or a range that runs backwards. */
export function searchQuery(c: Criteria): SearchQuery | null {
  const q = c.q.trim()
  if (!q || rangeProblem(c) !== null) return null
  return { q, from: c.from, to: c.to }
}

/**
 * Whether Search would ask the very query already on screen. The address does not change then, so the page asks the door
 * again itself (a re-search after a return or an undispense lands must not be a silent no-op).
 */
export function isSameSearch(next: SearchQuery | null, current: SearchQuery | null): boolean {
  return next !== null && current !== null && next.q === current.q && next.from === current.from && next.to === current.to
}
