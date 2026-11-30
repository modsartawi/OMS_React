/**
 * The Tawuniya referrals console's addresses (ticket 4567; `app/insurance-routes.tsx` mounts them) Pure.
 */

export const REFERRALS_PATH = '/insurance/referrals'

/** One episode's case. Escaped all the same. */
export const referralCasePath = (episodeNumber: string) => `${REFERRALS_PATH}/${encodeURIComponent(episodeNumber)}`

/** An episode number as an address may name one: the partner mints it (`REF-292`), `VARCHAR(50)` on our rows. */
const EPISODE_NUMBER = /^[A-Za-z0-9_-]{1,50}$/

/**
 * The episode number an address names, trimmed; null when it cannot be one — and a null is never asked for: the page says
 * the address names no episode instead.
 */
export function episodeNumberOf(param: string | undefined): string | null {
  const typed = (param ?? '').trim()
  return EPISODE_NUMBER.test(typed) ? typed : null
}
