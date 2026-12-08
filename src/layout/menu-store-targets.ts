import { CheckCheck, ClipboardList, ListChecks, MessageSquareReply, Target } from 'lucide-react'
// Store targets' grants (BackOffice spec 4974 / 4978 seed: requests raise 01 / approve 02 / view 03; the owner StoreTargets:02).
import { canApproveStoreTargetRequests, canMaintainStoreTargets, canOpenStoreTargetRequests } from '@/core/store-targets/access'
import { ST_ANSWERS_PATH, ST_APPROVALS_PATH, ST_REASONS_PATH, ST_REQUESTS_PATH } from '@/core/store-targets/routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Store targets nav group (BackOffice spec 4974): `/store-targets/*` is a new URL prefix and nav group, placed once in
 * `menu-model.ts`. Labels live in `store-targets` (`menu.*`). Each leaf on its own predicate — fails closed, and the group
 * drops when no leaf is visible. Oms 1064: the change requests. Web 1063 adds the target owner's month pages.
 */
export const STORE_TARGETS_MENU: ShellMenuItem = {
  labelKey: 'store-targets:menu.group',
  icon: Target,
  items: [
    // oms 1064 · The requests (`/store-targets/requests`), asking for a change (`…/new`) and one request's page.
    {
      labelKey: 'store-targets:menu.requests',
      icon: ClipboardList,
      routerLink: ST_REQUESTS_PATH,
      activePrefix: [ST_REQUESTS_PATH],
      requires: canOpenStoreTargetRequests,
    },
    // oms 1064 · The steps waiting for the reader (supervisor, area manager). `StoreTargetRequests:02`.
    {
      labelKey: 'store-targets:menu.approvals',
      icon: CheckCheck,
      routerLink: ST_APPROVALS_PATH,
      requires: canApproveStoreTargetRequests,
    },
    // oms 1064 · The target owner's approved requests to answer. `StoreTargets:02`.
    {
      labelKey: 'store-targets:menu.answers',
      icon: MessageSquareReply,
      routerLink: ST_ANSWERS_PATH,
      requires: canMaintainStoreTargets,
    },
    // oms 1064 · The reasons, with "needs a file". `StoreTargets:02`.
    {
      labelKey: 'store-targets:menu.reasons',
      icon: ListChecks,
      routerLink: ST_REASONS_PATH,
      requires: canMaintainStoreTargets,
    },
  ],
}
