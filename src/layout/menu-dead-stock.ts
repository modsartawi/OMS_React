import { ChartLine, PackageSearch, PackageX, Undo2 } from 'lucide-react'
// The dead stock's own view grant (BackOffice 4803's seed, `DemandPlanningDeadStock:01`).
import { canViewDeadStock } from '@/core/demand-planning-dead-stock'
import {
  DEAD_STOCK_FIGURES_PATH,
  DEAD_STOCK_PATH,
  DEAD_STOCK_RETURNS_PATH,
  DEAD_STOCK_SELLS_NOWHERE_PATH,
} from '@/core/demand-planning-routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * Demand planning's Dead stock group (BackOffice spec 4802, oms 1051): the stock that no longer sells, store by store, and
 * the returns to the warehouse. Placed once, inside the Demand planning group in `menu-model.ts`, right after Other orders;
 * declared here, with its labels in its own namespace (`demand-planning-dead-stock`), so another spec's edits to that menu
 * and its locale do not collide with it. `/demand-planning/dead-stock/*` is its URL prefix and
 * `features/demand-planning/dead-stock/` its folder.
 *
 * Oms 1052 added the chain's figures and the items that sell nowhere, behind the same view grant (marking an item needs
 * `:06`, and the page shows it). The group drops when no leaf is visible.
 */
export const DEAD_STOCK_MENU: ShellMenuItem = {
  labelKey: 'demand-planning-dead-stock:menu.group',
  icon: PackageX,
  // The group's own address is its first page: the rail draws a nested group, with its leaves, only when it has one.
  routerLink: DEAD_STOCK_PATH,
  items: [
    // oms 1051 · Store list (`/demand-planning/dead-stock`): a store's dead lines, the largest value first, each with its route.
    {
      labelKey: 'demand-planning-dead-stock:menu.list',
      icon: PackageX,
      routerLink: DEAD_STOCK_PATH,
      // Exact: the returns page below sits under this address and is its own leaf.
      exact: true,
      requires: canViewDeadStock,
    },
    // oms 1051 · Returns to the warehouse (`…/dead-stock/returns`): approve or refuse a proposed return, follow it to the receipt.
    {
      labelKey: 'demand-planning-dead-stock:menu.returns',
      icon: Undo2,
      routerLink: DEAD_STOCK_RETURNS_PATH,
      activePrefix: DEAD_STOCK_RETURNS_PATH,
      requires: canViewDeadStock,
    },
    // oms 1052 · Figures (`…/dead-stock/figures`): the value by region and store, 13 weeks of entries and exits, the two measures.
    {
      labelKey: 'demand-planning-dead-stock:menu.figures',
      icon: ChartLine,
      routerLink: DEAD_STOCK_FIGURES_PATH,
      activePrefix: DEAD_STOCK_FIGURES_PATH,
      requires: canViewDeadStock,
    },
    // oms 1052 · Items that sell nowhere (`…/dead-stock/sells-nowhere`): one list for each category manager, with the mark.
    {
      labelKey: 'demand-planning-dead-stock:menu.sellsNowhere',
      icon: PackageSearch,
      routerLink: DEAD_STOCK_SELLS_NOWHERE_PATH,
      activePrefix: DEAD_STOCK_SELLS_NOWHERE_PATH,
      requires: canViewDeadStock,
    },
  ],
}
