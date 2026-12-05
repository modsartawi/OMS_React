import { HandHeart, ListChecks, ListTodo, PackageSearch, ShieldCheck, Undo2 } from 'lucide-react'
// Special requests' grants (BackOffice spec 4780 / 4781 seed: raise `SpecialRequests:01`, view all `:03`).
import {
  canListSpecialRequestsInsurance,
  canListSpecialRequestsPurchasing,
  canOpenSpecialRequests,
  canViewAllSpecialRequests,
} from '@/core/special-requests/access'
import { SR_ALL_PATH, SR_AREA_PATH, SR_INSURANCE_PATH, SR_NOT_COLLECTED_PATH, SR_PURCHASING_PATH, SR_STORE_PATH } from '@/core/special-requests/routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Special requests nav group (BackOffice spec 4780): `/special-requests/*` is a new URL prefix and a new nav group,
 * placed once in `menu-model.ts`. Labels live in `special-requests` (the area's first feature holds the area's words,
 * `menu.*`). Each leaf on its own predicate — fails closed, and the group drops when no leaf is visible.
 *
 * Oms 1047: the store's page (its requests, raise one, one request's page). Oms 1048: the insurance list, the purchasing
 * list and all requests, each behind its own list grant.
 */
export const SPECIAL_REQUESTS_MENU: ShellMenuItem = {
  labelKey: 'special-requests:menu.group',
  icon: HandHeart,
  items: [
    // oms 1047 · The store's requests (`/special-requests/store`), raising one (`…/store/new`) and one request's page
    // (`/special-requests/requests/:id`, until 1048's lists claim their own leaves). Raise or view all.
    {
      labelKey: 'special-requests:menu.store',
      icon: ListTodo,
      routerLink: SR_STORE_PATH,
      activePrefix: [SR_STORE_PATH, `${SR_AREA_PATH}/requests`],
      requires: canOpenSpecialRequests,
    },
    // oms 1048 · The insurance team's list: oldest first, approve / send back / refuse. `SpecialRequestsInsurance:03`.
    {
      labelKey: 'special-requests:menu.insurance',
      icon: ShieldCheck,
      routerLink: SR_INSURANCE_PATH,
      requires: canListSpecialRequestsInsurance,
    },
    // oms 1048 · Purchasing's list: lines waiting for stock, set an expected day / code / refuse. `SpecialRequestsPurchasing:03`.
    {
      labelKey: 'special-requests:menu.purchasing',
      icon: PackageSearch,
      routerLink: SR_PURCHASING_PATH,
      requires: canListSpecialRequestsPurchasing,
    },
    // oms 1048 · All requests, every store's, filtered by state, store, item and age. `SpecialRequests:03`.
    {
      labelKey: 'special-requests:menu.all',
      icon: ListChecks,
      routerLink: SR_ALL_PATH,
      requires: canViewAllSpecialRequests,
    },
    // BackOffice spec 4780 review R6 · Stock not collected: lines to return or transfer. Raise (the reader's stores) or view all
    // (every store) - the server's `SpecialRequests/NotCollected` admits the same two; a list grant alone does not.
    {
      labelKey: 'special-requests:menu.notCollected',
      icon: Undo2,
      routerLink: SR_NOT_COLLECTED_PATH,
      requires: canOpenSpecialRequests,
    },
  ],
}
