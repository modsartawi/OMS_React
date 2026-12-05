import { BellRing, ClipboardList, Megaphone, PackagePlus, Siren, Store } from 'lucide-react'
// The Other orders pages' grant (BackOffice 4738's seed, `DemandPlanningOtherOrders:03`).
import { canViewOpening, canViewOtherOrders, canViewPushes } from '@/features/demand-planning/other-orders/access'
// The urgent requests' grants (BackOffice 4743's seed: raise `DemandPlanningUrgent:01`, view `:03`, admin `:06`).
import { canOpenUrgentPlanner, canRaiseUrgent } from '@/features/demand-planning/other-orders/urgent-access'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * Demand planning's Other orders group (BackOffice spec 4716, oms 1035): the extra orders that go through the same release
 * as the regular order. Placed once, inside the Demand planning group in `menu-model.ts`; declared here, with its labels in
 * its own namespace (`demand-planning-other-orders`), so spec 4715's regrouping of that menu does not collide with it.
 * `/demand-planning/other-orders/*` is its URL prefix and `features/demand-planning/other-orders/` its folder.
 *
 * Oms 1036-1038 add Pushes, Opening orders and Urgent requests here, each leaf on its own predicate. The group drops when
 * no leaf is visible.
 */
export const OTHER_ORDERS_MENU: ShellMenuItem = {
  labelKey: 'demand-planning-other-orders:menu.group',
  icon: PackagePlus,
  items: [
    // oms 1035 · Manual orders (`/demand-planning/other-orders/manual`): enter, approve, cancel; each line's run.
    {
      labelKey: 'demand-planning-other-orders:menu.manual',
      icon: ClipboardList,
      routerLink: '/demand-planning/other-orders/manual',
      activePrefix: '/demand-planning/other-orders/manual',
      requires: canViewOtherOrders,
    },
    // oms 1036 · Pushes (`/demand-planning/other-orders/pushes`): plan a push, see it store by store, approve it, read how it sold.
    {
      labelKey: 'demand-planning-other-orders:push.menu',
      icon: Megaphone,
      routerLink: '/demand-planning/other-orders/pushes',
      activePrefix: '/demand-planning/other-orders/pushes',
      requires: canViewPushes,
    },
    // oms 1037 · Opening orders (`/demand-planning/other-orders/opening`): a new store's first stock, released in parts.
    {
      labelKey: 'demand-planning-other-orders:opening.menu',
      icon: Store,
      routerLink: '/demand-planning/other-orders/opening',
      activePrefix: '/demand-planning/other-orders/opening',
      requires: canViewOpening,
    },
    // oms 1038 · Urgent requests (`/demand-planning/other-orders/urgent`): the planner's list of the day; approve, reduce, refuse.
    // Lit for the admin (`:06`) too: the Store users tab lives on this page.
    {
      labelKey: 'demand-planning-other-orders:menu.urgent',
      icon: Siren,
      routerLink: '/demand-planning/other-orders/urgent',
      // Exact: the store's page below sits under this address and is its own leaf.
      exact: true,
      requires: canOpenUrgentPlanner,
    },
    // oms 1038 · Urgent request (`…/urgent/store`): a store user raises one for their own store and reads the answer.
    {
      labelKey: 'demand-planning-other-orders:menu.urgentStore',
      icon: BellRing,
      routerLink: '/demand-planning/other-orders/urgent/store',
      activePrefix: '/demand-planning/other-orders/urgent/store',
      requires: canRaiseUrgent,
    },
  ],
}
