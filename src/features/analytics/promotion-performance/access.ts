/**
 * Who may open the Promotion performance page (BackOffice spec 4504, ticket 4509): the analytics view grant
 * (`Analytics:03`, no new grant) — and only once the page is rolled out. Ticket 4509's boundary: "Page route hidden until
 * the rollout (4519)". Until then the build's `VITE_PROMOTION_PERFORMANCE` is not `on`: the menu's Promotions group does
 * not show and the route is the app's not-found. 4519 turns it on (or drops the switch) when the page goes live; a
 * staging build may set it to look at the page first. The menu leaves and the page gate read this one predicate.
 *
 * Not the security boundary: the endpoints refuse without the grant (BO `PromotionWebEndpoints`).
 */
import { canViewAnalytics } from '@/core/analytics-access'
import type { Permissions } from '@/core/permissions'

/** The build has the page rolled out. Read at call time, so a test can stub the environment. */
export const promotionPerformanceLive = (): boolean => import.meta.env.VITE_PROMOTION_PERFORMANCE === 'on'

/** The leaves' and the page gate's one predicate. */
export const canOpenPromotionPerformance = (p: Permissions): boolean => promotionPerformanceLive() && canViewAnalytics(p)
