/**
 * Store transfers (oms 1040, BackOffice spec 4717): who sees the additions, and when the server draws none of them.
 * In core because two features read them: demand planning (beside an owed line) and the command center (its two cards
 * link to the Proposals page only for a reader who may open it).
 *
 * - The view grant is the transfers' own, `BackOfficeScreen[DemandPlanningTransfers, 01]` (BackOffice 4747 D10; roles
 *   `DEMAND_PLANNING_TRANSFERS_VIEWER` / `_APPROVER`), not demand planning's `DemandPlanning:03`.
 * - Every transfers route is absent (404) unless `DemandPlanning:Transfers` is `X` (and the area's own switch): a 404 is
 *   "switched off", and the page draws nothing for it, not an error.
 */
import { ApiError } from '@/core/api'
import type { Permissions } from '@/core/permissions'

/** `DemandPlanningTransfers:01` — the transfers view (the Proposals page, the giving store beside an owed line). */
export const canViewTransfers = (p: Permissions): boolean => p.has('DemandPlanningTransfers:01')

/** `DemandPlanningTransfers:02` — approve or refuse a trip (oms 1039). */
export const canApproveTransfers = (p: Permissions): boolean => p.has('DemandPlanningTransfers:02')

/**
 * How a trip's giver was paired with its receiver, as the words' key (`sameCity` / `sameRegion`), the same on every screen
 * that names it; null for a value this build does not know, which draws nothing.
 */
export function pairedByKey(pairedBy: string | null | undefined): 'sameCity' | 'sameRegion' | null {
  const p = (pairedBy ?? '').trim().toLowerCase()
  return p === 'city' ? 'sameCity' : p === 'region' ? 'sameRegion' : null
}

/** The route is not mapped: the transfers switch is off. */
export const transfersAbsent = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404
