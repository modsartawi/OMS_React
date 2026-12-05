import { HandHeart, ListTodo } from 'lucide-react'
// Special requests' grants (BackOffice spec 4780 / 4781 seed: raise `SpecialRequests:01`, view all `:03`).
import { canOpenSpecialRequests } from '@/core/special-requests/access'
import { SR_AREA_PATH, SR_STORE_PATH } from '@/core/special-requests/routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Special requests nav group (BackOffice spec 4780): `/special-requests/*` is a new URL prefix and a new nav group,
 * placed once in `menu-model.ts`. Labels live in `special-requests` (the area's first feature holds the area's words,
 * `menu.*`). Each leaf on its own predicate — fails closed, and the group drops when no leaf is visible.
 *
 * Oms 1047: the store's page (its requests, raise one, one request's page). Oms 1048 adds the insurance list, the
 * purchasing list and all requests here.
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
  ],
}
