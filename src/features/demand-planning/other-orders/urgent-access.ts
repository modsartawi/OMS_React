/**
 * The urgent requests' grants (BackOffice spec 4716, ticket 4743), read off the one permissions answer (oms 914):
 * `BackOfficeScreen[DemandPlanningUrgent, 01]` to raise (a store user, role `DEMAND_PLANNING_URGENT_STORE`), `03` to see
 * every store's requests and `02` to answer them (role `DEMAND_PLANNING_URGENT_PLANNER`), `06` to keep the list of stores
 * each store user raises for (role `DEMAND_PLANNING_URGENT_ADMIN`); BackOffice `Seed-DemandPlanning-Urgent-Authorization.sql`.
 * A store user also needs `DpUrgentStoreUser` lines: the server lists only those stores. Apart from `./urgent-api` so the
 * menu leaves, imported eagerly, cost the main bundle only this. Every door checks its grant again.
 */
import type { Permissions } from '@/core/permissions'

/** `DemandPlanningUrgent:01` — the store's Urgent request page: raise, and read the answers. */
export const canRaiseUrgent = (p: Permissions): boolean => p.has('DemandPlanningUrgent:01')

/** `DemandPlanningUrgent:03` — the planner's Urgent requests page. */
export const canViewUrgent = (p: Permissions): boolean => p.has('DemandPlanningUrgent:03')

/** `DemandPlanningUrgent:02` — approve, reduce or refuse a request. */
export const canAnswerUrgent = (p: Permissions): boolean => p.has('DemandPlanningUrgent:02')

/** `DemandPlanningUrgent:06` — the store users tab (on the planner's page). */
export const canAdminUrgent = (p: Permissions): boolean => p.has('DemandPlanningUrgent:06')

/**
 * The planner's Urgent requests page (and its menu leaf): the view grant, or the admin grant alone (oms 1038 review). The
 * owner chose an admin-filled store-user table; an admin who cannot reach it leaves every store user at "ask your admin".
 */
export const canOpenUrgentPlanner = (p: Permissions): boolean => canViewUrgent(p) || canAdminUrgent(p)

export type UrgentTab = 'toAnswer' | 'answered' | 'storeUsers'

/** The tabs a reader of the planner's page has: the two lists with `:03`, Store users with `:06`. */
export function urgentTabs(p: Permissions): UrgentTab[] {
  return [...(canViewUrgent(p) ? (['toAnswer', 'answered'] as const) : []), ...(canAdminUrgent(p) ? (['storeUsers'] as const) : [])]
}
