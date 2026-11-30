/**
 * The Tawuniya referrals console's grants (ticket 4567, BackOffice spec 4563), read off the ONE permissions answer (oms
 * 914). BackOffice 4564's seed: the CONTROLLER `InsuranceReferralSupport` — 03 view (the list, a case, the menu leaf), 06
 * act (give back, settle by hand, re-send). Apart from `./api` so the menu, which imports it eagerly, costs the main bundle
 * only this.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing. The gate hides; every door still refuses.
 */
import type { Permissions } from '@/core/permissions'

/** `InsuranceReferralSupport:03` (View): the list, a case's page, and the menu leaf. */
export const canViewReferrals = (p: Permissions): boolean => p.has('InsuranceReferralSupport:03')

/** `InsuranceReferralSupport:06` (Act): give back, settle by hand, re-send. */
export const canActOnReferrals = (p: Permissions): boolean => p.has('InsuranceReferralSupport:06')
