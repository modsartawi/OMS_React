/**
 * Special requests' grants (BackOffice spec 4780, ticket 4781 / 4782 / 4784, `Seed-SpecialRequests-Authorization.sql`), read
 * off the one permissions answer (oms 914): `SpecialRequests:01` raises for the reader's stores (role
 * `SPECIAL_REQUESTS_STORE`; the stores are the demand planning store-user list or the reader's seat, never the session's
 * store), `SpecialRequests:03` reads every store's (role `SPECIAL_REQUESTS_VIEW_ALL`). The insurance team's and
 * purchasing's lists are 1048's. In core so the menu, the store's page (1047) and the lists (1048) read one predicate.
 * For drawing only: every door checks again, and the server's switch (`SpecialRequests:Enabled`) answers 404 when off.
 */
import type { Permissions } from '@/core/permissions'

/** `SpecialRequests:01` — raise a customer's request for one of the reader's stores, follow it, hand it over. */
export const canRaiseSpecialRequests = (p: Permissions): boolean => p.has('SpecialRequests:01')

/** `SpecialRequests:03` — read every store's requests (the customer masked outside the reader's stores). */
export const canViewAllSpecialRequests = (p: Permissions): boolean => p.has('SpecialRequests:03')

/** The store's page (`/special-requests/store`) and one request's page: Raise or ViewAll (the doors admit either). */
export const canOpenSpecialRequests = (p: Permissions): boolean => canRaiseSpecialRequests(p) || canViewAllSpecialRequests(p)
