/**
 * The insurance invoices screen's grants (ticket 1012, BackOffice spec 4649), read off the ONE permissions answer (oms
 * 914). BackOffice 4650's seed: the CONTROLLER `InsuranceInvoiceLookup`, COMMAND 03 only — the screen acts on nothing.
 * Apart from `./api` so the menu, which imports it eagerly, costs the main bundle only this.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing. The gate hides; the door still refuses.
 */
import type { Permissions } from '@/core/permissions'

/** `InsuranceInvoiceLookup:03` (View): the search, the page and the menu leaf. */
export const canViewInsuranceInvoices = (p: Permissions): boolean => p.has('InsuranceInvoiceLookup:03')

/**
 * `InsuranceReferralSupport:03`: a referral row's link to its case on the Tawuniya console. The console's own predicate
 * lives in its feature, which this one may not import (feature-structure); the key is the same one its page gates on.
 */
export const canOpenReferralCase = (p: Permissions): boolean => p.has('InsuranceReferralSupport:03')
