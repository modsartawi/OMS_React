/**
 * Store target change requests' grants (BackOffice spec 4974, ticket 4978, `Seed-StoreTargets-Authorization.sql`), read off
 * the one permissions answer (oms 914): `StoreTargetRequests:01` raises for the reader's stores (role
 * `STORE_TARGET_REQUESTS_STORE`; the stores are the store-user list or the reader's seat, never the session's store), `:02`
 * approves a step the hierarchy owes the reader (role `STORE_TARGET_REQUESTS_APPROVER`), `:03` reads the reader's stores'.
 * The target owner is `StoreTargets:02` (role `STORE_TARGETS_OWNER`: the approved list, decline, the reasons); `StoreTargets:03`
 * reads every store's. In core so the menu, the pages (web 1064) and the owner's pages (web 1063) read one predicate.
 * For drawing only: every door checks again, and the server's switch (`StoreTargets:Enabled`) answers 404 when off.
 */
import type { Permissions } from '@/core/permissions'

/** `StoreTargetRequests:01` — ask for a change for one of the reader's stores, and send it. */
export const canRaiseStoreTargetRequests = (p: Permissions): boolean => p.has('StoreTargetRequests:01')

/** `StoreTargetRequests:02` — approve or refuse a step owed to the reader (the supervisor, the area manager). */
export const canApproveStoreTargetRequests = (p: Permissions): boolean => p.has('StoreTargetRequests:02')

/** `StoreTargets:02` — the target owner: answer approved requests, keep the reasons. */
export const canMaintainStoreTargets = (p: Permissions): boolean => p.has('StoreTargets:02')

/** `StoreTargets:03` — read every store's targets and requests. */
export const canViewAllStoreTargets = (p: Permissions): boolean => p.has('StoreTargets:03')

/** The requests' page and one request's page: any grant the server's reads admit (Raise, Approve, View, ViewAll, Maintain). */
export const canOpenStoreTargetRequests = (p: Permissions): boolean =>
  canRaiseStoreTargetRequests(p) ||
  canApproveStoreTargetRequests(p) ||
  p.has('StoreTargetRequests:03') ||
  canViewAllStoreTargets(p) ||
  canMaintainStoreTargets(p)

/** The target owner's month and a store's month (web 1063): the owner, or a reader of every store's targets. */
export const canOpenStoreTargetMonth = (p: Permissions): boolean => canMaintainStoreTargets(p) || canViewAllStoreTargets(p)

/** A store user's own target (web 1063 `Mine`): a reader of their stores' requests (raise, approve or view). */
export const canReadOwnStoreTarget = (p: Permissions): boolean =>
  canRaiseStoreTargetRequests(p) || canApproveStoreTargetRequests(p) || p.has('StoreTargetRequests:03')
