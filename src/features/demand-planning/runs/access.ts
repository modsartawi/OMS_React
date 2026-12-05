/**
 * Demand planning's grants (BackOffice spec 4700), read off the one permissions answer (oms 914):
 * `BackOfficeScreen[DemandPlanning, 03]` to see, `06` to start a run, `02` to release (roles `DEMAND_PLANNING_VIEWER`,
 * `_PLANNER`, `_RELEASER`; BackOffice `Seed-DemandPlanning-Screen-Authorization.sql`). Apart from `./api` so the menu leaf,
 * imported eagerly, costs the main bundle only this. Every door checks its grant again.
 */
import type { Permissions } from '@/core/permissions'

/** `DemandPlanning:03` — the menu leaf and the page's gate. */
export const canOpenDemandPlanning = (p: Permissions): boolean => p.has('DemandPlanning:03')

/** `DemandPlanning:06` — the start form. */
export const canRunDemandPlanning = (p: Permissions): boolean => p.has('DemandPlanning:06')

/** `DemandPlanning:02` — preview, confirm and download a release. */
export const canReleaseDemandPlanning = (p: Permissions): boolean => p.has('DemandPlanning:02')

/**
 * `DemandPlanningMasters:01` — propose a change to the masters (BackOffice 4730, `DemandPlanningMastersGrants.Propose`;
 * roles in `Seed-DemandPlanning-Masters-Authorization.sql`). The forms that open a change request (oms 1031, 1032).
 */
export const canProposeMasters = (p: Permissions): boolean => p.has('DemandPlanningMasters:01')

/**
 * `DemandPlanningMasters:02` — approve or refuse a change request (oms 1033, BackOffice 4730 `DemandPlanningMastersGrants.Approve`,
 * the planner's lead). The routes need it for every request.
 */
export const canApproveMasters = (p: Permissions): boolean => p.has('DemandPlanningMasters:02')

/** `DemandPlanningMasters:06` — a request above the store threshold (approver `category`) also needs it: the category manager's. */
export const canApproveMastersAbove = (p: Permissions): boolean => p.has('DemandPlanningMasters:06')
