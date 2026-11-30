/**
 * The Bupa Care Connect console's grants (ticket 4569, BackOffice spec 4563), read off the ONE permissions answer (oms 914).
 * BackOffice 4568's seed: the CONTROLLER `CareConnectSupport` — 03 view (the list, a case, the menu leaf), 01 manage (the
 * aging setting). Apart from `./api` so the menu, which imports it eagerly, costs the main bundle only this.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing. The gate hides; every door still refuses.
 */
import type { Permissions } from '@/core/permissions'

/** `CareConnectSupport:03` (View): the list, a case's page, and the menu leaf. */
export const canViewCareConnect = (p: Permissions): boolean => p.has('CareConnectSupport:03')

/** `CareConnectSupport:01` (Manage): the aging days, read and changed. */
export const canManageCareConnect = (p: Permissions): boolean => p.has('CareConnectSupport:01')
