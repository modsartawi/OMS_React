/**
 * Dead stock (oms 1051, BackOffice spec 4802): who sees the pages, and when the server draws none of them. In core
 * because two features read them: demand planning (the pages and the menu) and the command center (its cards link to the
 * list only for a reader who may open it, oms 1052).
 *
 * - The grants are the dead stock's own, `BackOfficeScreen[DemandPlanningDeadStock, …]` (BackOffice 4803's seed,
 *   `Seed-DemandPlanning-DeadStock-Authorization.sql`): `01` view, `02` approve a return inside the approver's region,
 *   `03` widens a holder of `02` to every store, `06` mark an item that sells nowhere.
 * - WHICH return a holder may decide is the server's (`canApprove` on each return): the web never works out a region.
 * - Every dead-stock route is absent (a bare 404, no error code) while its switch is off: the page then says "switched
 *   off" and draws nothing else. A coded 404 (`DP-RETURN-NOT-FOUND`) is a refusal, not the switch.
 */
import { ApiError, apiErrorCode } from '@/core/api'
import type { Permissions } from '@/core/permissions'

/** `DemandPlanningDeadStock:01` — the dead-stock pages (a store's list, the returns). */
export const canViewDeadStock = (p: Permissions): boolean => p.has('DemandPlanningDeadStock:01')

/**
 * `DemandPlanningDeadStock:02` — approve, refuse or resend a return (the server says which ones). `:03` alone approves
 * nothing: it only widens a holder of `:02` from their region to every store, and that is the server's to work out.
 */
export const canApproveDeadStockReturns = (p: Permissions): boolean => p.has('DemandPlanningDeadStock:02')

/** `DemandPlanningDeadStock:06` — mark an item that sells nowhere (oms 1052). */
export const canMarkDeadStock = (p: Permissions): boolean => p.has('DemandPlanningDeadStock:06')

/**
 * The code of a refusal (`DP-RETURN-*`, `DP-DEAD-*`): the error line's, else the refusal's `data.code`; '' for a failure
 * with no code (the network, a 500).
 */
export function refusalCode(err: unknown): string {
  const data = err instanceof ApiError ? err.data : null
  return apiErrorCode(err) || (data && typeof data === 'object' && 'code' in data ? String((data as { code: unknown }).code) : '')
}

/** The route is not mapped: its switch is off. */
export const deadStockAbsent = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)
