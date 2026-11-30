/**
 * The aging setting (ticket 4569; BackOffice 4568 `GET`/`PUT CareConnectSupport/Settings { agingDays }`): N, the days
 * after landing an order not yet invoiced starts to need attention. Pure: the page reads its problem from here, and the
 * call sends only a body this module made.
 *
 * The range is BackOffice 4568's (`MinAgingDays` 1 – `MaxAgingDays` 30, a whole number) and lives HERE, so a value out of
 * range is refused on the page and never reaches the door; the server refuses it again (`CARE_CONNECT_SETTING_INVALID`).
 */
export const AGING_MIN = 1
export const AGING_MAX = 30

export type AgingProblem = 'missing' | 'notNumber' | 'notWhole' | 'outOfRange'

/** The problem with the days as typed, or null when they can be sent. */
export function agingProblem(draft: string): AgingProblem | null {
  const typed = draft.trim()
  if (typed === '') return 'missing'
  const value = Number(typed)
  if (!Number.isFinite(value)) return 'notNumber'
  if (!Number.isInteger(value)) return 'notWhole'
  if (value < AGING_MIN || value > AGING_MAX) return 'outOfRange'
  return null
}

/** The `PUT` body, or null — nothing is sent — when the value has a problem or is the one saved. */
export function agingBody(draft: string, saved: number): { agingDays: number } | null {
  if (agingProblem(draft) !== null) return null
  const value = Number(draft.trim())
  return value === saved ? null : { agingDays: value }
}
