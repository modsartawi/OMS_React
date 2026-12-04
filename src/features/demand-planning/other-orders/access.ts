/**
 * The other orders' grants (BackOffice spec 4716, ticket 4738), read off the one permissions answer (oms 914):
 * `BackOfficeScreen[DemandPlanningOtherOrders, 03]` to see, `01` to enter and cancel, `02` to approve (roles
 * `DEMAND_PLANNING_ORDER_ENTRY`, `DEMAND_PLANNING_ORDER_APPROVER`; BackOffice
 * `Seed-DemandPlanning-OtherOrders-Authorization.sql`). Apart from `./api` so the menu leaf, imported eagerly, costs the
 * main bundle only this. Every door checks its grant again; the author of an order is refused its approval there too.
 */
import type { Permissions } from '@/core/permissions'

/** `DemandPlanningOtherOrders:03` — the Other orders leaves and the pages' gate. */
export const canViewOtherOrders = (p: Permissions): boolean => p.has('DemandPlanningOtherOrders:03')

/** `DemandPlanningOtherOrders:01` — enter, change and cancel an order. */
export const canEnterOtherOrders = (p: Permissions): boolean => p.has('DemandPlanningOtherOrders:01')

/** `DemandPlanningOtherOrders:02` — approve another planner's order. */
export const canApproveOtherOrders = (p: Permissions): boolean => p.has('DemandPlanningOtherOrders:02')
