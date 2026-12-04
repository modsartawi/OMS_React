import { ClipboardList, PackagePlus, Store } from 'lucide-react'
// The Other orders pages' grant (BackOffice 4738's seed, `DemandPlanningOtherOrders:03`).
import { canViewOpening, canViewOtherOrders } from '@/features/demand-planning/other-orders/access'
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
    // oms 1037 · Opening orders (`/demand-planning/other-orders/opening`): a new store's first stock, released in parts.
    {
      labelKey: 'demand-planning-other-orders:opening.menu',
      icon: Store,
      routerLink: '/demand-planning/other-orders/opening',
      activePrefix: '/demand-planning/other-orders/opening',
      requires: canViewOpening,
    },
  ],
}
