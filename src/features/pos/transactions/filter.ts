/**
 * The POS transaction search's criteria (ticket 1013; BackOffice spec 4695, door `GET PosTransactionConsole?q=&store=&from=&to=`):
 * read from the URL, written back to it, and turned into the query the door is asked. Pure.
 *
 * - `q` is one value — a mobile, a receipt number, a ZATCA invoice number, a delivery or order number, or a
 *   `TransactionId`. The SERVER decides which key it is and says so (`matchedAs`); the screen never guesses. It is
 *   required: an empty box does not search.
 * - `store` narrows any key (a receipt number two stores share).
 * - Days are local `yyyy-MM-dd`, inclusive, on `OpenedAt` (`no-utc-time`). Both blank: a mobile covers the last 90 days,
 *   every other key is unbounded — the server's rule. A range that runs backwards is the server's refusal, so it is not
 *   asked for.
 */
import { windowProblem } from '@/core/util/date-window'

export interface Criteria {
  q: string
  /** A store code, upper-cased; '' = every store. */
  store: string
  /** `yyyy-MM-dd`, local, inclusive; '' = the server's default. */
  from: string
  to: string
}

export type SearchQuery = Criteria

export const NO_CRITERIA: Criteria = Object.freeze({ q: '', store: '', from: '', to: '' })

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
/** A day the address names, kept only when the calendar has it. */
const day = (v: string | null) => (v && DAY.test(v) && windowProblem(v, v, { maxDays: 1 }) === null ? v : '')

export function criteriaFromParams(params: URLSearchParams): Criteria {
  return {
    q: (params.get('q') ?? '').trim(),
    store: (params.get('store') ?? '').trim().toUpperCase(),
    from: day(params.get('from')),
    to: day(params.get('to')),
  }
}

export function criteriaToParams(c: Criteria): URLSearchParams {
  const p = new URLSearchParams()
  if (c.q.trim()) p.set('q', c.q.trim())
  if (c.store.trim()) p.set('store', c.store.trim().toUpperCase())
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
  return { q, store: c.store.trim().toUpperCase(), from: c.from, to: c.to }
}

/** Whether Search would ask the very query already on screen: the address does not change, so the page refetches. */
export function isSameSearch(next: SearchQuery | null, current: SearchQuery | null): boolean {
  return next !== null && current !== null && next.q === current.q && next.store === current.store && next.from === current.from && next.to === current.to
}
