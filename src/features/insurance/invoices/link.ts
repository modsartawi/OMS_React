/**
 * Where an insurance invoice row sends the team to finish it (ticket 1012, BackOffice 4651's `linkKind`). Pure.
 *
 * The server decides WHETHER a row has somewhere to go (Invoiced, fully returned, undispense not Done) and WHICH page; this
 * decides whether the reader may open it. A live link only for a holder of the page it opens — `Nphies:03` for the
 * undispense page, `InsuranceReferralSupport:03` for a referral case. Anyone else gets a hint naming what to ask for
 * (the authorization ID, the episode number) instead of a link that would refuse them.
 */
import { canOpenNphies } from '@/core/nphies/access'
import type { Permissions } from '@/core/permissions'
import { canOpenReferralCase } from './access'
import type { InvoiceRow } from './wire'

/** The undispense page (spec 3208); `?authId=` opens it on one authorization in every state. */
export const undispensePath = (authorizationId: string) => `/nphies/undispense?authId=${encodeURIComponent(authorizationId)}`
/** One episode's case on the Tawuniya console (BackOffice spec 4563). */
export const referralCasePath = (episodeNumber: string) => `/insurance/referrals/${encodeURIComponent(episodeNumber)}`

export type FinishLink = { to: string } | { hint: 'undispense' | 'referral'; value: string } | null

export function finishLink(row: Pick<InvoiceRow, 'linkKind' | 'authorizationId' | 'episodeNumber'>, p: Permissions): FinishLink {
  if (row.linkKind === 'undispense') {
    const authId = row.authorizationId.trim()
    if (!authId) return null
    return canOpenNphies(p) ? { to: undispensePath(authId) } : { hint: 'undispense', value: authId }
  }
  if (row.linkKind === 'referral') {
    const episode = (row.episodeNumber ?? '').trim()
    if (!episode) return null
    return canOpenReferralCase(p) ? { to: referralCasePath(episode) } : { hint: 'referral', value: episode }
  }
  return null
}
