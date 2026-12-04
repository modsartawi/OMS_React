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

// Opening orders (oms 1037, BackOffice 4742): their own controller, `DemandPlanningOpening` (roles
// `DEMAND_PLANNING_OPENING_ENTRY`, `DEMAND_PLANNING_OPENING_APPROVER`; `Seed-DemandPlanning-Opening-Authorization.sql`).

/** `DemandPlanningOpening:03` — the Opening orders leaf and the page's gate. */
export const canViewOpening = (p: Permissions): boolean => p.has('DemandPlanningOpening:03')

/** `DemandPlanningOpening:01` — generate an order, change its lines, release and cancel parts, finish it. */
export const canEnterOpening = (p: Permissions): boolean => p.has('DemandPlanningOpening:01')

/** `DemandPlanningOpening:02` — approve another planner's part. */
export const canApproveOpening = (p: Permissions): boolean => p.has('DemandPlanningOpening:02')

// Pushes (oms 1036, BackOffice 4740 / 4741 / 4744): their own controller, `DemandPlanningPushes` (roles
// `DEMAND_PLANNING_PUSH_PLANNER`, `DEMAND_PLANNING_PUSH_APPROVER`; `Seed-DemandPlanning-Pushes-Authorization.sql`).

/** `DemandPlanningPushes:03` — the Pushes leaf and the page's gate (plans, the store-by-store view, the measured pushes). */
export const canViewPushes = (p: Permissions): boolean => p.has('DemandPlanningPushes:03')

/** `DemandPlanningPushes:01` — plan a push: preview, upload, save, change and cancel a plan. */
export const canPlanPushes = (p: Permissions): boolean => p.has('DemandPlanningPushes:01')

/** `DemandPlanningPushes:02` — approve another planner's plan. */
export const canApprovePushes = (p: Permissions): boolean => p.has('DemandPlanningPushes:02')
